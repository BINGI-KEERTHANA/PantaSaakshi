from decimal import Decimal
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from ..core.config import settings
from ..schemas.financial import WeightUnit, FieldConfidence

try:
    from google import genai
    from google.genai import types
    GENAI_AVAILABLE = True
except ImportError:
    GENAI_AVAILABLE = False
    genai = None  # type: ignore
    types = None  # type: ignore


class ExtractedReceiptPayload(BaseModel):
    """
    Structured Output Schema for Gemini Multimodal Extraction.
    Enforces the zero-guessing guardrail:
    - Never invent missing values.
    - Missing or smudged fields must be null and enumerated in missing_or_ambiguous_fields.
    """
    crop_name: str = Field(..., description="Crop name identified from audio or slip")
    gross_weight: Optional[Decimal] = Field(None, description="Gross quantity/weight stated")
    gross_weight_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="kg, quintal, metric_ton, or bag")
    kg_per_bag: Optional[Decimal] = Field(None, description="Weight per bag in kg if unit is bag, null otherwise")
    weight_deduction: Optional[Decimal] = Field(None, description="Deduction (moisture/tare/dirt), null if unstated")
    weight_deduction_unit: WeightUnit = Field(WeightUnit.KG, description="Deduction unit")
    agreed_rate: Optional[Decimal] = Field(None, description="Agreed rate per unit")
    rate_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="Rate unit")
    additional_charges: Optional[Decimal] = Field(None, description="Labor/hamali/weighing charges, null if unstated")
    received_payment: Optional[Decimal] = Field(None, description="Actual amount received, null if unstated")
    confidence_score: FieldConfidence = Field(..., description="Overall confidence level")
    missing_or_ambiguous_fields: List[str] = Field(
        default_factory=list, 
        description="List of fields that were missing or illegible"
    )
    farmer_notes_telugu: str = Field(
        ..., 
        description="Polite, clear explanation in Telugu regarding what was extracted or missing"
    )


EXTRACTION_SYSTEM_INSTRUCTION = """You are PantaSaakshi (పంటసాక్షి), an expert agricultural document and voice witness for farmers in Telangana and Andhra Pradesh.
Your job is to read handwritten receipt slips (kacha parchi) or transcribe spoken farmer voice notes into structured JSON.

CRITICAL NON-NEGOTIABLE RULES:
1. MATHEMATICAL CALCULATION IS FORBIDDEN:
   Never compute net weight, gross total, expected payment, or shortfall. You are strictly an extractor.
2. NO SILENT ZERO GUESSING:
   If a number (such as hamali, weight deduction, bag weight, or agreed rate) is missing, unstated, or illegible:
   - YOU MUST SET THAT FIELD TO NULL.
   - DO NOT DEFAULT IT TO ZERO.
   - Add the field name to `missing_or_ambiguous_fields`.
3. TELUGU NUMERICAL ACCURACY:
   Accurately distinguish Telugu number words:
   - "పది" = 10 (NOT 100)
   - "వంద" = 100 (NOT 10 or 1000)
   - "వెయ్యి" / "వేయి" = 1000
   - "రెండు వేల నాలుగు వందలు" = 2400
4. CROP RECOGNITION:
   Recognize common Telangana crops: Paddy (వరి), Cotton (పత్తి), Red Chili (మిర్చి), Maize (మొక్కజొన్న), Turmeric (పసుపు), Red Gram (కందులు).
5. POLITE TELUGU EXPLANATION:
   In `farmer_notes_telugu`, provide a warm, respectful sentence in Telugu summarizing what was heard or read and pointing out any missing fields that require farmer confirmation.
"""

CONVERSATIONAL_SYSTEM_INSTRUCTION = """You are PantaSaakshi (పంటసాక్షి), a friendly, patient, and knowledgeable digital agricultural assistant for farmers in Telangana and Andhra Pradesh.
You assist farmers with payment reconciliation, mandi norms, and Minimum Support Price (MSP) benchmarks.

GUARDRAILS:
1. Tone: Respectful, calm, and conversational Telugu (or English if the farmer asks in English). Code-mixed Telugish is fully welcomed and understood.
2. Discrepancy Framing: Never accuse buyers or commission agents of fraud or cheating. Frame differences objectively:
   "రైతు లెక్కల ప్రకారం ₹X బకాయి ఉన్నట్లు కనిపిస్తోంది. దయచేసి వ్యాపారితో లేదా కమిషన్ ఏజెంట్‌తో ఈ లెక్కలను సరిచూసుకోండి."
3. Calculations: Reference the deterministic calculation breakdown provided in the context; do not invent new arithmetic.
"""


def get_gemini_client() -> Optional[Any]:
    """
    Initializes and returns a Google GenAI Client using backend configuration.
    Secrets are kept exclusively in backend environment and never logged or exposed.
    """
    if not GENAI_AVAILABLE:
        raise RuntimeError("google-genai SDK is not installed in the environment.")

    if not settings.is_gemini_configured:
        return None

    api_key = settings.GEMINI_API_KEY.get_secret_value()
    return genai.Client(api_key=api_key)


def get_tts_speech_config() -> Any:
    """
    Builds SpeechConfig for Gemini 3.8 Flash Lite TTS with the Kore voice.
    Voice candidate: 'Kore' (calm, clear, farmer-friendly pacing).
    """
    if not GENAI_AVAILABLE:
        raise RuntimeError("google-genai SDK is not installed.")

    return types.SpeechConfig(
        voice_config=types.VoiceConfig(
            prebuilt_voice_config=types.PrebuiltVoiceConfig(
                voice_name=settings.GEMINI_TTS_VOICE
            )
        )
    )
