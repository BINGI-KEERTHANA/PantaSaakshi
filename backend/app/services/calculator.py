from decimal import Decimal, ROUND_HALF_UP
from typing import Tuple, Optional, List, Dict, Any
from ..schemas.financial import (
    WeightUnit,
    CalculationRequest,
    CalculationResponse,
    CalculationStepBreakdown,
    TransactionValidationRequest,
    TransactionValidationResponse,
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
    if value < Decimal("0"):
        raise ValueError(
            "బరువు విలువ ప్రతికూలంగా (నెగెటివ్) ఉండకూడదు. "
            "Weight value cannot be negative."
        )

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
                "Bag weight in kg must be explicitly provided and > 0 when unit is 'bag'."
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


def validate_transaction_payload(req: TransactionValidationRequest) -> TransactionValidationResponse:
    """
    Pre-confirmation transaction validation.
    Checks completeness, numeric sanity, unit validity, and tare bounds without modifying data.
    Never silently assumes missing tare or charges are zero.
    """
    missing_fields: List[str] = []
    validation_errors: List[str] = []
    warnings: List[str] = []
    normalized_preview: Optional[Dict[str, Any]] = None

    # 1. Completeness Checks
    if not req.crop_name or not req.crop_name.strip():
        missing_fields.append("crop_name (పంట పేరు)")
    if req.gross_weight is None:
        missing_fields.append("gross_weight (మొత్తం బరువు)")
    if req.weight_deduction is None:
        missing_fields.append("weight_deduction (తూకం కోత / తరుగు)")
    if req.agreed_rate is None:
        missing_fields.append("agreed_rate (ఒప్పుకున్న ధర)")
    if req.additional_charges is None:
        missing_fields.append("additional_charges (హమాలీ / ఇతర చార్జీలు)")
    if req.received_payment is None:
        missing_fields.append("received_payment (అందిన మొత్తం)")

    # 2. Guardrails & Sanity Checks
    raw_gross_kg: Optional[Decimal] = None
    raw_ded_kg: Optional[Decimal] = None

    if req.gross_weight is not None:
        if req.gross_weight <= Decimal("0"):
            validation_errors.append(
                "మొత్తం బరువు సున్నా కంటే ఎక్కువగా ఉండాలి. "
                "Gross weight must be strictly greater than zero."
            )
        elif req.gross_weight_unit == WeightUnit.BAG and (req.kg_per_bag is None or req.kg_per_bag <= Decimal("0")):
            validation_errors.append(
                "యూనిట్ 'బస్తా' (bag) అయినప్పుడు బస్తా బరువు (kg per bag) తప్పనిసరి. "
                "When unit is 'bag', kg_per_bag is mandatory and must be > 0."
            )
        else:
            try:
                raw_gross_kg, raw_gross_qtl = normalize_to_kg_and_quintals_raw(
                    req.gross_weight, req.gross_weight_unit, req.kg_per_bag
                )
            except ValueError as e:
                validation_errors.append(str(e))

    if req.weight_deduction is not None:
        if req.weight_deduction < Decimal("0"):
            validation_errors.append(
                "తూకం కోత విలువ ప్రతికూలంగా ఉండకూడదు. "
                "Weight deduction cannot be negative."
            )
        else:
            try:
                raw_ded_kg, raw_ded_qtl = normalize_to_kg_and_quintals_raw(
                    req.weight_deduction, req.weight_deduction_unit
                )
            except ValueError as e:
                validation_errors.append(str(e))

    if raw_gross_kg is not None and raw_ded_kg is not None:
        if raw_ded_kg >= raw_gross_kg:
            validation_errors.append(
                "తూకం కోత మొత్తం బరువుకు సమానంగా లేదా ఎక్కువగా ఉండకూడదు. "
                "Weight deduction cannot equal or exceed gross weight."
            )

    if req.agreed_rate is not None and req.agreed_rate <= Decimal("0"):
        validation_errors.append(
            "ఒప్పుకున్న ధర సున్నా కంటే ఎక్కువగా ఉండాలి. "
            "Agreed rate must be strictly greater than zero."
        )

    if req.additional_charges is not None and req.additional_charges < Decimal("0"):
        validation_errors.append(
            "అదనపు చార్జీలు ప్రతికూలంగా ఉండకూడదు. "
            "Additional charges cannot be negative."
        )

    if req.received_payment is not None and req.received_payment < Decimal("0"):
        validation_errors.append(
            "అందిన చెల్లింపు ప్రతికూలంగా ఉండకూడదు. "
            "Received payment cannot be negative."
        )

    # 3. Confirmation Warnings
    if not req.confirmed_by_farmer:
        warnings.append(
            "రైతు తుది నిర్ధారణ పెండింగ్‌లో ఉంది. తుది ధృవీకరణకు రైతు ఆమోదం తప్పనిసరి. "
            "Farmer confirmation pending. Final verification requires explicit confirmation."
        )

    if req.received_payment is None:
        warnings.append(
            "అందిన చెల్లింపు నమోదు చేయలేదు. కేవలం రావలసిన మొత్తం మాత్రమే లెక్కించబడుతుంది. "
            "Received payment not entered; will compute expected payout without reconciliation."
        )

    # 4. Preview if numbers are coherent
    if raw_gross_kg is not None and raw_ded_kg is not None and raw_ded_kg <= raw_gross_kg and req.agreed_rate is not None and req.agreed_rate > Decimal("0"):
        net_kg = raw_gross_kg - raw_ded_kg
        net_qtl = net_kg / Decimal("100")
        
        if req.rate_unit == WeightUnit.QUINTAL:
            rate_qtl = req.agreed_rate
        elif req.rate_unit == WeightUnit.KG:
            rate_qtl = req.agreed_rate * Decimal("100")
        elif req.rate_unit == WeightUnit.METRIC_TON:
            rate_qtl = req.agreed_rate / Decimal("10")
        elif req.rate_unit == WeightUnit.BAG and req.kg_per_bag and req.kg_per_bag > Decimal("0"):
            rate_qtl = req.agreed_rate * (Decimal("100") / req.kg_per_bag)
        else:
            rate_qtl = req.agreed_rate

        gross_val = net_qtl * rate_qtl
        charges = req.additional_charges or Decimal("0")
        expected = gross_val - charges

        normalized_preview = {
            "gross_weight_kg": str(quantize_weight(raw_gross_kg)),
            "gross_weight_quintals": str(quantize_weight(raw_gross_kg / Decimal("100"))),
            "weight_deduction_kg": str(quantize_weight(raw_ded_kg)),
            "net_weight_kg": str(quantize_weight(net_kg)),
            "net_weight_quintals": str(quantize_weight(net_qtl)),
            "estimated_gross_amount_inr": str(quantize_currency(gross_val)),
            "estimated_expected_payment_inr": str(quantize_currency(expected)),
        }

    is_valid = (
        len(missing_fields) == 0 and
        len(validation_errors) == 0 and
        req.confirmed_by_farmer is True
    )

    return TransactionValidationResponse(
        is_valid_for_calculation=is_valid,
        confirmed_by_farmer=req.confirmed_by_farmer,
        missing_fields=missing_fields,
        validation_errors=validation_errors,
        warnings=warnings,
        normalized_preview=normalized_preview,
    )


def calculate_payment(req: CalculationRequest) -> CalculationResponse:
    """
    Performs deterministic calculation using Python Decimal.
    Guarantees:
    1. Zero floating point arithmetic errors.
    2. Strict guardrail: Final payment verification is strictly prevented without explicit farmer confirmation.
    3. Intermediate Decimal precision is preserved; only final monetary results and display weights are rounded.
    4. Missing or uncertain fields are never silently replaced with zero.
    5. Preserves the ₹23,320 expected payment and ₹820 shortfall regression case.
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
    if raw_ded_kg >= raw_gross_kg:
        raise ValueError(
            "తూకం కోత మొత్తం బరువుకు సమానంగా లేదా ఎక్కువగా ఉండకూడదు. "
            "Weight deduction cannot equal or exceed gross weight."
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
    elif req.rate_unit == WeightUnit.BAG:
        if req.kg_per_bag is None or req.kg_per_bag <= Decimal("0"):
            raise ValueError(
                "బస్తా యూనిట్ ధర లెక్కించడానికి ఒక్కో బస్తా బరువు (kg per bag) తప్పనిసరి. "
                "Bag weight in kg is mandatory when rate unit is 'bag'."
            )
        raw_rate_per_qtl = req.agreed_rate * (Decimal("100") / req.kg_per_bag)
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
    verdict_hi = ""

    # Apply ROUND_HALF_UP strictly at final monetary outputs
    final_expected_payment = quantize_currency(raw_expected_payment)
    final_received = quantize_currency(req.received_payment) if req.received_payment is not None else None

    reconciliation_step_text = None

    if final_received is not None:
        raw_diff = raw_expected_payment - req.received_payment
        final_diff = quantize_currency(raw_diff)
        diff = final_diff

        if final_diff > Decimal("0"):
            is_shortfall = True
            verdict_te = f"రైతుకు రావాల్సిన బకాయి (తక్కువ చెల్లింపు): ₹{final_diff}"
            verdict_en = f"Farmer Payment Shortfall (Underpayment): ₹{final_diff}"
            verdict_hi = f"किसान की बकाया राशि (कम भुगतान): ₹{final_diff}"
            reconciliation_step_text = (
                f"రావలసిన మొత్తం ₹{final_expected_payment} - అందిన మొత్తం ₹{final_received} = "
                f"బకాయి ₹{final_diff} (Expected ₹{final_expected_payment} - Received ₹{final_received} = Shortfall ₹{final_diff})"
            )
        elif final_diff < Decimal("0"):
            is_surplus = True
            surplus_abs = abs(final_diff)
            verdict_te = f"అదనంగా అందిన మొత్తం (ఎక్కువ చెల్లింపు): ₹{surplus_abs}"
            verdict_en = f"Excess Payment Received: ₹{surplus_abs}"
            verdict_hi = f"अतिरिक्त प्राप्त राशि (अधिक भुगतान): ₹{surplus_abs}"
            reconciliation_step_text = (
                f"అందిన మొత్తం ₹{final_received} - రావలసిన మొత్తం ₹{final_expected_payment} = "
                f"అదనపు చెల్లింపు ₹{surplus_abs} (Surplus payment ₹{surplus_abs})"
            )
        else:
            is_exact_match = True
            verdict_te = "చెల్లింపు ఖచ్చితంగా సరిపోయింది (పైసా పైసా సరిపోయింది)."
            verdict_en = "Payment matches exact expected amount."
            verdict_hi = "भुगतान राशि बिल्कुल सटीक है।"
            reconciliation_step_text = (
                f"రావలసిన మొత్తం ₹{final_expected_payment} = అందిన మొత్తం ₹{final_received} (పైసా పైసా సరిపోయింది / Exact match)"
            )
    else:
        verdict_te = f"రైతుకు అందవలసిన నికర మొత్తం: ₹{final_expected_payment}"
        verdict_en = f"Net Expected Amount Due to Farmer: ₹{final_expected_payment}"
        verdict_hi = f"किसान को देय शुद्ध राशि: ₹{final_expected_payment}"

    # 9. Build transparent calculation breakdown
    q_gross_kg = quantize_weight(raw_gross_kg)
    q_gross_qtl = quantize_weight(raw_gross_qtl)
    q_ded_kg = quantize_weight(raw_ded_kg)
    q_ded_qtl = quantize_weight(raw_ded_qtl)
    q_net_kg = quantize_weight(raw_net_kg)
    q_net_qtl = quantize_weight(raw_net_qtl)
    q_rate_qtl = quantize_currency(raw_rate_per_qtl)
    q_gross_amt = quantize_currency(raw_gross_amount)
    q_charges = quantize_currency(raw_charges)

    steps = CalculationStepBreakdown(
        step_1_gross_weight=f"{q_gross_kg} kg ({q_gross_qtl} క్వింటాళ్లు / quintals)",
        step_2_weight_deduction=f"{q_ded_kg} kg ({q_ded_qtl} క్వింటాళ్లు / quintals)",
        step_3_net_weight=f"{q_net_kg} kg ({q_net_qtl} క్వింటాళ్లు / quintals)",
        step_4_agreed_rate=f"₹{q_rate_qtl} ప్రతి క్వింటాలుకు (per quintal)",
        step_5_gross_payable=f"{q_net_qtl} qtl × ₹{q_rate_qtl} = ₹{q_gross_amt}",
        step_6_additional_charges=f"హమాలీ / ఇతర చార్జీలు: ₹{q_charges}",
        step_7_net_expected_payment=f"₹{q_gross_amt} - ₹{q_charges} = ₹{final_expected_payment}",
        step_8_payment_reconciliation=reconciliation_step_text,
    )

    return CalculationResponse(
        crop_name=req.crop_name,
        confirmed_by_farmer=True,
        gross_weight_quintals=q_gross_qtl,
        gross_weight_kg=q_gross_kg,
        weight_deduction_quintals=q_ded_qtl,
        weight_deduction_kg=q_ded_kg,
        net_weight_quintals=q_net_qtl,
        net_weight_kg=q_net_kg,
        agreed_rate_per_quintal=q_rate_qtl,
        gross_amount_inr=q_gross_amt,
        additional_charges_inr=q_charges,
        expected_payment_inr=final_expected_payment,
        received_payment_inr=final_received,
        payment_difference_inr=diff,
        is_shortfall=is_shortfall,
        is_surplus=is_surplus,
        is_exact_match=is_exact_match,
        verdict_telugu=verdict_te,
        verdict_english=verdict_en,
        verdict_hindi=verdict_hi,
        steps=steps,
    )
