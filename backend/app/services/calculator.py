from decimal import Decimal, ROUND_HALF_UP
from typing import Tuple, Optional
from ..schemas.financial import (
    WeightUnit,
    CalculationRequest,
    CalculationResponse,
)

# Quantization precision constants
PAISA_CENT = Decimal("0.01")       # Standard currency quantization (2 decimal places)
WEIGHT_PRECISION = Decimal("0.01")  # Weight quantization (2 decimal places for quintals/kg)


def quantize_currency(val: Decimal) -> Decimal:
    """Quantize currency values to 2 decimal places with ROUND_HALF_UP."""
    return val.quantize(PAISA_CENT, rounding=ROUND_HALF_UP)


def quantize_weight(val: Decimal) -> Decimal:
    """Quantize weight values to 2 decimal places with ROUND_HALF_UP."""
    return val.quantize(WEIGHT_PRECISION, rounding=ROUND_HALF_UP)


def normalize_to_kg_and_quintals(
    value: Decimal,
    unit: WeightUnit,
    kg_per_bag: Optional[Decimal] = None,
) -> Tuple[Decimal, Decimal]:
    """
    Normalizes any supported weight unit into both kilograms and quintals.
    1 Quintal = 100 kg.
    1 Metric Ton = 1000 kg = 10 quintals.
    Bag requires explicit kg_per_bag; never silently assumed.
    """
    if unit == WeightUnit.KG:
        kg = value
        quintals = value / Decimal("100")
    elif unit == WeightUnit.QUINTAL:
        quintals = value
        kg = value * Decimal("100")
    elif unit == WeightUnit.METRIC_TON:
        kg = value * Decimal("1000")
        quintals = value * Decimal("10")
    elif unit == WeightUnit.BAG:
        if kg_per_bag is None or kg_per_bag <= Decimal("0"):
            raise ValueError(
                "బస్తాల బరువు (kg per bag) తప్పనిసరి. "
                "Bag weight in kg must be provided when unit is 'bag'."
            )
        kg = value * kg_per_bag
        quintals = kg / Decimal("100")
    else:
        raise ValueError(f"సమర్థించని బరువు యూనిట్ (Unsupported weight unit): {unit}")

    return quantize_weight(kg), quantize_weight(quintals)


def calculate_payment(req: CalculationRequest) -> CalculationResponse:
    """
    Performs deterministic calculation using Python Decimal and ROUND_HALF_UP.
    Guarantees:
    - Zero floating point arithmetic errors.
    - Zero silent defaulting of missing or ambiguous fields to zero.
    - Explicit farmer confirmation status preservation.
    """
    # 1. Normalize Gross Weight
    gross_kg, gross_qtl = normalize_to_kg_and_quintals(
        req.gross_weight, 
        req.gross_weight_unit, 
        req.kg_per_bag
    )

    # 2. Normalize Weight Deduction (Tare, moisture, dirt)
    # Note: Pydantic validator guarantees req.weight_deduction is not None
    assert req.weight_deduction is not None, "Weight deduction cannot be None"
    ded_kg, ded_qtl = normalize_to_kg_and_quintals(
        req.weight_deduction, 
        req.weight_deduction_unit
    )

    # 3. Calculate Net Weight
    if ded_kg > gross_kg:
        raise ValueError(
            "తూకం కోత మొత్తం బరువు కంటే ఎక్కువగా ఉండకూడదు. "
            "Weight deduction cannot exceed gross weight."
        )

    net_kg = quantize_weight(gross_kg - ded_kg)
    net_qtl = quantize_weight(gross_qtl - ded_qtl)

    # 4. Normalize Agreed Rate to INR per Quintal
    if req.rate_unit == WeightUnit.QUINTAL:
        rate_per_qtl = quantize_currency(req.agreed_rate)
    elif req.rate_unit == WeightUnit.KG:
        rate_per_qtl = quantize_currency(req.agreed_rate * Decimal("100"))
    elif req.rate_unit == WeightUnit.METRIC_TON:
        rate_per_qtl = quantize_currency(req.agreed_rate / Decimal("10"))
    else:
        raise ValueError(f"సమర్థించని ధర యూనిట్ (Unsupported rate unit): {req.rate_unit}")

    # 5. Compute Gross Amount = Net Weight (quintals) * Agreed Rate (per quintal)
    gross_amount = quantize_currency(net_qtl * rate_per_qtl)

    # 6. Additional Charges (Hamali, labor, weighing fees)
    assert req.additional_charges is not None, "Additional charges cannot be None"
    charges = quantize_currency(req.additional_charges)

    # 7. Expected Payment = Gross Amount - Additional Charges
    expected_payment = quantize_currency(gross_amount - charges)

    # 8. Reconcile with Received Payment (if provided)
    received = quantize_currency(req.received_payment) if req.received_payment is not None else None
    
    diff: Optional[Decimal] = None
    is_shortfall = False
    is_surplus = False
    is_exact_match = False

    verdict_te = ""
    verdict_en = ""

    if received is not None:
        # Difference = Expected Payment - Received Payment
        # Positive diff => Shortfall (Farmer underpaid)
        # Negative diff => Surplus (Farmer overpaid)
        # Zero diff => Exact match
        diff = quantize_currency(expected_payment - received)
        if diff > Decimal("0"):
            is_shortfall = True
            verdict_te = f"రైతుకు రావాల్సిన బకాయి (తక్కువ చెల్లింపు): ₹{diff}"
            verdict_en = f"Farmer Payment Shortfall (Underpayment): ₹{diff}"
        elif diff < Decimal("0"):
            is_surplus = True
            surplus_abs = abs(diff)
            verdict_te = f"అదనంగా అందిన మొత్తం (ఎక్కువ చెల్లింపు): ₹{surplus_abs}"
            verdict_en = f"Excess Payment Received: ₹{surplus_abs}"
        else:
            is_exact_match = True
            verdict_te = "చెల్లింపు ఖచ్చితంగా సరిపోయింది (పైసా పైసా సరిపోయింది)."
            verdict_en = "Payment matches exact expected amount."
    else:
        verdict_te = f"రైతుకు అందవలసిన నికర మొత్తం: ₹{expected_payment}"
        verdict_en = f"Net Expected Amount Due to Farmer: ₹{expected_payment}"

    if not req.confirmed_by_farmer:
        verdict_te = "[రైతు ఇంకా నిర్ధారించలేదు - తాత్కాలికం] " + verdict_te
        verdict_en = "[Awaiting Farmer Confirmation - Provisional] " + verdict_en

    return CalculationResponse(
        crop_name=req.crop_name,
        confirmed_by_farmer=req.confirmed_by_farmer,
        gross_weight_quintals=gross_qtl,
        gross_weight_kg=gross_kg,
        weight_deduction_quintals=ded_qtl,
        weight_deduction_kg=ded_kg,
        net_weight_quintals=net_qtl,
        net_weight_kg=net_kg,
        agreed_rate_per_quintal=rate_per_qtl,
        gross_amount_inr=gross_amount,
        additional_charges_inr=charges,
        expected_payment_inr=expected_payment,
        received_payment_inr=received,
        payment_difference_inr=diff,
        is_shortfall=is_shortfall,
        is_surplus=is_surplus,
        is_exact_match=is_exact_match,
        verdict_telugu=verdict_te,
        verdict_english=verdict_en,
    )
