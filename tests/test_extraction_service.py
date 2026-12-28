import io
import pytest
from decimal import Decimal
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.schemas.financial import WeightUnit, FieldConfidence, CalculationRequest
from backend.app.schemas.extraction import MultimodalExtractionResponse
from backend.app.services.calculator import calculate_payment
from backend.app.services.extraction_service import (
    extraction_service,
    GeminiExtractionPayload,
    parse_gemini_response,
)


@pytest.fixture
def test_client():
    return TestClient(app)


def test_complete_receipt_extraction_and_regression_pipeline():
    """
    Simulates extracting complete receipt PS-001 (Paddy/వరి).
    Tests full pipeline: Extraction -> Review Payload -> Calculation Engine -> ₹23,320 / ₹820.
    """
    mock_raw = GeminiExtractionPayload(
        crop_name="వరి (Paddy)",
        gross_weight=10.0,
        gross_weight_unit="quintal",
        weight_deduction=20.0,
        weight_deduction_unit="kg",
        agreed_rate=2400.0,
        rate_unit="quintal",
        additional_charges=200.0,
        received_payment=22500.0,
        transaction_date="2026-12-28",
        detected_language="te",
        raw_ocr_or_transcript="వరి 10 క్విం, తరుగు 20 కిలోలు, రేటు ₹2,400, హమాలీ ₹200, అందినది ₹22,500",
        overall_confidence="high",
        missing_fields=[],
        uncertain_fields=[],
        farmer_notes_telugu="వరి 10 క్వింటాళ్లు, తరుగు 20 కిలోలు, రేటు ₹2,400 వివరాలు స్పష్టంగా గుర్తించబడ్డాయి.",
    )

    response: MultimodalExtractionResponse = parse_gemini_response(
        raw=mock_raw,
        source_type="receipt_image",
        processing_time=1.25,
    )

    assert response.success is True
    assert response.source_type == "receipt_image"
    assert response.detected_language == "te"
    assert response.extracted_fields.crop_name == "వరి (Paddy)"
    assert response.extracted_fields.gross_weight == Decimal("10")
    assert response.extracted_fields.weight_deduction == Decimal("20")
    assert response.extracted_fields.agreed_rate == Decimal("2400")
    assert response.extracted_fields.additional_charges == Decimal("200")
    assert response.extracted_fields.received_payment == Decimal("22500")
    assert response.is_ready_for_farmer_confirmation is True
    assert len(response.missing_fields) == 0

    # Verify editable review payload
    review = response.editable_review_payload
    assert review["crop_name"] == "వరి (Paddy)"
    assert review["gross_weight"] == "10"
    assert review["agreed_rate"] == "2400"
    assert review["confirmed_by_farmer"] is False  # Must be unconfirmed by default!

    # Farmer reviews and confirms: feed confirmed payload into deterministic calculator
    calc_req = CalculationRequest(
        crop_name=review["crop_name"],
        gross_weight=Decimal(review["gross_weight"]),
        gross_weight_unit=WeightUnit(review["gross_weight_unit"]),
        weight_deduction=Decimal(review["weight_deduction"]),
        weight_deduction_unit=WeightUnit(review["weight_deduction_unit"]),
        agreed_rate=Decimal(review["agreed_rate"]),
        rate_unit=WeightUnit(review["rate_unit"]),
        additional_charges=Decimal(review["additional_charges"]),
        received_payment=Decimal(review["received_payment"]),
        confirmed_by_farmer=True,  # Farmer explicitly confirms
    )

    calc_res = calculate_payment(calc_req)
    # Strict Regression Check: Expected Payment = ₹23,320.00, Shortfall = ₹820.00
    assert calc_res.expected_payment_inr == Decimal("23320.00")
    assert calc_res.payment_difference_inr == Decimal("820.00")
    assert calc_res.is_shortfall is True


