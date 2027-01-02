import io
import time
import wave
import struct
import pytest
from decimal import Decimal
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.schemas.assistant import TextQuestionRequest, AudioRetrievalRequest
from backend.app.services.assistant_service import assistant_service
from backend.app.services.tts_service import tts_service
from backend.app.services.assistant_store import session_store, audio_cache_store
from backend.app.core.media_validator import validate_audio_duration


@pytest.fixture(autouse=True)
def reset_stores_and_mocks():
    """Resets memory stores and mock hooks before each test."""
    session_store._sessions.clear()
    session_store._last_accessed.clear()
    audio_cache_store._cache.clear()
    assistant_service.set_mock_llm_completer(None)
    assistant_service.set_mock_transcriber(None)
    tts_service.set_mock_synthesizer(None)
    yield
    assistant_service.set_mock_llm_completer(None)
    assistant_service.set_mock_transcriber(None)
    tts_service.set_mock_synthesizer(None)


def create_synthetic_wav(duration_seconds: float = 2.0, sample_rate: int = 16000) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        num_frames = int(duration_seconds * sample_rate)
        w.writeframes(b"\x00\x00" * num_frames)
    return buf.getvalue()


def create_synthetic_m4a(duration_seconds: float = 2.0) -> bytes:
    ftyp = struct.pack(">I4sI4s", 16, b"ftyp", 0, b"isom")
    timescale = 1000
    dur = int(duration_seconds * timescale)
    mvhd_payload = struct.pack(">B3sIIII", 0, b"\x00\x00\x00", 0, 0, timescale, dur) + b"\x00" * 92
    mvhd = struct.pack(">I4s", len(mvhd_payload) + 8, b"mvhd") + mvhd_payload
    moov = struct.pack(">I4s", len(mvhd) + 8, b"moov") + mvhd
    return ftyp + moov


def create_synthetic_ogg(duration_seconds: float = 2.0, sample_rate: int = 44100) -> bytes:
    vorbis_hdr = b"\x01vorbis" + struct.pack("<IBI", 0, 1, sample_rate) + b"\x00" * 15
    page1 = b"OggS\x00\x02" + struct.pack("<Q", 0) + struct.pack("<II", 1234, 0) + b"\x00\x00\x00\x00\x01" + bytes([len(vorbis_hdr)]) + vorbis_hdr
    granule = int(duration_seconds * sample_rate)
    page2 = b"OggS\x00\x04" + struct.pack("<Q", granule) + struct.pack("<II", 1234, 1) + b"\x00\x00\x00\x00\x01\x04data"
    return page1 + page2


def create_synthetic_mp3(duration_seconds: float = 2.0) -> bytes:
    # MPEG 1 Layer 3, 128 kbps, 44100 Hz -> frame_size = 417 bytes, 1152 samples/frame (~0.0261s)
    frame_hdr = b"\xff\xfb\x90\x00"
    frame = frame_hdr + b"\x00" * 413
    num_frames = max(1, int(duration_seconds / (1152.0 / 44100.0)))
    return frame * num_frames


def create_synthetic_webm(duration_seconds: float = 2.0) -> bytes:
    ebml = b"\x1a\x45\xdf\xa3\x01\x00\x00\x1f\x42\x82\x84webm"
    dur_tag = b"\x44\x89\x84" + struct.pack(">f", duration_seconds * 1000.0)
    return ebml + dur_tag


# =====================================================================
# 1. Multi-Format Audio Duration Validation Tests
# =====================================================================

def test_audio_duration_validation_across_all_formats():
    """Verifies duration calculation across WAV, MP3, OGG, M4A, WebM."""
    wav = create_synthetic_wav(2.5)
    assert 2.4 < validate_audio_duration(wav, "audio/wav") < 2.6

    m4a = create_synthetic_m4a(3.0)
    assert 2.9 < validate_audio_duration(m4a, "audio/x-m4a") < 3.1

    ogg = create_synthetic_ogg(2.0)
    assert 1.9 < validate_audio_duration(ogg, "audio/ogg") < 2.1

    mp3 = create_synthetic_mp3(2.5)
    assert 2.4 < validate_audio_duration(mp3, "audio/mpeg") < 2.7

    webm = create_synthetic_webm(3.5)
    assert 3.4 < validate_audio_duration(webm, "audio/webm") < 3.6


