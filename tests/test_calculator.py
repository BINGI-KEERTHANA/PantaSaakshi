from decimal import Decimal
import pytest
from pydantic import ValidationError
from backend.app.schemas.financial import (
    WeightUnit,
    CalculationRequest,
)
from backend.app.services.calculator import (
    calculate_payment,
    normalize_to_kg_and_quintals_raw,
    quantize_currency,
)


def test_mandatory_regression_baseline():
    """
    Mandatory Regression Baseline from plan.md:
    Gross weight: 10 quintals (1000 kg)
    Weight deduction: 20 kg (0.20 quintals)
    Net weight: 9.80 quintals (980 kg)
    Agreed rate: ₹2,400 / quintal
    Additional monetary charges: ₹200
    Received payment: ₹22,500
    -> Expected Payment: ₹23,320.00
    -> Payment Difference (Shortfall): ₹820.00
    """
    req = CalculationRequest(
        crop_name="వరి (Paddy)",
        gross_weight=Decimal("10.00"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("20.00"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("2400.00"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("200.00"),
        received_payment=Decimal("22500.00"),
        confirmed_by_farmer=True,
    )

    res = calculate_payment(req)

    assert res.gross_weight_quintals == Decimal("10.00")
    assert res.gross_weight_kg == Decimal("1000.00")
    assert res.weight_deduction_quintals == Decimal("0.20")
    assert res.weight_deduction_kg == Decimal("20.00")
    assert res.net_weight_quintals == Decimal("9.80")
    assert res.net_weight_kg == Decimal("980.00")
    assert res.agreed_rate_per_quintal == Decimal("2400.00")
    assert res.gross_amount_inr == Decimal("23520.00")
    assert res.additional_charges_inr == Decimal("200.00")
    assert res.expected_payment_inr == Decimal("23320.00")
    assert res.received_payment_inr == Decimal("22500.00")
    assert res.payment_difference_inr == Decimal("820.00")
    assert res.is_shortfall is True
    assert res.is_surplus is False
    assert res.is_exact_match is False
    assert res.confirmed_by_farmer is True
    assert "₹820.00" in res.verdict_telugu
    assert "₹820.00" in res.verdict_english


def test_surplus_and_exact_match_scenarios():
    """Verify surplus (overpayment) and exact payment matching."""
    # Surplus scenario: farmer received ₹24,000 instead of ₹23,320
    req_surplus = CalculationRequest(
        crop_name="పత్తి (Cotton)",
        gross_weight=Decimal("10.00"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("20.00"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("2400.00"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("200.00"),
        received_payment=Decimal("24000.00"),
        confirmed_by_farmer=True,
    )
    res_surplus = calculate_payment(req_surplus)
    assert res_surplus.payment_difference_inr == Decimal("-680.00")
    assert res_surplus.is_surplus is True
    assert res_surplus.is_shortfall is False
    assert res_surplus.is_exact_match is False

    # Exact match scenario
    req_exact = CalculationRequest(
        crop_name="పత్తి (Cotton)",
        gross_weight=Decimal("10.00"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("20.00"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("2400.00"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("200.00"),
        received_payment=Decimal("23320.00"),
        confirmed_by_farmer=True,
    )
    res_exact = calculate_payment(req_exact)
    assert res_exact.payment_difference_inr == Decimal("0.00")
    assert res_exact.is_exact_match is True
    assert res_exact.is_shortfall is False
    assert res_exact.is_surplus is False


def test_no_silent_zero_replacement():
    """
    CRITICAL ARCHITECTURAL GUARDRAIL:
    Missing or uncertain financial values must NEVER be silently replaced with zero.
    Providing None for weight_deduction or additional_charges must raise a ValidationError.
    """
    # 1. Missing weight_deduction
    with pytest.raises(ValidationError) as exc_info:
        CalculationRequest(
            crop_name="వరి (Paddy)",
            gross_weight=Decimal("10.00"),
            agreed_rate=Decimal("2400.00"),
            weight_deduction=None,  # Missing! Must not default to 0
            additional_charges=Decimal("0.00"),
            confirmed_by_farmer=True,
        )
    assert "weight_deduction" in str(exc_info.value)

    # 2. Missing additional_charges
    with pytest.raises(ValidationError) as exc_info:
        CalculationRequest(
            crop_name="వరి (Paddy)",
            gross_weight=Decimal("10.00"),
            agreed_rate=Decimal("2400.00"),
            weight_deduction=Decimal("0.00"),
            additional_charges=None,  # Missing! Must not default to 0
            confirmed_by_farmer=True,
        )
    assert "additional_charges" in str(exc_info.value)


def test_bag_unit_requires_explicit_kg_per_bag():
    """
    CRITICAL GUARDRAIL:
    When unit is 'bag', kg_per_bag MUST be provided. It can NEVER be assumed.
    """
    # Missing kg_per_bag
    with pytest.raises(ValidationError) as exc_info:
        CalculationRequest(
            crop_name="మొక్కజొన్న (Maize)",
            gross_weight=Decimal("50"),
            gross_weight_unit=WeightUnit.BAG,
            kg_per_bag=None,  # Must fail!
            weight_deduction=Decimal("0.00"),
            agreed_rate=Decimal("2000.00"),
            additional_charges=Decimal("100.00"),
            confirmed_by_farmer=True,
        )
    assert "బస్తాల బరువు" in str(exc_info.value) or "bag" in str(exc_info.value).lower()

    # Valid bag calculation: 50 bags * 40 kg = 2000 kg = 20 quintals
    req = CalculationRequest(
        crop_name="మొక్కజొన్న (Maize)",
        gross_weight=Decimal("50"),
        gross_weight_unit=WeightUnit.BAG,
        kg_per_bag=Decimal("40.00"),
        weight_deduction=Decimal("0.00"),
        agreed_rate=Decimal("2000.00"),
        additional_charges=Decimal("100.00"),
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)
    assert res.gross_weight_kg == Decimal("2000.00")
    assert res.gross_weight_quintals == Decimal("20.00")
    assert res.expected_payment_inr == Decimal("39900.00")  # (20 * 2000) - 100


def test_farmer_confirmation_strictly_required():
    """
    CRITICAL PHASE 1 REFINED GUARDRAIL:
    Prevent final payment verification without explicit farmer confirmation.
    Attempting calculation with confirmed_by_farmer=False MUST raise a ValidationError.
    """
    with pytest.raises(ValidationError) as exc_info:
        CalculationRequest(
            crop_name="వరి (Paddy)",
            gross_weight=Decimal("10.00"),
            gross_weight_unit=WeightUnit.QUINTAL,
            weight_deduction=Decimal("20.00"),
            weight_deduction_unit=WeightUnit.KG,
            agreed_rate=Decimal("2400.00"),
            additional_charges=Decimal("200.00"),
            confirmed_by_farmer=False,  # Unconfirmed! Must be strictly rejected for final verification
        )
    error_msg = str(exc_info.value)
    assert "రైతు ఆమోదం లేకుండా" in error_msg or "farmer confirmation" in error_msg.lower()


def test_intermediate_precision_preservation():
    """
    CRITICAL PHASE 1 REFINED GUARDRAIL:
    Preserve Decimal precision during intermediate calculations and round only final monetary results.
    Verify that fractional weights and rates do not suffer early truncation.
    """
    # 3 bags of 45.333 kg = 135.999 kg = 1.35999 quintals
    # Rate: ₹7123.45 / quintal
    # Gross amount unrounded: 1.35999 * 7123.45 = 9687.8202655
    # Deduction: 1.255 kg = 0.01255 quintals
    # Net unrounded: 1.35999 - 0.01255 = 1.34744 quintals
    # Net Gross Amount unrounded: 1.34744 * 7123.45 = 9598.421478
    # Additional charges: ₹15.333
    # Expected unrounded: 9598.421478 - 15.333 = 9583.088478
    # Quantized to 0.01: ₹9,583.09
    raw_kg, raw_qtl = normalize_to_kg_and_quintals_raw(Decimal("3"), WeightUnit.BAG, Decimal("45.333"))
    assert raw_kg == Decimal("135.999")
    assert raw_qtl == Decimal("1.35999")

    req = CalculationRequest(
        crop_name="పత్తి (Cotton)",
        gross_weight=Decimal("3"),
        gross_weight_unit=WeightUnit.BAG,
        kg_per_bag=Decimal("45.333"),
        weight_deduction=Decimal("1.255"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("7123.45"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("15.333"),
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)
    # Final monetary result is rounded with ROUND_HALF_UP to 2 decimal places: 9583.09
    assert res.expected_payment_inr == Decimal("9583.09")


def test_unit_normalization():
    """Verify conversion across Metric Ton, Quintal, and KG preserving exact decimals."""
    # 2 Metric Tons = 2000 kg = 20 Quintals
    kg, qtl = normalize_to_kg_and_quintals_raw(Decimal("2.00"), WeightUnit.METRIC_TON)
    assert kg == Decimal("2000.00")
    assert qtl == Decimal("20.00")

    # 450 kg = 4.50 Quintals
    kg, qtl = normalize_to_kg_and_quintals_raw(Decimal("450.00"), WeightUnit.KG)
    assert kg == Decimal("450.00")
    assert qtl == Decimal("4.50")


def test_decimal_rounding_precision():
    """Verify Decimal avoids binary float precision issues (0.1 + 0.2 problem)."""
    # 0.1 qtl + 0.2 qtl = 0.3 qtl exactly
    req = CalculationRequest(
        crop_name="మిర్చి (Chili)",
        gross_weight=Decimal("0.10") + Decimal("0.20"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("0.00"),
        agreed_rate=Decimal("15000.00"),
        additional_charges=Decimal("0.00"),
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)
    assert res.gross_weight_quintals == Decimal("0.30")
    assert res.net_weight_quintals == Decimal("0.30")
    assert res.expected_payment_inr == Decimal("4500.00")


def test_tare_deduction_equal_or_exceeding_gross_weight():
    """Verify that weight_deduction >= gross_weight is strictly rejected in validation and calculation."""
    from backend.app.schemas.financial import TransactionValidationRequest
    from backend.app.services.calculator import validate_transaction_payload

    # 1. Equal deduction (10 quintals gross, 10 quintals deduction = 0 net)
    val_req = TransactionValidationRequest(
        crop_name="వరి (Paddy)",
        gross_weight=Decimal("10.00"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("10.00"),
        weight_deduction_unit=WeightUnit.QUINTAL,
        agreed_rate=Decimal("2400.00"),
        additional_charges=Decimal("0.00"),
        received_payment=Decimal("0.00"),
        confirmed_by_farmer=True,
    )
    val_res = validate_transaction_payload(val_req)
    assert not val_res.is_valid_for_calculation
    assert any("Weight deduction cannot equal or exceed gross weight" in err for err in val_res.validation_errors)

    calc_req = CalculationRequest(
        crop_name="వరి (Paddy)",
        gross_weight=Decimal("10.00"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("10.00"),
        weight_deduction_unit=WeightUnit.QUINTAL,
        agreed_rate=Decimal("2400.00"),
        additional_charges=Decimal("0.00"),
        confirmed_by_farmer=True,
    )
    with pytest.raises(ValueError, match="Weight deduction cannot equal or exceed gross weight"):
        calculate_payment(calc_req)

    # 2. Exceeding deduction (10 quintals gross, 12 quintals deduction)
    calc_req.weight_deduction = Decimal("12.00")
    with pytest.raises(ValueError, match="Weight deduction cannot equal or exceed gross weight"):
        calculate_payment(calc_req)