def test_incomplete_receipt_zero_guessing_guardrail():
    """
    Receipt has gross weight and rate, but tare and charges are completely absent.
    Zero-Guessing Guardrail: Tare and charges must be None, NEVER assumed to be zero.
    """
    mock_raw = GeminiExtractionPayload(
        crop_name="పత్తి (Cotton)",
        gross_weight=15.5,
        gross_weight_unit="quintal",
        weight_deduction=None,      # Not in receipt!
        additional_charges=None,    # Not in receipt!
        agreed_rate=8200.0,
        rate_unit="quintal",
        received_payment=None,
        overall_confidence="medium",
        missing_fields=["weight_deduction", "additional_charges", "received_payment"],
        uncertain_fields=[],
    )

    response = parse_gemini_response(mock_raw, source_type="receipt_image", processing_time=0.95)

    assert response.extracted_fields.gross_weight == Decimal("15.5")
    assert response.extracted_fields.weight_deduction is None  # MUST NOT be Decimal("0")
    assert response.extracted_fields.additional_charges is None # MUST NOT be Decimal("0")
    assert "weight_deduction" in response.missing_fields
    assert "additional_charges" in response.missing_fields

    # Clarification questions must prompt for missing tare and charges
    q_fields = [q.field for q in response.clarification_questions]
    assert "weight_deduction" in q_fields
    assert "additional_charges" in q_fields


def test_unclear_handwritten_receipt_flags_uncertainty():
    """
    Smudged receipt where rate is illegible.
    Must flag uncertainty, mark readiness as False, and ask clarification question.
    """
    mock_raw = GeminiExtractionPayload(
        crop_name="మిర్చి (Chilli)",
        gross_weight=20.0,
        gross_weight_unit="quintal",
        agreed_rate=None,  # Smudged/unreadable
        overall_confidence="low",
        missing_fields=["agreed_rate"],
        uncertain_fields=["agreed_rate"],
    )

    response = parse_gemini_response(mock_raw, source_type="receipt_image", processing_time=1.1)

    assert response.extracted_fields.agreed_rate is None
    assert response.is_ready_for_farmer_confirmation is False
    assert "agreed_rate" in response.missing_fields
    assert any(q.field == "agreed_rate" for q in response.clarification_questions)


def test_telugu_numerical_accuracy_audio_extraction():
    """
    Telugu voice input with spoken number words:
    'పది క్వింటాళ్లు' (10) vs 'వంద' (100) vs 'వెయ్యి' (1000).
    Verifies that 10 is extracted, not 100 or 1000.
    """
    mock_raw = GeminiExtractionPayload(
        crop_name="వరి",
        gross_weight=10.0,
        gross_weight_unit="quintal",
        agreed_rate=2400.0,
        rate_unit="quintal",
        additional_charges=1000.0,  # "వెయ్యి రూపాయలు హమాలీ"
        detected_language="te",
        raw_ocr_or_transcript="వరి పది క్వింటాళ్లు అమ్మినాను, రేటు రెండు వేల నాలుగు వందలు, హమాలీ వెయ్యి రూపాయలు",
        overall_confidence="high",
        missing_fields=[],
        uncertain_fields=[],
    )

    response = parse_gemini_response(mock_raw, source_type="voice_audio", processing_time=0.8)

    assert response.extracted_fields.gross_weight == Decimal("10")
    assert response.extracted_fields.agreed_rate == Decimal("2400")
    assert response.extracted_fields.additional_charges == Decimal("1000")
    assert response.verbatim_transcript is not None
    assert "పది" in response.verbatim_transcript


def test_mixed_units_not_flagged_as_uncertain():
    """
    Mixed units: Quintal gross weight with kg deduction.
    This is standard mandi practice and must NOT be flagged as uncertain.
    """
    mock_raw = GeminiExtractionPayload(
        crop_name="మొక్కజొన్న",
        gross_weight=12.0,
        gross_weight_unit="quintal",
        weight_deduction=30.0,
        weight_deduction_unit="kg",
        agreed_rate=2100.0,
        rate_unit="quintal",
        overall_confidence="high",
        missing_fields=[],
        uncertain_fields=["weight_deduction"],  # Model erroneously flagged unit difference
    )

    response = parse_gemini_response(mock_raw, source_type="receipt_image", processing_time=0.75)

    # Parser must clear false uncertainty for valid mixed units
    assert "weight_deduction" not in response.uncertain_fields
    assert response.extracted_fields.gross_weight == Decimal("12")
    assert response.extracted_fields.weight_deduction == Decimal("30")


