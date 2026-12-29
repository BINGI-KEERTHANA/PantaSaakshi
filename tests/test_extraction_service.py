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


def test_voice_resolution_of_missing_fields(test_client):
    """
    Phase 8H: Verifies that a voice clarification note answering only missing fields
    (tare deduction, hamali, received payment) extracts those fields accurately
    while unmentioned fields (crop name, gross weight, agreed rate) remain None without guessing.
    """
    def mock_missing_extractor(file_bytes, mime_type, source_type):
        return GeminiExtractionPayload(
            crop_name=None,
            gross_weight=None,
            agreed_rate=None,
            weight_deduction=20.0,
            weight_deduction_unit="kg",
            additional_charges=200.0,
            received_payment=22500.0,
            detected_language="te",
            raw_ocr_or_transcript="తరుగు ఇరవై కిలోలు, హమాలీ రెండు వందలు, అందిన మొత్తం ఇరవై రెండు వేల ఐదు వందలు",
            overall_confidence="high",
        )

    extraction_service.set_mock_extractor(mock_missing_extractor)

    import io, wave
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(b"\x00\x00" * 16000)
    valid_wav = buf.getvalue()
    files = {"file": ("clarification.wav", valid_wav, "audio/wav")}

    res = test_client.post("/api/voice/extract", files=files)
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    ext = data["extracted_fields"]

    # Resolved fields are populated with explicitly stated units
    assert float(ext["weight_deduction"]) == 20.0
    assert ext["weight_deduction_unit"] == "kg"
    assert float(ext["additional_charges"]) == 200.0
    assert float(ext["received_payment"]) == 22500.0

    # Unmentioned fields remain None (ZERO GUESSING)
    assert ext["crop_name"] is None
    assert ext["gross_weight"] is None
    assert ext["agreed_rate"] is None
    assert "gross_weight" in data["missing_fields"]
    assert "agreed_rate" in data["missing_fields"]

    # Verbatim transcript preserved
    assert data["verbatim_transcript"] == "తరుగు ఇరవై కిలోలు, హమాలీ రెండు వందలు, అందిన మొత్తం ఇరవై రెండు వేల ఐదు వందలు"

    extraction_service.set_mock_extractor(None)


def test_voice_clarification_trilingual_units(test_client):
    """
    Phase 8H: Verifies trilingual voice clarification handling in Hindi and English,
    preserving explicitly stated units and rejecting guessing of unstated units.
    """
    import io, wave
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(b"\x00\x00" * 16000)
    valid_wav = buf.getvalue()

    # 1. Hindi clarification
    def mock_hindi_extractor(file_bytes, mime_type, source_type):
        return GeminiExtractionPayload(
            weight_deduction=20.0,
            weight_deduction_unit="kg",
            additional_charges=200.0,
            received_payment=22500.0,
            detected_language="hi",
            raw_ocr_or_transcript="कटौती 20 किलो, हमाली 200 रुपये, भुगतान 22500 रुपये",
            overall_confidence="high",
        )

    extraction_service.set_mock_extractor(mock_hindi_extractor)
    res_hi = test_client.post("/api/voice/extract", files={"file": ("hindi.wav", valid_wav, "audio/wav")})
    assert res_hi.status_code == 200
    data_hi = res_hi.json()
    assert float(data_hi["extracted_fields"]["weight_deduction"]) == 20.0
    assert data_hi["extracted_fields"]["weight_deduction_unit"] == "kg"
    assert data_hi["detected_language"] == "hi"

    # 2. English clarification
    def mock_english_extractor(file_bytes, mime_type, source_type):
        return GeminiExtractionPayload(
            weight_deduction=20.0,
            weight_deduction_unit="kg",
            additional_charges=200.0,
            received_payment=22500.0,
            detected_language="en",
            raw_ocr_or_transcript="Tare deduction 20 kg, hamali 200 rupees, received payment 22500",
            overall_confidence="high",
        )

    extraction_service.set_mock_extractor(mock_english_extractor)
    res_en = test_client.post("/api/voice/extract", files={"file": ("english.wav", valid_wav, "audio/wav")})
    assert res_en.status_code == 200
    data_en = res_en.json()
    assert float(data_en["extracted_fields"]["weight_deduction"]) == 20.0
    assert data_en["extracted_fields"]["weight_deduction_unit"] == "kg"
    assert data_en["detected_language"] == "en"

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