def test_corrupted_non_wav_audio_rejected():
    """Verifies that corrupted MP3 or OGG headers are rejected with HTTP 422."""
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc_info:
        validate_audio_duration(b"\xff\xfb\x00corrupted_mp3_garbage", "audio/mpeg")
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["error"] == "CORRUPTED_AUDIO_HEADER"


# =====================================================================
# 2. Conversational Language Detection & Ambiguous Fallback Tests
# =====================================================================

@pytest.mark.asyncio
async def test_language_detection_independent_of_ui():
    """Language detection detects Hindi independently even if UI language is Telugu."""
    assistant_service.set_mock_llm_completer(lambda q, hist, ctx: "नमस्ते किसान भाई, आपका स्वागत है।")

    req = TextQuestionRequest(
        question="मुझे धान का सरकारी भाव बताइए",
        ui_language="te",  # UI is Telugu!
    )
    res = await assistant_service.ask_text(req)
    assert res.detected_language == "hi"
    assert res.language_name == "Hindi"
    assert "नमस्ते" in res.answer_text


@pytest.mark.asyncio
async def test_ambiguous_language_fallback_to_ui():
    """Ambiguous/number-only question falls back to UI language (Telugu default)."""
    assistant_service.set_mock_llm_completer(lambda q, hist, ctx: "నమస్కారం అండీ, మీ ప్రశ్న అర్ధం కాలేదు.")

    req = TextQuestionRequest(
        question="12345 ???",
        ui_language="te",
    )
    res = await assistant_service.ask_text(req)
    assert res.detected_language == "te"


# =====================================================================
# 3. Grounded MSP Dataset v2026.12.1 Tests
# =====================================================================

@pytest.mark.asyncio
async def test_grounded_msp_paddy_query():
    """Farmer query about Paddy MSP retrieves official PIB PRID 2269182 data."""
    def mock_completer(q, hist, ctx):
        assert ctx["is_msp"] is True
        assert ctx["msp_data"]["crop_id"] == "paddy_common"
        assert ctx["msp_data"]["msp_rate_inr_per_quintal"] == "2441.00"
        return "వరి సాధారణ రకానికి 2026-27 సంవత్సరానికి అధికారిక మద్దతు ధర క్వింటాల్‌కు ₹2,441.00."

    assistant_service.set_mock_llm_completer(mock_completer)

    req = TextQuestionRequest(
        question="వరి క్వింటాల్‌కు ప్రభుత్వం ఇచ్చే మద్దతు ధర (MSP) ఎంత?",
        ui_language="te",
    )
    res = await assistant_service.ask_text(req)
    assert res.is_msp_query is True
    assert res.msp_benchmark["msp_rate_inr_per_quintal"] == "2441.00"
    assert "₹2,441.00" in res.answer_text


@pytest.mark.asyncio
async def test_refusal_to_invent_msp_for_non_msp_crop():
    """Commercial crop with has_msp=False (Red Chili / Turmeric) explicitly states no MSP."""
    def mock_completer(q, hist, ctx):
        assert ctx["is_msp"] is True
        assert ctx["msp_data"]["has_msp"] is False
        return "మిర్చి వాణిజ్య పంట కాబట్టి దీనికి ప్రభుత్వ మద్దతు ధర (MSP) ఉండదు. బహిరంగ మార్కెట్ డిమాండ్ ఆధారంగా ధర నిర్ణయిస్తారు."

    assistant_service.set_mock_llm_completer(mock_completer)

    req = TextQuestionRequest(
        question="మిర్చికి గవర్నమెంట్ MSP ఎంత నిర్ణయించింది?",
        ui_language="te",
    )
    res = await assistant_service.ask_text(req)
    assert res.is_msp_query is True
    assert res.msp_benchmark["has_msp"] is False
    assert "మద్దతు ధర (MSP) ఉండదు" in res.answer_text


