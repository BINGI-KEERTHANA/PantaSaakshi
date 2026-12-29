from decimal import Decimal
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: str = Field(..., description="'user', 'assistant', or 'system'")
    content: str = Field(..., description="Message text")
    timestamp: Optional[str] = Field(None, description="ISO timestamp")


class TextQuestionRequest(BaseModel):
    question: str = Field(..., min_length=1, description="Farmer typed question")
    session_id: Optional[str] = Field(None, description="Temporary session identifier for continuity")
    ui_language: str = Field("te", description="Current UI language toggle (used as ambiguous fallback)")
    generate_audio: bool = Field(False, description="Whether to generate audio immediately")


class AudioRetrievalRequest(BaseModel):
    audio_token: str = Field(..., description="Expiring opaque token associated with assistant response")


class AssistantResponse(BaseModel):
    answer_text: str = Field(..., description="Conversational reply in detected language")
    transcribed_question: Optional[str] = Field(None, description="Verbatim transcription of the farmer's voice question")
    detected_language: str = Field(..., description="ISO language code of question")
    language_name: str = Field(..., description="Human-readable language name")
    session_id: str = Field(..., description="Active session ID for follow-ups")
    is_financial_calculation: bool = Field(False, description="True if response involved financial arithmetic")
    is_msp_query: bool = Field(False, description="True if response cited official MSP benchmarks")
    calculation_summary: Optional[Dict[str, Any]] = Field(None, description="Deterministic Python Decimal breakdown if applicable")
    msp_benchmark: Optional[Dict[str, Any]] = Field(None, description="Grounded official MSP details if applicable")
    clarification_needed: bool = Field(False, description="True if missing financial fields were flagged")
    requires_farmer_confirmation: bool = Field(False, description="True if confirmation required before final verification")
    audio_available: bool = Field(False, description="True if natural speech audio was generated")
    audio_token: Optional[str] = Field(None, description="Opaque expiring token to retrieve or replay audio")
    audio_base64: Optional[str] = Field(None, description="Base64 encoded audio payload if generated")
    audio_mime_type: Optional[str] = Field(None, description="MIME type of generated audio (e.g. audio/wav or audio/mp3)")
    tts_voice_used: Optional[str] = Field(None, description="Voice identifier used (e.g. Kore)")
    audio_error: Optional[str] = Field(None, description="Error code if audio generation failed (e.g. RATE_LIMITED)")


class AudioRetrievalResponse(BaseModel):
    audio_token: str = Field(..., description="Echo of requested token")
    audio_base64: str = Field(..., description="Base64 encoded audio payload")
    audio_mime_type: str = Field("audio/wav", description="Audio MIME format")
    voice_used: str = Field("Kore", description="Voice identifier")
    cached: bool = Field(True, description="Whether returned from memory cache without regeneration")