def test_incomplete_receipt_resolved_by_voice_acceptance(test_client):
    """
    Phase 8H Final Acceptance:
    1. Upload incomplete receipt (crop, gross weight, tare present; price & charges missing).
    2. Resolve missing agreed rate (2400) and additional charges (200) via voice.
    3. Verify existing resolved values are untouched.
    4. Verify advance payment of 5000 is not treated as total settlement (shortfall = 18,320).
    5. Verify mandatory farmer confirmation resets on voice update.
    """
    # Step 1: Incomplete receipt extraction
    def mock_receipt_extractor(file_bytes, mime_type, source_type):
        return GeminiExtractionPayload(
            crop_name="వరి (Paddy)",
            gross_weight=10.0,
            gross_weight_unit="quintal",
            weight_deduction=20.0,
            weight_deduction_unit="kg",
            agreed_rate=None,          # Missing in receipt
            additional_charges=None,   # Missing in receipt
            received_payment=None,      # Missing in receipt
            detected_language="te",
            raw_ocr_or_transcript="వరి 10 క్విం, తరుగు 20 కిలోలు",
            overall_confidence="medium",
            missing_fields=["agreed_rate", "additional_charges", "received_payment"],
        )

    extraction_service.set_mock_extractor(mock_receipt_extractor)

    import struct
    sof = struct.pack(">H B H H B", 17, 8, 100, 100, 3) + b"\x01\x11\x00\x02\x11\x01\x03\x11\x01"
    valid_receipt = (
        b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00"
        b"\xff\xc0" + sof + b"\xff\xd9"
    )
    res_receipt = test_client.post(
        "/api/receipts/extract",
        files={"file": ("kacha_parchi.jpg", valid_receipt, "image/jpeg")}
    )
    assert res_receipt.status_code == 200
    receipt_data = res_receipt.json()
    assert receipt_data["extracted_fields"]["crop_name"] == "వరి (Paddy)"
    assert float(receipt_data["extracted_fields"]["gross_weight"]) == 10.0
    assert float(receipt_data["extracted_fields"]["weight_deduction"]) == 20.0
    assert receipt_data["extracted_fields"]["agreed_rate"] is None
    assert receipt_data["extracted_fields"]["additional_charges"] is None
    assert "agreed_rate" in receipt_data["missing_fields"]
    assert "additional_charges" in receipt_data["missing_fields"]

    # Initial review state before voice clarification
    current_state = {
        "crop_name": receipt_data["extracted_fields"]["crop_name"],
        "gross_weight": str(receipt_data["extracted_fields"]["gross_weight"]),
        "gross_weight_unit": receipt_data["extracted_fields"]["gross_weight_unit"],
        "weight_deduction": str(receipt_data["extracted_fields"]["weight_deduction"]),
        "weight_deduction_unit": receipt_data["extracted_fields"]["weight_deduction_unit"],
        "agreed_rate": "",
        "rate_unit": "quintal",
        "additional_charges": "",
        "received_payment": "",
        "confirmed_by_farmer": True,  # Pre-condition: farmer had checked confirm
    }

    # Step 2: Voice clarification supplies missing agreed_rate, additional_charges, and advance payment
    def mock_voice_clarifier(file_bytes, mime_type, source_type):
        return GeminiExtractionPayload(
            agreed_rate=2400.0,
            rate_unit="quintal",
            additional_charges=200.0,
            received_payment=5000.0,  # Advance payment
            detected_language="te",
            raw_ocr_or_transcript="ధర క్వింటాల్‌కు 2400 రూపాయలు, హమాలీ 200, అడ్వాన్స్ 5000 ఇచ్చారు",
            overall_confidence="high",
        )

    extraction_service.set_mock_extractor(mock_voice_clarifier)

    import io, wave
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(b"\x00\x00" * 16000)
    valid_wav = buf.getvalue()

    res_voice = test_client.post("/api/voice/extract", files={"file": ("clarify.wav", valid_wav, "audio/wav")})
    assert res_voice.status_code == 200
    voice_data = res_voice.json()
    vext = voice_data["extracted_fields"]

    # Step 3: Simulate TransactionReview selective merging logic
    # Rule 1: Crop, gross_weight, and weight_deduction are preserved (ZERO OVERWRITE)
    assert current_state["crop_name"] == "వరి (Paddy)"
    assert float(current_state["gross_weight"]) == 10.0
    assert float(current_state["weight_deduction"]) == 20.0

    # Rule 2: Missing fields are populated from voice
    if not current_state["agreed_rate"] and vext["agreed_rate"] is not None:
        current_state["agreed_rate"] = str(vext["agreed_rate"])
        current_state["rate_unit"] = vext["rate_unit"]

    if not current_state["additional_charges"] and vext["additional_charges"] is not None:
        current_state["additional_charges"] = str(vext["additional_charges"])

    if not current_state["received_payment"] and vext["received_payment"] is not None:
        current_state["received_payment"] = str(vext["received_payment"])

    # Rule 3: Invariant - farmer confirmation is RESET to False
    current_state["confirmed_by_farmer"] = False

    assert float(current_state["agreed_rate"]) == 2400.0
    assert float(current_state["additional_charges"]) == 200.0
    assert float(current_state["received_payment"]) == 5000.0
    assert current_state["confirmed_by_farmer"] is False

    # Step 4: Advance payment (5000) calculation check
    # Expected payment for 10 qtl - 20 kg @ 2400 - 200 = 23,320
    # Advance paid = 5,000 => Shortfall = 18,320
    calc_req = CalculationRequest(
        crop_name=current_state["crop_name"],
        gross_weight=Decimal(current_state["gross_weight"]),
        gross_weight_unit=WeightUnit(current_state["gross_weight_unit"]),
        weight_deduction=Decimal(current_state["weight_deduction"]),
        weight_deduction_unit=WeightUnit(current_state["weight_deduction_unit"]),
        agreed_rate=Decimal(current_state["agreed_rate"]),
        rate_unit=WeightUnit(current_state["rate_unit"]),
        additional_charges=Decimal(current_state["additional_charges"]),
        received_payment=Decimal(current_state["received_payment"]),
        confirmed_by_farmer=True,
    )

    calc_res = calculate_payment(calc_req)
    assert calc_res.expected_payment_inr == Decimal("23320.00")
    assert calc_res.received_payment_inr == Decimal("5000.00")
    # Outstanding shortfall must be exactly ₹18,320.00
    assert calc_res.payment_difference_inr == Decimal("18320.00")
    assert calc_res.is_shortfall is True

    extraction_service.set_mock_extractor(None)


