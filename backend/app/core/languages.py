from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class LanguageTier(str, Enum):
    TIER_1_INITIAL = "tier_1_initial"  # Prioritized for initial release (12 languages)
    TIER_2_PLANNED = "tier_2_planned"  # Remaining 8th Schedule languages


class CapabilityStatus(str, Enum):
    """
    Distinguishes registered languages from implemented and tested capabilities:
    - TESTED: Verified against benchmark cases, unit tests, and calculation suite.
    - IMPLEMENTED: Lexicons, detection patterns, and registry wired in initial release.
    - REGISTERED_ONLY: 8th Schedule language registered with graceful fallback; untested.
    """
    TESTED = "tested"
    IMPLEMENTED = "implemented"
    REGISTERED_ONLY = "registered_only"


class SupportLevel(str, Enum):
    FULL = "full"                      # Verified native UI, voice and TTS
    PARTIAL = "partial"                # Supported with fallback mechanisms
    PLANNED = "planned"                # Scheduled, fallback to Tier 1


class LanguageSpec(BaseModel):
    code: str = Field(..., description="ISO 639-1 or 639-2 code")
    bcp47: str = Field(..., description="BCP-47 locale tag for speech/TTS")
    english_name: str = Field(..., description="English name of language")
    native_name: str = Field(..., description="Language name in its native script")
    script: str = Field(..., description="Primary writing script")
    tier: LanguageTier = Field(..., description="Release prioritization tier")
    capability_status: CapabilityStatus = Field(
        CapabilityStatus.REGISTERED_ONLY,
        description="Distinguishes registered, implemented, and tested capabilities"
    )
    ui_supported: bool = Field(..., description="Whether complete UI localization is present")
    voice_input_supported: bool = Field(..., description="Multimodal audio transcription capability")
    tts_supported: bool = Field(..., description="TTS neural voice synthesis availability")
    tts_voice_candidate: Optional[str] = Field(None, description="Prebuilt voice identifier if available")
    fallback_code: str = Field("te", description="Graceful fallback language code")
    notes: Optional[str] = Field(None, description="Operational capability notes & caveats")


