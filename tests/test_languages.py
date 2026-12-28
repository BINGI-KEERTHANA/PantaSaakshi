from decimal import Decimal
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.core.languages import (
    LANGUAGE_REGISTRY,
    DEFAULT_LANGUAGE_CODE,
    LanguageTier,
    list_priority_languages,
    list_all_languages,
    get_language_spec,
)
from backend.app.services.language_detector import detect_question_language
from backend.app.schemas.financial import CalculationRequest, WeightUnit
from backend.app.services.calculator import calculate_payment

client = TestClient(app)


def test_language_registry_completeness():
    """Verify registry contains all 22 Eighth Schedule languages + English = 23 languages."""
    all_langs = list_all_languages()
    assert len(all_langs) == 23
    assert DEFAULT_LANGUAGE_CODE == "te"

    # Verify Telugu is default and Tier 1
    te = get_language_spec("te")
    assert te.code == "te"
    assert te.english_name == "Telugu"
    assert te.native_name == "తెలుగు"
    assert te.tier == LanguageTier.TIER_1_INITIAL
    assert te.ui_supported is True
    assert te.voice_input_supported is True
    assert te.tts_supported is True


def test_initial_release_priority_languages():
    """Verify the 12 prioritized languages for initial release."""
    priority_langs = list_priority_languages()
    assert len(priority_langs) == 12

    expected_priority_codes = {
        "te", "hi", "ta", "kn", "ml", "mr", "bn", "gu", "pa", "or", "as", "en"
    }
    actual_codes = {lang.code for lang in priority_langs}
    assert actual_codes == expected_priority_codes


def test_tier_2_planned_fallbacks():
    """Verify unreleased/planned languages have documented fallbacks and no false support claims."""
    bodo = get_language_spec("brx")
    assert bodo.tier == LanguageTier.TIER_2_PLANNED
    assert bodo.ui_supported is False
    assert bodo.fallback_code == "as"
    assert "Planned" in bodo.notes

    santali = get_language_spec("sat")
    assert santali.tier == LanguageTier.TIER_2_PLANNED
    assert santali.ui_supported is False
    assert santali.fallback_code in ("hi", "bn")


def test_script_based_language_detection():
    """Verify automatic language detection from native Indic scripts."""
    # Telugu
    res_te = detect_question_language("నాకు పత్తి అమ్మకంలో ఎంత బకాయి ఉన్నది?")
    assert res_te.detected_code == "te"
    assert res_te.confidence == "high"

    # Tamil
    res_ta = detect_question_language("எனக்கு நெல் விற்பனையில் எவ்வளவு பணம் வர வேண்டும்?")
    assert res_ta.detected_code == "ta"

    # Kannada
    res_kn = detect_question_language("ನನಗೆ ಹತ್ತಿ ಮಾರಾಟದಲ್ಲಿ ಎಷ್ಟು ಹಣ ಬರಬೇಕು?")
    assert res_kn.detected_code == "kn"

    # Malayalam
    res_ml = detect_question_language("എനിക്ക് നെല്ല് വിറ്റതിൽ എത്ര രൂപ കിട്ടാനുണ്ട്?")
    assert res_ml.detected_code == "ml"

    # Gujarati
    res_gu = detect_question_language("મને કપાસના વેચાણમાં કેટલા રૂપિયા મળશે?")
    assert res_gu.detected_code == "gu"

    # Punjabi (Gurmukhi)
    res_pa = detect_question_language("ਮੈਨੂੰ ਕਣਕ ਦੇ ਕਿੰਨੇ ਪੈਸੇ ਮਿਲਣੇ ਹਨ?")
    assert res_pa.detected_code == "pa"

    # Bengali
    res_bn = detect_question_language("আমাকে ধানের জন্য কত টাকা দেওয়া হবে?")
    assert res_bn.detected_code == "bn"

    # Hindi
    res_hi = detect_question_language("मुझे कपास बिक्री का कितना बकाया मिलना है?")
    assert res_hi.detected_code == "hi"

    # Marathi
    res_mr = detect_question_language("माझे कापसाचे किती पैसे येणे बाकी आहे?")
    assert res_mr.detected_code == "mr"


def test_transliterated_code_mixed_detection():
    """Verify transliterated / Romanized code-mixed farmer input."""
    # Telugish
    res_te = detect_question_language("naku 10 quintals cotton ki entha ravali? hamali 200 cut chesaru")
    assert res_te.detected_code == "te"
    assert res_te.is_transliterated is True

    # Hinglish
    res_hi = detect_question_language("mujhe mandi se kitna paisa milega? hamali kata hai")
    assert res_hi.detected_code == "hi"
    assert res_hi.is_transliterated is True

    # Tanglish
    res_ta = detect_question_language("enakku nellu vilai evvalavu varum?")
    assert res_ta.detected_code == "ta"
    assert res_ta.is_transliterated is True

    # English
    res_en = detect_question_language("What is my total expected payment and shortfall?")
    assert res_en.detected_code == "en"

    # Empty / ambiguous without UI language -> default to Telugu
    res_def = detect_question_language("")
    assert res_def.detected_code == "te"
    assert res_def.confidence == "fallback"

    # Ambiguous with selected UI language -> fallback to UI language
    res_ui_hi = detect_question_language("xyz123 ??", ui_language="hi")
    assert res_ui_hi.detected_code == "hi"
    assert res_ui_hi.confidence == "fallback"

    res_ui_ta = detect_question_language("xyz123 ??", ui_language="ta")
    assert res_ui_ta.detected_code == "ta"

    # Ambiguous with invalid UI language -> default to Telugu
    res_ui_invalid = detect_question_language("xyz123 ??", ui_language="nonexistent")
    assert res_ui_invalid.detected_code == "te"


def test_shared_deterministic_calculation_across_languages():
    """
    CRITICAL ARCHITECTURAL PRINCIPLE:
    Use a shared calculation engine across every language.
    Never let AI perform the final financial arithmetic.
    Verify that calculations remain 100% deterministic regardless of crop language naming.
    """
    crops = [
        "వరి (Telugu)",
        "धान (Hindi)",
        "நெல் (Tamil)",
        "ಭತ್ತ (Kannada)",
        "Paddy (English)",
    ]

    for crop in crops:
        req = CalculationRequest(
            crop_name=crop,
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
        assert res.expected_payment_inr == Decimal("23320.00")
        assert res.payment_difference_inr == Decimal("820.00")
        assert res.is_shortfall is True


def test_api_languages_endpoint():
    """Verify GET /api/languages endpoint with and without priority_only flag."""
    # All languages
    resp_all = client.get("/api/languages")
    assert resp_all.status_code == 200
    data_all = resp_all.json()
    assert len(data_all) == 23

    # Priority only
    resp_prio = client.get("/api/languages?priority_only=true")
    assert resp_prio.status_code == 200
    data_prio = resp_prio.json()
    assert len(data_prio) == 12
    assert all(lang["tier"] == "tier_1_initial" for lang in data_prio)

