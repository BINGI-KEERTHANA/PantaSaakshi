from decimal import Decimal, ROUND_HALF_UP
from typing import Tuple, Optional
from ..schemas.financial import (
    WeightUnit,
    CalculationRequest,
    CalculationResponse,
)

# Final output quantization precision constants
PAISA_CENT = Decimal("0.01")        # Standard currency quantization (2 decimal places)
WEIGHT_PRECISION = Decimal("0.01")  # Standard weight display quantization (2 decimal places)


def quantize_currency(val: Decimal) -> Decimal:
    """Quantize final currency values to 2 decimal places with ROUND_HALF_UP."""
    return val.quantize(PAISA_CENT, rounding=ROUND_HALF_UP)


def quantize_weight(val: Decimal) -> Decimal:
    """Quantize final weight values to 2 decimal places with ROUND_HALF_UP."""
    return val.quantize(WEIGHT_PRECISION, rounding=ROUND_HALF_UP)


def normalize_to_kg_and_quintals_raw(
    value: Decimal,
    unit: WeightUnit,
    kg_per_bag: Optional[Decimal] = None,
) -> Tuple[Decimal, Decimal]:
    """
    Normalizes weight unit into kilograms and quintals preserving full intermediate Decimal precision.
    No intermediate rounding is applied here.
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

    return kg, quintals


def normalize_to_kg_and_quintals(
    value: Decimal,
    unit: WeightUnit,
    kg_per_bag: Optional[Decimal] = None,
) -> Tuple[Decimal, Decimal]:
    """Rounded convenience wrapper for external display consumers."""
    kg, qtl = normalize_to_kg_and_quintals_raw(value, unit, kg_per_bag)
    return quantize_weight(kg), quantize_weight(qtl)



def calculate_payment(req: CalculationRequest) -> CalculationResponse:
    """
    Performs deterministic calculation using Python Decimal.
    Guarantees:
    1. Zero floating point arithmetic errors.
    2. Strict guardrail: Final payment verification is strictly prevented without explicit farmer confirmation.
    3. Intermediate Decimal precision is preserved; only final monetary results and display weights are rounded.
    4. Missing or uncertain fields are never silently replaced with zero.
    """
    # Guardrail: Explicit farmer confirmation is non-negotiable for final payment verification
    if not req.confirmed_by_farmer:
        raise ValueError(
            "రైతు ఆమోదం లేకుండా తుది చెల్లింపు లెక్కలు మరియు ధృవీకరణ చేయబడదు. "
            "Final payment verification is strictly prevented without explicit farmer confirmation."
        )

    # 1. Normalize Gross Weight (Full Intermediate Decimal Precision)
    raw_gross_kg, raw_gross_qtl = normalize_to_kg_and_quintals_raw(
        req.gross_weight, 
        req.gross_weight_unit, 
        req.kg_per_bag
    )

    # 2. Normalize Weight Deduction (Tare, moisture, dirt)
    assert req.weight_deduction is not None, "Weight deduction cannot be None"
    raw_ded_kg, raw_ded_qtl = normalize_to_kg_and_quintals_raw(
        req.weight_deduction, 
        req.weight_deduction_unit
    )

    # 3. Calculate Net Weight (Intermediate Precision)
    if raw_ded_kg > raw_gross_kg:
        raise ValueError(
            "తూకం కోత మొత్తం బరువు కంటే ఎక్కువగా ఉండకూడదు. "
            "Weight deduction cannot exceed gross weight."
        )

    raw_net_kg = raw_gross_kg - raw_ded_kg
    raw_net_qtl = raw_net_kg / Decimal("100")

    # 4. Normalize Agreed Rate to INR per Quintal (Intermediate Precision)
    if req.rate_unit == WeightUnit.QUINTAL:
        raw_rate_per_qtl = req.agreed_rate
    elif req.rate_unit == WeightUnit.KG:
        raw_rate_per_qtl = req.agreed_rate * Decimal("100")
    elif req.rate_unit == WeightUnit.METRIC_TON:
        raw_rate_per_qtl = req.agreed_rate / Decimal("10")
    else:
        raise ValueError(f"సమర్థించని ధర యూనిట్ (Unsupported rate unit): {req.rate_unit}")

    # 5. Compute Gross Amount = Net Weight (quintals) * Agreed Rate (per quintal)
    # Full unrounded Decimal intermediate
    raw_gross_amount = raw_net_qtl * raw_rate_per_qtl

    # 6. Additional Charges (Hamali, labor, weighing fees)
    assert req.additional_charges is not None, "Additional charges cannot be None"
    raw_charges = req.additional_charges

    # 7. Expected Payment = Gross Amount - Additional Charges
    # Full unrounded Decimal intermediate
    raw_expected_payment = raw_gross_amount - raw_charges

    # 8. Reconcile with Received Payment (if provided)
    diff: Optional[Decimal] = None
    is_shortfall = False
    is_surplus = False
    is_exact_match = False

    verdict_te = ""
    verdict_en = ""

    # Apply ROUND_HALF_UP strictly at final monetary outputs
    final_expected_payment = quantize_currency(raw_expected_payment)
    final_received = quantize_currency(req.received_payment) if req.received_payment is not None else None

    if final_received is not None:
        raw_diff = raw_expected_payment - req.received_payment
        final_diff = quantize_currency(raw_diff)
        diff = final_diff

        if final_diff > Decimal("0"):
            is_shortfall = True
            verdict_te = f"రైతుకు రావాల్సిన బకాయి (తక్కువ చెల్లింపు): ₹{final_diff}"
            verdict_en = f"Farmer Payment Shortfall (Underpayment): ₹{final_diff}"
        elif final_diff < Decimal("0"):
            is_surplus = True
            surplus_abs = abs(final_diff)
            verdict_te = f"అదనంగా అందిన మొత్తం (ఎక్కువ చెల్లింపు): ₹{surplus_abs}"
            verdict_en = f"Excess Payment Received: ₹{surplus_abs}"
        else:
            is_exact_match = True
            verdict_te = "చెల్లింపు ఖచ్చితంగా సరిపోయింది (పైసా పైసా సరిపోయింది)."
            verdict_en = "Payment matches exact expected amount."
    else:
        verdict_te = f"రైతుకు అందవలసిన నికర మొత్తం: ₹{final_expected_payment}"
        verdict_en = f"Net Expected Amount Due to Farmer: ₹{final_expected_payment}"

    return CalculationResponse(
        crop_name=req.crop_name,
        confirmed_by_farmer=True,
        gross_weight_quintals=quantize_weight(raw_gross_qtl),
        gross_weight_kg=quantize_weight(raw_gross_kg),
        weight_deduction_quintals=quantize_weight(raw_ded_qtl),
        weight_deduction_kg=quantize_weight(raw_ded_kg),
        net_weight_quintals=quantize_weight(raw_net_qtl),
        net_weight_kg=quantize_weight(raw_net_kg),
        agreed_rate_per_quintal=quantize_currency(raw_rate_per_qtl),
        gross_amount_inr=quantize_currency(raw_gross_amount),
        additional_charges_inr=quantize_currency(raw_charges),
        expected_payment_inr=final_expected_payment,
        received_payment_inr=final_received,
        payment_difference_inr=diff,
        is_shortfall=is_shortfall,
        is_surplus=is_surplus,
        is_exact_match=is_exact_match,
        verdict_telugu=verdict_te,
        verdict_english=verdict_en,
    )