def test_discrepancy_warning_without_accusing_fraud():
    """
    Large discrepancy between expected (10 * 2400 = 24,000) and received (10,000).
    Must return a polite, neutral advisory warning without calling it fraud or cheating.
    """
    mock_raw = GeminiExtractionPayload(
        crop_name="వరి",
        gross_weight=10.0,
        agreed_rate=2400.0,
        received_payment=10000.0,  # Massive discrepancy
        overall_confidence="high",
    )

    response = parse_gemini_response(mock_raw, source_type="receipt_image", processing_time=0.5)

    assert response.discrepancy_warning is not None
    # Must NOT contain accusatory language
    assert "మోసం" not in response.discrepancy_warning  # "fraud/cheating"
    assert "fraud" not in response.discrepancy_warning.lower()
    assert "వ్యత్యాసం" in response.discrepancy_warning  # "difference/discrepancy"


def test_receipt_extract_api_endpoint(test_client):
    """
    Tests POST /api/receipts/extract with valid JPEG file and mock injection.
    """
    def mock_extractor(file_bytes, mime_type, source_type):
        return GeminiExtractionPayload(
            crop_name="వరి (Paddy)",
            gross_weight=10.0,
            gross_weight_unit="quintal",
            weight_deduction=20.0,
            weight_deduction_unit="kg",
            agreed_rate=2400.0,
            rate_unit="quintal",
            additional_charges=200.0,
            received_payment=22500.0,
            detected_language="te",
            raw_ocr_or_transcript="వరి 10 క్విం | రేటు ₹2400 | తరుగు 20 కిలోలు",
            overall_confidence="high",
        )

    extraction_service.set_mock_extractor(mock_extractor)

    # Valid JPEG header with dimensions
    import struct
    sof = struct.pack(">H B H H B", 17, 8, 100, 100, 3) + b"\x01\x11\x00\x02\x11\x01\x03\x11\x01"
    valid_jpeg = (
        b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00"
        b"\xff\xc0" + sof + b"\xff\xd9"
    )
    files = {"file": ("receipt.jpg", valid_jpeg, "image/jpeg")}

    res = test_client.post("/api/receipts/extract", files=files)
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["source_type"] == "receipt_image"
    assert data["extracted_fields"]["crop_name"] == "వరి (Paddy)"
    assert data["extracted_fields"]["gross_weight"] == "10"

    # Reset mock
    extraction_service.set_mock_extractor(None)


def test_voice_extract_api_endpoint(test_client):
    """
    Tests POST /api/voice/extract with valid WAV file and mock injection.
    """
    def mock_extractor(file_bytes, mime_type, source_type):
        return GeminiExtractionPayload(
            crop_name="పత్తి (Cotton)",
            gross_weight=12.0,
            gross_weight_unit="quintal",
            agreed_rate=7800.0,
            rate_unit="quintal",
            detected_language="te",
            raw_ocr_or_transcript="పన్నెండు క్వింటాళ్ల పత్తి, రేటు ఏడు వేల ఎనిమిది వందలు",
            overall_confidence="high",
        )

    extraction_service.set_mock_extractor(mock_extractor)

    # Valid WAV buffer (1 second duration)
    import io, wave
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(b"\x00\x00" * 16000)
    valid_wav = buf.getvalue()
    files = {"file": ("audio.wav", valid_wav, "audio/wav")}

    res = test_client.post("/api/voice/extract", files=files)
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["source_type"] == "voice_audio"
    assert data["extracted_fields"]["crop_name"] == "పత్తి (Cotton)"
    assert data["verbatim_transcript"] == "పన్నెండు క్వింటాళ్ల పత్తి, రేటు ఏడు వేల ఎనిమిది వందలు"

    # Reset mock
    extraction_service.set_mock_extractor(None)


def test_disguised_executable_rejected_at_api_level(test_client):
    """
    Uploading a disguised Windows executable (.exe with .jpg extension)
    must be blocked with HTTP 415 by the API layer.
    """
    fake_jpg = b"MZ\x90\x00\x03" + b"\x00" * 50
    files = {"file": ("malicious.jpg", fake_jpg, "image/jpeg")}

    res = test_client.post("/api/receipts/extract", files=files)
    assert res.status_code == 415
    detail = res.json()["detail"]
    assert detail["error"] == "DISGUISED_EXECUTABLE_REJECTED"