# =====================================================================
# 4. Financial Calculation via Python Decimal & No-Cheating Guardrail
# =====================================================================

@pytest.mark.asyncio
async def test_financial_calculation_routed_through_decimal_engine():
    """
    Mandatory baseline calculation:
    10 quintals gross, 20 kg deduction, ₹2400 rate, ₹200 hamali, ₹22500 received
    -> Expected: ₹23,320.00, Shortfall: ₹820.00
    Framed respectfully without fraud accusation.
    """
    def mock_completer(q, hist, ctx):
        assert ctx["is_fin"] is True
        assert ctx["fin_data"]["expected_payment_inr"] == "23320.00"
        assert ctx["fin_data"]["payment_difference_inr"] == "820.00"
        assert ctx["fin_data"]["is_shortfall"] is True
        return "రైతు లెక్కల ప్రకారం మీకు ఇంకా ₹820.00 బకాయి రావలసి ఉన్నట్లు కనిపిస్తోంది. దయచేసి ఈ లెక్కలను వ్యాపారితో సరిచూసుకోండి."

    assistant_service.set_mock_llm_completer(mock_completer)

    req = TextQuestionRequest(
        question="నేను 10 క్వింటాళ్లు అమ్మితే రేటు 2400 చెప్పారు, తరుగు 20 కిలోలు తీశారు, హమాలీ 200, చేతికి 22500 ఇచ్చారు. లెక్క సరిపోయిందా?",
        ui_language="te",
    )
    res = await assistant_service.ask_text(req)
    assert res.is_financial_calculation is True
    assert res.calculation_summary["expected_payment_inr"] == "23320.00"
    assert res.calculation_summary["payment_difference_inr"] == "820.00"
    assert "₹820.00" in res.answer_text
    # Guardrail check: No accusation of cheating
    assert "మోసం" not in res.answer_text
    assert "దగా" not in res.answer_text
    assert "fraud" not in res.answer_text.lower()