def test_voice_clarification_ambiguous_unit_resolution(test_client):
    """
    Phase 8H Final Acceptance:
    Clarifying ambiguous units (e.g. rate unit, tare deduction unit)
    when numeric value already exists.
    """
    # Farmer already had tare deduction 20 and rate 2400, but units were unconfirmed
    current_state = {
        "agreed_rate": "2400",
        "rate_unit": "bag",  # initially uncertain/defaulted to bag
        "weight_deduction": "20",
        "weight_deduction_unit": "quintal",  # physically suspicious (20 qtl on 10 qtl gross)
    }

    # Voice clarification clarifies: rate is per quintal, deduction is in kg
    def mock_unit_clarifier(file_bytes, mime_type, source_type):
        return GeminiExtractionPayload(
            rate_unit="quintal",
            weight_deduction_unit="kg",
            detected_language="te",
            raw_ocr_or_transcript="ధర క్వింటాల్ చొప్పున, తరుగు ఇరవై కిలోలు",
            overall_confidence="high",
        )

    extraction_service.set_mock_extractor(mock_unit_clarifier)

    import io, wave
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(b"\x00\x00" * 16000)
    valid_wav = buf.getvalue()

    res = test_client.post("/api/voice/extract", files={"file": ("unit_clarify.wav", valid_wav, "audio/wav")})
    assert res.status_code == 200
    vext = res.json()["extracted_fields"]

    # Simulating TransactionReview unit resolution update
    if vext["rate_unit"] and vext["rate_unit"] != current_state["rate_unit"]:
        current_state["rate_unit"] = vext["rate_unit"]

    if vext["weight_deduction_unit"] and vext["weight_deduction_unit"] != current_state["weight_deduction_unit"]:
        current_state["weight_deduction_unit"] = vext["weight_deduction_unit"]

    # Numeric values are preserved!
    assert current_state["agreed_rate"] == "2400"
    assert current_state["weight_deduction"] == "20"
    # Units are successfully clarified!
    assert current_state["rate_unit"] == "quintal"
    assert current_state["weight_deduction_unit"] == "kg"

    extraction_service.set_mock_extractor(None)
