"""
Phase 8D - Comprehensive End-to-End Regression & Functional Tests
Verifies:
1. Rate unit preservation (explicit units preserved regardless of rate; missing units flagged for farmer review).
2. Resolved incomplete receipt: ₹18,740 expected / ₹18,000 received / ₹740 shortfall.
3. Complete receipt baseline: ₹23,320 expected / ₹22,500 received / ₹820 shortfall.
4. Guided cotton: ₹36,600 expected / ₹36,000 received / ₹600 shortfall.
5. Full form maize: ₹12,000 expected / ₹12,000 received / ₹0 shortfall (exact payment).
6. Uploaded voice: ₹23,520 expected / ₹22,500 received / ₹1,020 shortfall.
7. Official MSP benchmark: Common Paddy ₹2,441 vs ₹2,400 at 7.85 qtl -> ₹41/qtl & ₹321.85 total diff.
8. Media validator duration fallback for zero-duration streaming WebM/Ogg.
9. Invalid deduction rejection (deduction >= gross weight).
"""

import pytest
from decimal import Decimal
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.schemas.financial import CalculationRequest, WeightUnit
from backend.app.services.calculator import calculate_payment
from backend.app.services.extraction_service import parse_gemini_response, GeminiExtractionPayload
from backend.app.services.msp_service import msp_service
from backend.app.schemas.msp import MSPComparisonRequest
from backend.app.core.media_validator import validate_audio_media

client = TestClient(app)


def test_rate_unit_preservation_and_missing_handling():
    """Explicit rate units are preserved regardless of price; missing rate units require farmer confirmation."""
    # Explicit kg unit at ₹2,400 (e.g. high-value commodity or explicit input) remains kg
    raw_high_kg = GeminiExtractionPayload(
        crop_name="యాలకులు (Cardamom)",
        gross_weight=5.0,
        gross_weight_unit="kg",
        weight_deduction=0.0,
        weight_deduction_unit="kg",
        agreed_rate=2400.0,
        rate_unit="kg",
        additional_charges=0.0,
        received_payment=12000.0,
        overall_confidence="HIGH",
        confidence_scores={},
        uncertain_fields=[],
        missing_fields=[],
    )
    res_high_kg = parse_gemini_response(raw_high_kg, source_type="receipt", processing_time=0.1)
    assert res_high_kg.extracted_fields.rate_unit == WeightUnit.KG
    assert res_high_kg.extracted_fields.agreed_rate == Decimal("2400")

    # Explicit quintal unit at ₹7,500 remains quintal
    raw_cotton = GeminiExtractionPayload(
        crop_name="పత్తి (Cotton)",
        gross_weight=5.0,
        gross_weight_unit="quintal",
        weight_deduction=10.0,
        weight_deduction_unit="kg",
        agreed_rate=7500.0,
        rate_unit="quintal",
        additional_charges=150.0,
        received_payment=36000.0,
        overall_confidence="HIGH",
        confidence_scores={},
        uncertain_fields=[],
        missing_fields=[],
    )
    res_cotton = parse_gemini_response(raw_cotton, source_type="receipt", processing_time=0.1)
    assert res_cotton.extracted_fields.rate_unit == WeightUnit.QUINTAL
    assert res_cotton.extracted_fields.agreed_rate == Decimal("7500")

    # Retail rate (₹24/kg) remains kg
    raw_retail = GeminiExtractionPayload(
        crop_name="మొక్కజొన్న (Maize)",
        gross_weight=500.0,
        gross_weight_unit="kg",
        weight_deduction=0.0,
        weight_deduction_unit="kg",
        agreed_rate=24.0,
        rate_unit="kg",
        additional_charges=0.0,
        received_payment=12000.0,
        overall_confidence="HIGH",
        confidence_scores={},
        uncertain_fields=[],
        missing_fields=[],
    )
    res_retail = parse_gemini_response(raw_retail, source_type="receipt", processing_time=0.1)
    assert res_retail.extracted_fields.rate_unit == WeightUnit.KG

    # Missing or unresolved rate_unit is flagged and not ready for confirmation
    raw_missing_unit = GeminiExtractionPayload(
        crop_name="వరి (Paddy)",
        gross_weight=10.0,
        gross_weight_unit="quintal",
        weight_deduction=0.0,
        weight_deduction_unit="kg",
        agreed_rate=2400.0,
        rate_unit="unknown_unit",
        additional_charges=0.0,
        received_payment=24000.0,
        overall_confidence="HIGH",
        confidence_scores={},
        uncertain_fields=[],
        missing_fields=["rate_unit"],
    )
    res_missing_unit = parse_gemini_response(raw_missing_unit, source_type="receipt", processing_time=0.1)
    assert "rate_unit" in res_missing_unit.missing_fields
    assert res_missing_unit.is_ready_for_farmer_confirmation is False
    assert any(q.field == "rate_unit" for q in res_missing_unit.clarification_questions)