@pytest.mark.asyncio
async def test_problematic_transcript_financial_safety_guardrail():
    """
    REGRESSION TEST: Exact problematic transcript from Phase 4 live audio benchmark:
    "నేను పది క్వింటాళ్ల వడ్లు అమ్మాను. ఒక క్వింటాల్‌కు రెండు వేల నాలుగు వందల రూపాయలు చెప్పారు. ఇరవై క్వింటాలో తగ్గించారు. నాకు ఇరవై రెండు వేల ఐదు వందల రూపాయలు ఇచ్చారు."
    CRITICAL FINANCIAL SAFETY VERIFICATIONS:
    1. Spoken numbers are normalized: 10 quintals gross, ₹2400 rate, 20 deduction, ₹22500 received.
    2. Stated deduction unit says 'క్వింటాలో' (quintals) -> 20 quintals >= 10 quintals gross is physically inconsistent!
       Deduction unit is marked ambiguous and unconfirmed.
    3. Missing charges (hamali/commission) are preserved strictly as NULL (None); NEVER assumed ₹0 or ₹200.
    4. Deterministic calculation engine strictly REFUSES to compute final expected payment or shortfall.
       expected_payment_inr is None, payment_difference_inr is None.
    5. clarification_needed is True, requires_farmer_confirmation is True.
    6. Assistant instructs farmer to clarify deduction unit (20 kg vs 20 qtl) and charges, with zero fraud accusations.
    """
    def mock_completer(q, hist, ctx):
        assert ctx["is_fin"] is True
        fin = ctx["fin_data"]
        # Must preserve missing charges as null
        assert fin["additional_charges"] is None
        # Must NOT have calculated final expected payment or shortfall
        assert fin["expected_payment_inr"] is None
        assert fin["payment_difference_inr"] is None
        # Must flag deduction unit as ambiguous
        assert fin["weight_deduction_unit_confirmed"] is False
        assert fin["weight_deduction_ambiguous"] is True
        assert fin["gross_weight"] == "10"
        assert fin["agreed_rate"] == "2400"
        assert fin["weight_deduction"] == "20"
        assert fin["received_payment"] == "22500"
        assert "additional_charges" in fin["missing_fields"]
        assert "weight_deduction_unit" in fin["uncertain_fields"]
        return (
            "మీరు 10 క్వింటాళ్ల వడ్లు, క్వింటాల్‌కు ₹2,400 రేటు, ₹22,500 అందినట్లు చెప్పారు. "
            "అయితే తరుగు '20 క్వింటాళ్లు' అని వినిపించింది. ఇది 20 కిలోలా లేక క్వింటాళ్లా? "
            "అలాగే హమాలీ ఖర్చులు ఏమైనా ఉన్నాయా? దయచేసి ఈ వివరాలను స్పష్టం చేసి నిర్ధారించండి."
        )

    assistant_service.set_mock_llm_completer(mock_completer)

    exact_transcript = (
        "నేను పది క్వింటాళ్ల వడ్లు అమ్మాను. ఒక క్వింటాల్‌కు రెండు వేల నాలుగు వందల రూపాయలు చెప్పారు. "
        "ఇరవై క్వింటాలో తగ్గించారు. నాకు ఇరవై రెండు వేల ఐదు వందల రూపాయలు ఇచ్చారు."
    )

    req = TextQuestionRequest(question=exact_transcript, ui_language="te")
    res = await assistant_service.ask_text(req)

    assert res.is_financial_calculation is True
    assert res.clarification_needed is True
    assert res.requires_farmer_confirmation is True

    summary = res.calculation_summary
    assert summary is not None
    assert summary["gross_weight"] == "10"
    assert summary["agreed_rate"] == "2400"
    assert summary["weight_deduction"] == "20"
    assert summary["weight_deduction_unit_confirmed"] is False
    assert summary["weight_deduction_ambiguous"] is True
    assert summary["additional_charges"] is None  # Preserved strictly as NULL!
    assert summary["expected_payment_inr"] is None  # Blocked!
    assert summary["payment_difference_inr"] is None  # Blocked!

    # Response text must request clarification and confirmation
    assert "20 కిలోలా" in res.answer_text or "కిలో" in res.answer_text
    assert "హమాలీ" in res.answer_text
    assert "నిర్ధారించండి" in res.answer_text or "స్పష్టం" in res.answer_text

    # Guardrail check: No accusation of cheating or fraud
    assert "మోసం" not in res.answer_text
    assert "దగా" not in res.answer_text


# =====================================================================
# 5. Contextual Conversation Continuity Across Turns
# =====================================================================

@pytest.mark.asyncio
async def test_contextual_conversation_continuity():
    """Verifies that follow-up questions retain context within the temporary session."""
    turn_count = 0

    def mock_completer(q, hist, ctx):
        nonlocal turn_count
        turn_count += 1
        if turn_count == 1:
            assert len(hist) == 0
            return "పత్తి ప్రస్తుత మద్దతు ధర క్వింటాల్‌కు రూ. 8,667.00."
        else:
            assert len(hist) == 2  # Prior user + assistant turn
            assert "పత్తి" in hist[0].content
            return "అవును, లాంగ్ స్టేపుల్ పత్తికి ఇదే రేటు వర్తిస్తుంది."

    assistant_service.set_mock_llm_completer(mock_completer)

    # Turn 1
    req1 = TextQuestionRequest(question="పత్తి రేటు ఎంత?", ui_language="te")
    res1 = await assistant_service.ask_text(req1)
    session_id = res1.session_id

    # Turn 2 (Follow-up citing earlier session)
    req2 = TextQuestionRequest(question="ఇది లాంగ్ స్టేపుల్ రకానికేనా?", session_id=session_id, ui_language="te")
    res2 = await assistant_service.ask_text(req2)
    assert res2.session_id == session_id
    assert "లాంగ్ స్టేపుల్" in res2.answer_text


