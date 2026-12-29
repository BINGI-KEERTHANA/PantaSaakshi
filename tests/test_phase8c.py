from decimal import Decimal
import pytest
from backend.app.schemas.financial import CalculationRequest
from backend.app.services.calculator import calculate_payment
from backend.app.schemas.msp import MSPComparisonRequest
from backend.app.services.msp_service import msp_service


def test_calculation_response_contains_hindi_verdict():
    """Verify that calculation response includes verdict_hindi alongside Telugu and English."""
    req = CalculationRequest(
        crop_name="వరి (Paddy)",
        gross_weight="10",
        gross_weight_unit="quintal",
        weight_deduction="20",
        weight_deduction_unit="kg",
        agreed_rate="2400",
        rate_unit="quintal",
        additional_charges="200",
        received_payment="22500",
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)

    assert res.net_weight_quintals == Decimal("9.80")
    assert res.expected_payment_inr == Decimal("23320.00")
    assert res.payment_difference_inr == Decimal("820.00")
    assert res.is_shortfall is True

    # Verify Telugu, English and Hindi verdicts
    assert "₹820.00" in res.verdict_telugu
    assert "₹820.00" in res.verdict_english
    assert res.verdict_hindi is not None
    assert "किसान की बकाया राशि (कम भुगतान): ₹820.00" in res.verdict_hindi
    assert "₹200.00" in res.steps.step_6_additional_charges


def test_calculation_exact_match_and_surplus_hindi():
    """Verify Hindi verdicts for exact match and surplus cases."""
    # Exact match
    req_exact = CalculationRequest(
        crop_name="వరి",
        gross_weight="10",
        gross_weight_unit="quintal",
        weight_deduction="0",
        weight_deduction_unit="kg",
        agreed_rate="2000",
        rate_unit="quintal",
        additional_charges="0",
        received_payment="20000",
        confirmed_by_farmer=True,
    )
    res_exact = calculate_payment(req_exact)
    assert res_exact.is_exact_match is True
    assert res_exact.verdict_hindi is not None
    assert "भुगतान राशि बिल्कुल सटीक है" in res_exact.verdict_hindi

    # Surplus
    req_surplus = CalculationRequest(
        crop_name="పత్తి",
        gross_weight="10",
        gross_weight_unit="quintal",
        weight_deduction="0",
        weight_deduction_unit="kg",
        agreed_rate="2000",
        rate_unit="quintal",
        additional_charges="0",
        received_payment="21000",
        confirmed_by_farmer=True,
    )
    res_surplus = calculate_payment(req_surplus)
    assert res_surplus.is_surplus is True
    assert res_surplus.verdict_hindi is not None
    assert "अतिरिक्त प्राप्त राशि" in res_surplus.verdict_hindi


def test_msp_comparison_contains_hindi_explanation():
    """Verify that MSP comparison response includes explanation_hindi for below MSP and above MSP."""
    # Below MSP (e.g. Paddy Common at 2200 when MSP is 2300 in KMS 2024-25)
    req_below = MSPComparisonRequest(
        crop_name_or_id="paddy_common",
        agreed_rate_per_quintal=Decimal("2200"),
        net_weight_quintals=Decimal("10"),
        confirmed_season="KMS 2024-25",
    )
    res_below = msp_service.compare_with_msp(req_below)
    assert res_below.is_below_msp is True
    assert res_below.explanation_hindi is not None
    assert "प्रति क्विंटल ₹100.00 कम है" in res_below.explanation_hindi

    # At / Above MSP
    req_above = MSPComparisonRequest(
        crop_name_or_id="paddy_common",
        agreed_rate_per_quintal=Decimal("2500"),
        net_weight_quintals=Decimal("10"),
        confirmed_season="KMS 2024-25",
    )
    res_above = msp_service.compare_with_msp(req_above)
    assert res_above.is_above_msp is True
    assert res_above.explanation_hindi is not None
    assert "प्रति क्विंटल ₹200.00 अधिक है" in res_above.explanation_hindi


def test_msp_non_mandated_crop_hindi_explanation():
    """Verify Hindi explanation for non-MSP commodities like Mango, Chillies, Tomato."""
    req_non_msp = MSPComparisonRequest(
        crop_name_or_id="mango",
        agreed_rate_per_quintal=Decimal("5000"),
        net_weight_quintals=Decimal("5"),
    )
    res_non_msp = msp_service.compare_with_msp(req_non_msp)
    assert res_non_msp.has_official_msp is False
    assert res_non_msp.explanation_hindi is not None
    assert "न्यूनतम समर्थन मूल्य (MSP) व्यवस्था के अंतर्गत नहीं आती है" in res_non_msp.explanation_hindi
