from decimal import Decimal
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from .financial import WeightUnit, FieldConfidence


class FieldConfidenceDetail(BaseModel):
    """
    Detailed confidence assessment for a single extracted field.
    """
    confidence: FieldConfidence = Field(FieldConfidence.MEDIUM, description="Confidence rating")
    needs_confirmation: bool = Field(False, description="Whether farmer must explicitly check this field")
    raw_text: Optional[str] = Field(None, description="Original text fragment or speech token identified")
    reason: Optional[str] = Field(None, description="Reason if uncertain or missing")


class ExtractedTransactionFields(BaseModel):
    """
    Core agricultural transaction fields extracted from receipt image or voice note.
    Strictly decoupled from mathematical calculations.
    Missing or unstated values are ALWAYS None/null, NEVER zero.
    """
    crop_name: Optional[str] = Field(None, description="Identified crop name (e.g., Paddy/వరి, Cotton/పత్తి)")
    gross_weight: Optional[Decimal] = Field(None, description="Gross weight or quantity (None if missing)")
    gross_weight_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="Unit for gross weight")
    kg_per_bag: Optional[Decimal] = Field(None, description="Bag weight in kg if gross_weight_unit is bag")
    weight_deduction: Optional[Decimal] = Field(None, description="Weight deduction/tare/dirt in kg or stated unit (None if missing)")
    weight_deduction_unit: WeightUnit = Field(WeightUnit.KG, description="Unit for weight deduction")
    agreed_rate: Optional[Decimal] = Field(None, description="Agreed rate per unit (None if missing)")
    rate_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="Unit for agreed rate")
    additional_charges: Optional[Decimal] = Field(None, description="Labor/hamali/commission deductions (None if missing)")
    received_payment: Optional[Decimal] = Field(None, description="Actual payment received/paid (None if missing)")
    transaction_date: Optional[str] = Field(None, description="Transaction date in YYYY-MM-DD if noted, else None")


class ClarificationQuestion(BaseModel):
    """
    Targeted clarification question presented to the farmer in Telugu and English.
    """
    field: str = Field(..., description="Field name needing clarification (e.g. 'weight_deduction', 'kg_per_bag')")
    question_telugu: str = Field(..., description="Farmer-friendly question in Telugu")
    question_english: str = Field(..., description="English version of the clarification question")
    options: Optional[List[str]] = Field(None, description="Suggested options if applicable")
    default_suggestion: Optional[str] = Field(None, description="Contextual default hint, if any")


class MultimodalExtractionResponse(BaseModel):
    """
    Full response payload returned by /api/receipts/extract and /api/voice/extract.
    Carries extracted values, uncertainty flags, clarification prompts, and
    an editable review payload ready for farmer confirmation.
    """
    success: bool = Field(True, description="Whether extraction succeeded")
    source_type: str = Field(..., description="'receipt_image' or 'voice_audio'")
    detected_language: str = Field("te", description="ISO 639-1 language code e.g. 'te', 'en'")
    detected_language_name: str = Field("తెలుగు (Telugu)", description="Human-readable language name")
    verbatim_transcript: Optional[str] = Field(None, description="Verbatim speech transcript (for voice)")
    raw_ocr_text: Optional[str] = Field(None, description="Raw OCR lines detected on receipt")
    extracted_fields: ExtractedTransactionFields = Field(..., description="Extracted agricultural fields")
    field_confidences: Dict[str, FieldConfidenceDetail] = Field(default_factory=dict, description="Confidence per field")
    overall_confidence: FieldConfidence = Field(FieldConfidence.MEDIUM, description="Overall extraction confidence")
    missing_fields: List[str] = Field(default_factory=list, description="List of required/important missing fields")
    uncertain_fields: List[str] = Field(default_factory=list, description="Fields with low/medium confidence")
    clarification_questions: List[ClarificationQuestion] = Field(default_factory=list, description="Questions for farmer")
    is_ready_for_farmer_confirmation: bool = Field(False, description="True if all critical fields present for confirmation")
    discrepancy_warning: Optional[str] = Field(None, description="Neutral alert if values look unusual")
    farmer_notes_telugu: Optional[str] = Field(None, description="Polite summary in Telugu for audio playback or display")
    farmer_notes_english: Optional[str] = Field(None, description="Polite summary in English")
    processing_time_seconds: float = Field(0.0, description="End-to-end processing time")
    model_used: str = Field("gemini-4-hydrogen", description="Gemini model identifier used")
    token_usage: Optional[Dict[str, int]] = Field(None, description="Token counts: prompt, candidate, total")
    editable_review_payload: Dict[str, Any] = Field(default_factory=dict, description="Prepopulated payload for review form")