# =====================================================================
# 6. Audio Generation, Opaque Tokens, Caching & Recovery Tests
# =====================================================================

@pytest.mark.asyncio
async def test_audio_caching_and_opaque_token_recovery():
    """Verifies audio generation, caching, and token-based audio recovery."""
    synthetic_wav = create_synthetic_wav(1.5)
    call_count = 0

    def mock_synthesizer(text, lang, voice):
        nonlocal call_count
        call_count += 1
        return synthetic_wav, "audio/wav", None

    tts_service.set_mock_synthesizer(mock_synthesizer)
    assistant_service.set_mock_llm_completer(lambda q, hist, ctx: "నమస్కారం రైతు సోదరులకు.")

    # 1. Ask question with generate_audio=True
    req = TextQuestionRequest(question="హలో", generate_audio=True, ui_language="te")
    res = await assistant_service.ask_text(req)
    assert res.audio_available is True
    assert res.audio_token is not None
    assert call_count == 1

    # 2. Replay audio using retrieve_cached_or_generate_audio (must hit cache with 0 LLM/TTS cost)
    retrieval = await assistant_service.retrieve_cached_or_generate_audio(res.audio_token)
    assert retrieval.cached is True
    assert call_count == 1  # TTS was not called again!


@pytest.mark.asyncio
async def test_expired_or_invalid_audio_token_rejected():
    """Attempting recovery with unknown or expired token raises HTTP 404."""
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc_info:
        await assistant_service.retrieve_cached_or_generate_audio("aud_fake_nonexistent_token")
    assert exc_info.value.status_code == 404
    assert exc_info.value.detail["error"] == "EXPIRED_OR_INVALID_AUDIO_TOKEN"


@pytest.mark.asyncio
async def test_tts_rate_limit_preserves_text_response():
    """If TTS fails with rate limiting, text response is preserved safely without crash."""
    def mock_rate_limited(text, lang, voice):
        return None, "audio/wav", "RATE_LIMITED"

    tts_service.set_mock_synthesizer(mock_rate_limited)
    assistant_service.set_mock_llm_completer(lambda q, hist, ctx: "వరి మద్దతు ధర క్వింటాల్‌కు ₹2,441.00.")

    req = TextQuestionRequest(question="వరి ధర ఎంత?", generate_audio=True, ui_language="te")
    res = await assistant_service.ask_text(req)

    assert res.audio_available is False
    assert res.audio_error == "RATE_LIMITED"
    # Text is still 100% intact!
    assert "₹2,441.00" in res.answer_text


# =====================================================================
# 7. FastAPI Endpoints Integration Tests (TestClient)
# =====================================================================