def test_resolved_incomplete_receipt_regression():
    """
    Resolved incomplete receipt regression:
    Gross weight: 7.85 quintals
    Deduction: 0 kg
    Agreed rate: ₹2,400 / quintal
    Additional charges: ₹100
    Received payment: ₹18,000
    Expected payment = (7.85 * 2400) - 100 = 18840 - 100 = ₹18,740.00
    Shortfall = 18740 - 18000 = ₹740.00
    """
    req = CalculationRequest(
        crop_name="వరి (Paddy)",
        gross_weight=Decimal("7.85"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("0"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("2400"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("100"),
        received_payment=Decimal("18000"),
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)
    assert res.net_weight_quintals == Decimal("7.85")
    assert res.expected_payment_inr == Decimal("18740.00")
    assert res.received_payment_inr == Decimal("18000.00")
    assert res.payment_difference_inr == Decimal("740.00")
    assert res.is_shortfall is True


def test_complete_receipt_regression():
    """
    Complete receipt regression:
    10 quintals gross, 20 kg deduction -> 9.80 quintals net.
    Agreed rate: ₹2,400 / quintal -> Gross value ₹23,520.
    Deductions/charges: ₹200 hamali/weighing.
    Expected payment: ₹23,320.00
    Received payment: ₹22,500.00
    Shortfall: ₹820.00
    """
    req = CalculationRequest(
        crop_name="వరి (Paddy)",
        gross_weight=Decimal("10.0"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("20.0"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("2400.0"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("200.0"),
        received_payment=Decimal("22500.0"),
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)
    assert res.net_weight_quintals == Decimal("9.80")
    assert res.expected_payment_inr == Decimal("23320.00")
    assert res.received_payment_inr == Decimal("22500.00")
    assert res.payment_difference_inr == Decimal("820.00")
    assert res.is_shortfall is True


def test_guided_cotton_regression():
    """
    Guided cotton regression:
    5 quintals gross, 10 kg deduction -> 4.90 quintals net.
    Agreed rate: ₹7,500 / quintal -> Gross value ₹36,750.
    Charges: ₹150 hamali/weighing.
    Expected payment: ₹36,600.00.
    Received payment: ₹36,000.00.
    Shortfall: ₹600.00.
    """
    req = CalculationRequest(
        crop_name="పత్తి (Cotton)",
        gross_weight=Decimal("5.0"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("10.0"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("7500.0"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("150.0"),
        received_payment=Decimal("36000.0"),
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)
    assert res.net_weight_quintals == Decimal("4.90")
    assert res.gross_amount_inr == Decimal("36750.00")
    assert res.expected_payment_inr == Decimal("36600.00")
    assert res.received_payment_inr == Decimal("36000.00")
    assert res.payment_difference_inr == Decimal("600.00")
    assert res.is_shortfall is True


def test_full_form_maize_regression():
    """
    Full form maize regression:
    500 kg gross, 0 deduction -> 500 kg net (5.00 quintals).
    Agreed rate: ₹24 / kg -> Gross value ₹12,000.
    Charges: 0.
    Expected payment: ₹12,000.00.
    Received payment: ₹12,000.00.
    Shortfall: ₹0.00 (exact payment).
    """
    req = CalculationRequest(
        crop_name="మొక్కజొన్న (Maize)",
        gross_weight=Decimal("500.0"),
        gross_weight_unit=WeightUnit.KG,
        weight_deduction=Decimal("0"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("24.0"),
        rate_unit=WeightUnit.KG,
        additional_charges=Decimal("0"),
        received_payment=Decimal("12000.0"),
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)
    assert res.net_weight_quintals == Decimal("5.00")
    assert res.net_weight_kg == Decimal("500.00")
    assert res.gross_amount_inr == Decimal("12000.00")
    assert res.expected_payment_inr == Decimal("12000.00")
    assert res.received_payment_inr == Decimal("12000.00")
    assert res.payment_difference_inr == Decimal("0.00")
    assert res.is_shortfall is False
    assert res.is_exact_match is True


def test_uploaded_voice_regression():
    """
    Uploaded voice regression:
    10 quintals gross, 20 kg deduction -> 9.80 quintals net.
    Agreed rate: ₹2,400 / quintal. Charges: 0.
    Expected: 9.80 * 2400 = ₹23,520.00. Received: ₹22,500.00.
    Shortfall: ₹1,020.00.
    """
    req = CalculationRequest(
        crop_name="వరి (Paddy)",
        gross_weight=Decimal("10.0"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("20.0"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("2400.0"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("0"),
        received_payment=Decimal("22500.0"),
        confirmed_by_farmer=True,
    )
    res = calculate_payment(req)
    assert res.net_weight_quintals == Decimal("9.80")
    assert res.expected_payment_inr == Decimal("23520.00")
    assert res.received_payment_inr == Decimal("22500.00")
    assert res.payment_difference_inr == Decimal("1020.00")
    assert res.is_shortfall is True


def test_msp_paddy_fixture_regression():
    """
    MSP comparison fixture:
    Paddy Common KMS 2026-27 benchmark is ₹2,441.00 / quintal.
    Agreed rate: ₹2,400.00 / quintal.
    Rate difference per quintal: -₹41.00.
    At 7.85 quintals: Value difference = 7.85 * -41.00 = -₹321.85.
    """
    req = MSPComparisonRequest(
        crop_name_or_id="paddy_common",
        variety="Common",
        confirmed_season="KMS 2026-27",
        agreed_rate_per_quintal=Decimal("2400.00"),
        net_weight_quintals=Decimal("7.85"),
    )
    comp = msp_service.compare_with_msp(req)
    assert comp.has_official_msp is True
    assert comp.msp_benchmark_rate_per_quintal == Decimal("2441.00")
    assert comp.rate_difference_per_quintal == Decimal("-41.00")
    assert comp.value_difference_inr == Decimal("-321.85")
    assert comp.is_below_msp is True


def test_invalid_deduction_rejected():
    """Deduction equal to or exceeding gross weight is rejected."""
    with pytest.raises(Exception):
        req = CalculationRequest(
            crop_name="వరి (Paddy)",
            gross_weight=Decimal("10.0"),
            gross_weight_unit=WeightUnit.QUINTAL,
            weight_deduction=Decimal("10.0"),  # 10 qtl == gross weight
            weight_deduction_unit=WeightUnit.QUINTAL,
            agreed_rate=Decimal("2400.0"),
            rate_unit=WeightUnit.QUINTAL,
            additional_charges=Decimal("0"),
            received_payment=Decimal("22000.0"),
            confirmed_by_farmer=True,
        )
        calculate_payment(req)


def test_media_validator_handles_short_audio_and_decoding():
    """validate_audio_media rejects empty or invalid audio streams."""
    with pytest.raises(Exception):
        validate_audio_media(b"")


def test_browser_streaming_audio_duration_decoding():
    """
    Verifies that live browser recordings (WebM/Ogg with unfinalized or zero Duration headers)
    correctly decode their duration and pass minimum duration bounds without AUDIO_TOO_SHORT.
    """
    from backend.app.core.media_validator import validate_audio_duration, _probe_audio_duration_ffprobe
    import subprocess, tempfile

    # Generate a 2.5s Opus in WebM without duration tag
    with tempfile.NamedTemporaryFile(suffix=".webm") as tf:
        subprocess.run(
            ["ffmpeg", "-y", "-f", "lavfi", "-i", "sine=frequency=1000:duration=2.5", "-c:a", "libopus", tf.name],
            capture_output=True,
            check=True
        )
        tf.seek(0)
        webm_bytes = tf.read()

    assert validate_audio_media(webm_bytes, "audio/webm") == "audio/webm"
    dur = validate_audio_duration(webm_bytes, "audio/webm")
    assert 2.0 <= dur <= 3.0

    # Generate a 2.5s Opus in Ogg
    with tempfile.NamedTemporaryFile(suffix=".ogg") as tf:
        subprocess.run(
            ["ffmpeg", "-y", "-f", "lavfi", "-i", "sine=frequency=1000:duration=2.5", "-c:a", "libopus", tf.name],
            capture_output=True,
            check=True
        )
        tf.seek(0)
        ogg_bytes = tf.read()

    assert validate_audio_media(ogg_bytes, "audio/ogg") == "audio/ogg"
    dur_ogg = validate_audio_duration(ogg_bytes, "audio/ogg")
    assert 2.0 <= dur_ogg <= 3.0