# Comprehensive Centralized Language Registry:
# 22 Eighth Schedule Indian Languages + English (23 languages total)
# Tier 1 (12 Prioritized Languages for Initial Release):
# Telugu (Default), Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, Assamese, English.
LANGUAGE_REGISTRY: Dict[str, LanguageSpec] = {
    # 1. Telugu (Primary Default)
    "te": LanguageSpec(
        code="te",
        bcp47="te-IN",
        english_name="Telugu",
        native_name="తెలుగు",
        script="Telugu",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.TESTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="en",
        notes="Primary hackathon regional target; verified multimodal extraction and Kore voice TTS.",
    ),
    # 2. English
    "en": LanguageSpec(
        code="en",
        bcp47="en-IN",
        english_name="English",
        native_name="English",
        script="Latin",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.TESTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="te",
        notes="Fully supported universal fallback for national and mandi trading.",
    ),
    # 3. Hindi
    "hi": LanguageSpec(
        code="hi",
        bcp47="hi-IN",
        english_name="Hindi",
        native_name="हिन्दी",
        script="Devanagari",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.TESTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="en",
        notes="National mandi connectivity and high North/Central India farmer coverage.",
    ),
    # 4. Tamil
    "ta": LanguageSpec(
        code="ta",
        bcp47="ta-IN",
        english_name="Tamil",
        native_name="தமிழ்",
        script="Tamil",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="en",
        notes="Verified South India APMC trading and rice/cotton belt.",
    ),
    # 5. Kannada
    "kn": LanguageSpec(
        code="kn",
        bcp47="kn-IN",
        english_name="Kannada",
        native_name="ಕನ್ನಡ",
        script="Kannada",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="te",
        notes="Border mandi interoperability with Telangana/Karnataka districts (Raichur, Bellary).",
    ),
    # 6. Malayalam
    "ml": LanguageSpec(
        code="ml",
        bcp47="ml-IN",
        english_name="Malayalam",
        native_name="മലയാളം",
        script="Malayalam",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="en",
        notes="Spices, rubber, and paddy procurement.",
    ),
    # 7. Marathi
    "mr": LanguageSpec(
        code="mr",
        bcp47="mr-IN",
        english_name="Marathi",
        native_name="मराठी",
        script="Devanagari",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="hi",
        notes="Cotton, soybean, and onion mandis (Vidarbha border with Adilabad, Telangana).",
    ),
    # 8. Bengali
    "bn": LanguageSpec(
        code="bn",
        bcp47="bn-IN",
        english_name="Bengali",
        native_name="বাংলা",
        script="Bengali",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="hi",
        notes="Paddy and jute procurement across Eastern India.",
    ),
    # 9. Gujarati
    "gu": LanguageSpec(
        code="gu",
        bcp47="gu-IN",
        english_name="Gujarati",
        native_name="ગુજરાતી",
        script="Gujarati",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="hi",
        notes="Groundnut and cotton APMCs across Saurashtra and Gujarat.",
    ),
    # 10. Punjabi
    "pa": LanguageSpec(
        code="pa",
        bcp47="pa-IN",
        english_name="Punjabi",
        native_name="ਪੰਜਾਬੀ",
        script="Gurmukhi",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="hi",
        notes="Wheat and paddy mandi procurement in Punjab and Haryana.",
    ),
    # 11. Odia
    "or": LanguageSpec(
        code="or",
        bcp47="or-IN",
        english_name="Odia",
        native_name="ଓଡ଼ିଆ",
        script="Odia",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="en",
        notes="Paddy and pulse trading across Odisha and border AP mandis.",
    ),
    # 12. Assamese
    "as": LanguageSpec(
        code="as",
        bcp47="as-IN",
        english_name="Assamese",
        native_name="অসমীয়া",
        script="Bengali",
        tier=LanguageTier.TIER_1_INITIAL,
        capability_status=CapabilityStatus.IMPLEMENTED,
        ui_supported=True,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="bn",
        notes="Tea and paddy farming across Brahmaputra valley.",
    ),

    # Tier 2 Planned Languages (Remaining 11 of the 22 Eighth Schedule languages)
    # Fully registered with planned status, transparent capability limits, and graceful fallbacks.
    "brx": LanguageSpec(
        code="brx",
        bcp47="brx-IN",
        english_name="Bodo",
        native_name="बर'",
        script="Devanagari",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="as",
        notes="Planned Tier 2. Spoken queries transcribed via Gemini multimodal; UI falls back to Assamese.",
    ),
    "doi": LanguageSpec(
        code="doi",
        bcp47="doi-IN",
        english_name="Dogri",
        native_name="डोगरी",
        script="Devanagari",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="hi",
        notes="Planned Tier 2. Multimodal understanding available; UI falls back to Hindi.",
    ),
    "ks": LanguageSpec(
        code="ks",
        bcp47="ks-IN",
        english_name="Kashmiri",
        native_name="کٲشُر",
        script="Perso-Arabic",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="ur",
        notes="Planned Tier 2. Apple and saffron trade; UI falls back to Urdu or Hindi.",
    ),
    "kok": LanguageSpec(
        code="kok",
        bcp47="kok-IN",
        english_name="Konkani",
        native_name="कोंकणी",
        script="Devanagari",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="mr",
        notes="Planned Tier 2. Coastal farming and spice trade; UI falls back to Marathi.",
    ),
    "mai": LanguageSpec(
        code="mai",
        bcp47="mai-IN",
        english_name="Maithili",
        native_name="मैथिली",
        script="Devanagari",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="hi",
        notes="Planned Tier 2. Makhana and paddy farming; UI falls back to Hindi.",
    ),
    "mni": LanguageSpec(
        code="mni",
        bcp47="mni-IN",
        english_name="Manipuri (Meitei)",
        native_name="মৈতৈলোন্",
        script="Bengali",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="en",
        notes="Planned Tier 2. Northeast organic farming; UI falls back to English.",
    ),
    "ne": LanguageSpec(
        code="ne",
        bcp47="ne-IN",
        english_name="Nepali",
        native_name="नेपाली",
        script="Devanagari",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="hi",
        notes="Cardamom and ginger trade; UI falls back to Hindi.",
    ),
    "sa": LanguageSpec(
        code="sa",
        bcp47="sa-IN",
        english_name="Sanskrit",
        native_name="संस्कृतम्",
        script="Devanagari",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=False,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="hi",
        notes="Classical language; historical/scholarly reference only.",
    ),
    "sat": LanguageSpec(
        code="sat",
        bcp47="sat-IN",
        english_name="Santali",
        native_name="ᱥᱟᱱᱛᱟᱲᱤ",
        script="Ol Chiki",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="hi",
        notes="Planned Tier 2. Tribal belt agricultural trading; UI falls back to Hindi or Bengali.",
    ),
    "sd": LanguageSpec(
        code="sd",
        bcp47="sd-IN",
        english_name="Sindhi",
        native_name="سنڌي",
        script="Perso-Arabic",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=False,
        tts_voice_candidate=None,
        fallback_code="hi",
        notes="Planned Tier 2. UI falls back to Hindi.",
    ),
    "ur": LanguageSpec(
        code="ur",
        bcp47="ur-IN",
        english_name="Urdu",
        native_name="اردو",
        script="Perso-Arabic",
        tier=LanguageTier.TIER_2_PLANNED,
        ui_supported=False,
        voice_input_supported=True,
        tts_supported=True,
        tts_voice_candidate="Kore",
        fallback_code="hi",
        notes="Planned Tier 2. Spoken Urdu and Devanagari Hindi cross-intelligible.",
    ),
}

DEFAULT_LANGUAGE_CODE = "te"


def get_language_spec(code: str) -> LanguageSpec:
    """Retrieve language specification with graceful fallback to Telugu if not found."""
    clean_code = code.lower().strip()
    return LANGUAGE_REGISTRY.get(clean_code, LANGUAGE_REGISTRY[DEFAULT_LANGUAGE_CODE])


def list_priority_languages() -> List[LanguageSpec]:
    """Returns the 12 prioritized languages for initial release."""
    return [lang for lang in LANGUAGE_REGISTRY.values() if lang.tier == LanguageTier.TIER_1_INITIAL]


def list_all_languages() -> List[LanguageSpec]:
    """Returns all 22 Eighth Schedule languages + English (23 total)."""
    return list(LANGUAGE_REGISTRY.values())