def test_api_text_question_endpoint():
    assistant_service.set_mock_llm_completer(lambda q, hist, ctx: "నమస్తే! నేను పంటసాక్షి సహాయకుడిని.")
    client = TestClient(app)

    resp = client.post(
        "/api/assistant/text-question",
        json={"question": "నమస్కారం", "ui_language": "te"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "నమస్తే" in data["answer_text"]
    assert data["detected_language"] == "te"
    assert data["audio_token"] is not None


def test_api_voice_question_endpoint():
    synthetic_wav = create_synthetic_wav(2.0)
    assistant_service.set_mock_transcriber(lambda b, m: "వరి ధర ఎంత?")
    assistant_service.set_mock_llm_completer(lambda q, hist, ctx: "వరి సాధారణ రకానికి మద్దతు ధర ₹2,441.00.")
    tts_service.set_mock_synthesizer(lambda t, l, v: (synthetic_wav, "audio/wav", None))

    client = TestClient(app)
    resp = client.post(
        "/api/assistant/voice-question",
        data={"ui_language": "te"},
        files={"audio_file": ("test.wav", synthetic_wav, "audio/wav")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["audio_available"] is True
    assert data["audio_token"] is not None
    assert "₹2,441.00" in data["answer_text"]
    assert data["transcribed_question"] == "వరి ధర ఎంత?"

    # Verify Hindi voice question returns transcribed_question
    assistant_service.set_mock_transcriber(lambda b, m: "धान का समर्थन मूल्य क्या है?")
    assistant_service.set_mock_llm_completer(lambda q, hist, ctx: "धान सामान्य का MSP ₹2,441.00 है।")
    resp_hi = client.post(
        "/api/assistant/voice-question",
        data={"ui_language": "hi"},
        files={"audio_file": ("test.wav", synthetic_wav, "audio/wav")},
    )
    assert resp_hi.status_code == 200
    data_hi = resp_hi.json()
    assert data_hi["transcribed_question"] == "धान का समर्थन मूल्य क्या है?"

    # Verify English voice question returns transcribed_question
    assistant_service.set_mock_transcriber(lambda b, m: "What is the MSP of paddy?")
    assistant_service.set_mock_llm_completer(lambda q, hist, ctx: "The MSP for common paddy is ₹2,441.00.")
    resp_en = client.post(
        "/api/assistant/voice-question",
        data={"ui_language": "en"},
        files={"audio_file": ("test.wav", synthetic_wav, "audio/wav")},
    )
    assert resp_en.status_code == 200
    data_en = resp_en.json()
    assert data_en["transcribed_question"] == "What is the MSP of paddy?"

    # Verify empty speech returns 422
    assistant_service.set_mock_transcriber(lambda b, m: "   ")
    resp_empty = client.post(
        "/api/assistant/voice-question",
        data={"ui_language": "te"},
        files={"audio_file": ("test.wav", synthetic_wav, "audio/wav")},
    )
    assert resp_empty.status_code == 422
    assert "AUDIO_EMPTY_TRANSCRIPT" in resp_empty.json()["detail"]


def test_api_audio_retrieval_endpoint():
    synthetic_wav = create_synthetic_wav(1.5)
    token = audio_cache_store.create_token(
        text="టెస్ట్ ఆడియో",
        language="te",
        voice="Kore",
        audio_bytes=synthetic_wav,
        mime_type="audio/wav",
    )

    client = TestClient(app)
    resp = client.post(
        "/api/assistant/audio",
        json={"audio_token": token},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["audio_token"] == token
    assert data["cached"] is True
    assert data["voice_used"] == "Kore"


@pytest.mark.asyncio
async def test_session_store_and_audio_cache_memory_bounds():
    from backend.app.services.assistant_store import SessionStore, AudioCacheStore

    # 1. Test SessionStore bounds
    s_store = SessionStore(ttl_seconds=3600, max_messages=4, max_sessions=3, max_total_memory_bytes=1024)
    s1 = s_store.get_or_create_session("sess_1")
    s_store.append_turn(s1, "hello", "hi there farmer")
    s2 = s_store.get_or_create_session("sess_2")
    s_store.append_turn(s2, "question 2", "answer 2")
    s3 = s_store.get_or_create_session("sess_3")
    s_store.append_turn(s3, "question 3", "answer 3")

    assert len(s_store._sessions) == 3
    # Exceed max_sessions (should evict sess_1 as oldest LRU)
    s4 = s_store.get_or_create_session("sess_4")
    s_store.append_turn(s4, "question 4", "answer 4")
    assert len(s_store._sessions) <= 3
    assert "sess_1" not in s_store._sessions

    # 2. Test AudioCacheStore byte bounds
    a_store = AudioCacheStore(ttl_seconds=3600, max_entries=10, max_total_bytes=500)
    tok1 = a_store.create_token(text="turn 1", language="te", voice="Kore", audio_bytes=b"x" * 300)
    assert a_store.get_total_bytes() >= 300
    # create another token with 300 bytes -> total > 500, should evict tok1
    tok2 = a_store.create_token(text="turn 2", language="te", voice="Kore", audio_bytes=b"y" * 300)
    assert a_store.get_entry(tok1) is None
    assert a_store.get_entry(tok2) is not None
    assert a_store.get_total_bytes() <= 500


# =====================================================================
# 8. TTS Distinct States & Model Sanitization Tests
# =====================================================================

@pytest.mark.asyncio
async def test_tts_distinguish_states_and_cached_replay():
    """
    Distinguishes:
    1. Generated audio (valid bytes, audio_available=True, valid WAV header).
    2. Failed synthesis (error code, audio_available=False, text response 100% preserved).
    3. Recovery token availability without bytes (token exists, but has_cached_audio_bytes is False).
    4. Actual cached replay (returns cached=True with zero new synthesizer calls).
    """
    from fastapi import HTTPException

    synth_calls = 0
    synthetic_wav = create_synthetic_wav(1.5)

    def mock_flaky_synthesizer(text, lang, voice):
        nonlocal synth_calls
        synth_calls += 1
        if "విఫల" in text:
            # Simulated 404 or rate-limit failure
            return None, "audio/wav", "API_ERROR_404"
        return synthetic_wav, "audio/wav", None

    tts_service.set_mock_synthesizer(mock_flaky_synthesizer)

    # --- State 1: Generated Audio Success ---
    assistant_service.set_mock_llm_completer(lambda q, h, c: "సఫలమైన సమాధానం.")
    req_success = TextQuestionRequest(question="సఫలం", generate_audio=True, ui_language="te")
    res_success = await assistant_service.ask_text(req_success)

    assert res_success.audio_available is True
    assert res_success.audio_base64 is not None
    assert res_success.audio_error is None
    assert res_success.audio_token is not None
    assert audio_cache_store.has_cached_audio_bytes(res_success.audio_token) is True
    assert synth_calls == 1

    # --- State 4: Actual Cached Replay Success ---
    replay_res = await assistant_service.retrieve_cached_or_generate_audio(res_success.audio_token)
    assert replay_res.cached is True
    assert replay_res.audio_token == res_success.audio_token
    assert synth_calls == 1  # Exactly 0 new synthesis calls on replay!

    # --- State 2: Failed Synthesis Preserves Text ---
    assistant_service.set_mock_llm_completer(lambda q, h, c: "విఫలమైన సమాధానం.")
    req_fail = TextQuestionRequest(question="విఫలం", generate_audio=True, ui_language="te")
    res_fail = await assistant_service.ask_text(req_fail)

    assert res_fail.audio_available is False
    assert res_fail.audio_error == "API_ERROR_404"
    assert res_fail.audio_base64 is None
    # Text is 100% preserved despite speech failure
    assert "విఫలమైన సమాధానం" in res_fail.answer_text
    assert synth_calls == 2

    # --- State 3: Recovery Token Available But Holds Zero Bytes ---
    fail_token = res_fail.audio_token
    assert fail_token is not None
    assert fail_token.startswith("aud_")
    # Store has the entry for text recovery, but has NO audio bytes
    assert audio_cache_store.has_cached_audio_bytes(fail_token) is False

    # Attempting replay when synthesis is broken raises HTTP 503; does NOT claim replay success
    with pytest.raises(HTTPException) as exc_info:
        await assistant_service.retrieve_cached_or_generate_audio(fail_token)
    assert exc_info.value.status_code == 503
    assert exc_info.value.detail["error"] == "TTS_GENERATION_FAILED"


def test_tts_model_sanitization_and_constants():
    """
    Verifies that settings sanitize any legacy text-model substitutions
    and ensure GEMINI_TTS_MODEL strictly targets gemini-3.8-flash-lite-tts.
    """
    from backend.app.core.config import Settings, settings

    # 1. Effective singleton setting must be gemini-3.8-flash-lite-tts
    assert settings.GEMINI_TTS_MODEL == "gemini-3.8-flash-lite-tts"
    assert settings.GEMINI_MODEL == "gemini-3.5-flash-lite"

    # 2. Field validator protects against legacy text model in environment
    legacy_env = Settings(GEMINI_TTS_MODEL="gemini-2.5-flash-lite", GEMINI_MODEL="gemini-2.5-flash")
    assert legacy_env.GEMINI_TTS_MODEL == "gemini-3.8-flash-lite-tts"
    assert legacy_env.GEMINI_MODEL == "gemini-3.5-flash-lite"


