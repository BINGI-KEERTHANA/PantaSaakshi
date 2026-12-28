import os
from pathlib import Path
from typing import List, Optional
from fastapi import FastAPI, HTTPException, status, Query, UploadFile, File, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from .core.config import settings
from .core.languages import list_all_languages, list_priority_languages, LanguageSpec
from .core.media_validator import validate_image_media, validate_audio_media, rate_limiter
from .schemas.health import HealthResponse
from .schemas.financial import (
    CalculationRequest,
    CalculationResponse,
    TransactionValidationRequest,
    TransactionValidationResponse,
)
from .schemas.msp import (
    MSPCatalogueResponse,
    MSPComparisonRequest,
    MSPComparisonResponse,
)
from .schemas.extraction import MultimodalExtractionResponse
from .schemas.assistant import (
    TextQuestionRequest,
    AssistantResponse,
    AudioRetrievalRequest,
    AudioRetrievalResponse,
)
from .services.calculator import calculate_payment, validate_transaction_payload
from .services.msp_service import msp_service
from .services.extraction_service import extraction_service
from .services.assistant_service import assistant_service

app = FastAPI(
    title="PantaSaakshi API (పంటసాక్షి)",
    description=(
        "Post-sale agricultural payment verification engine powered by Google Gemini 4 "
        "and deterministic Python Decimal arithmetic. Built for Google Gemini 4 Sprints Hyderabad."
    ),
    version="0.2.0",
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- System & Health ---

@app.get(
    "/health",
    response_model=HealthResponse,
    tags=["System"],
    summary="System Health & Configuration Status",
)
@app.get(
    "/api/health",
    response_model=HealthResponse,
    tags=["System"],
    summary="System Health & Configuration Status (API alias)",
)
def get_health() -> HealthResponse:
    """
    Returns application health, environment mode, and verifies that
    Gemini configuration is securely set in the backend without revealing secrets.
    """
    return HealthResponse(
        status="ok",
        app=settings.APP_NAME,
        version="0.2.0",
        environment=settings.APP_ENV,
        deterministic_engine="Python Decimal (ROUND_HALF_UP, 0.01 precision)",
        gemini_configured=settings.is_gemini_configured,
        default_language="te",
    )


# --- Transaction Validation & Verification ---

@app.post(
    "/api/transactions/validate",
    response_model=TransactionValidationResponse,
    tags=["Financial Engine"],
    summary="Pre-Confirmation Transaction Validation",
)
def validate_transaction(request: TransactionValidationRequest) -> TransactionValidationResponse:
    """
    Pre-confirmation validation endpoint. Inspects inputs, flags missing tare or charges,
    checks numeric sanity and unit requirements (e.g. kg_per_bag for bag unit) without
    performing final payment verification.
    """
    return validate_transaction_payload(request)


@app.post(
    "/api/transactions/verify",
    response_model=CalculationResponse,
    tags=["Financial Engine"],
    summary="Confirmed Deterministic Payment Verification",
)
@app.post(
    "/api/calculate",
    response_model=CalculationResponse,
    tags=["Financial Engine"],
    summary="Deterministic Payment Calculation Engine (Backwards Compatible Alias)",
)
def calculate_transaction(request: CalculationRequest) -> CalculationResponse:
    """
    Computes deterministic payment calculations using Python Decimal.
    Strictly enforces:
    1. Mandatory explicit farmer confirmation (confirmed_by_farmer=True).
    2. Missing or uncertain fields are NEVER silently replaced with zero.
    3. Negative numbers and invalid rates are strictly rejected.
    4. Preserves the ₹23,320 expected payment and ₹820 shortfall regression baseline.
    """
    try:
        return calculate_payment(request)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )


# --- Official MSP Benchmark Catalogue & Comparison ---

@app.get(
    "/api/msp/crops",
    response_model=MSPCatalogueResponse,
    tags=["Official MSP Benchmark"],
    summary="Government of India Official MSP Benchmark Catalogue",
)
def get_msp_catalogue(season: Optional[str] = Query(None, description="Filter by season (e.g. 'KMS 2026-27', 'RMS 2026-27')")) -> MSPCatalogueResponse:
    """
    Returns the versioned catalogue of Government of India Minimum Support Prices (MSP) benchmarks
    sourced from official Press Information Bureau (PIB) releases.
    Includes crop varieties, marketing seasons, publication dates, and source URLs.
    """
    return msp_service.get_catalogue(season_filter=season)


@app.post(
    "/api/msp/compare",
    response_model=MSPComparisonResponse,
    tags=["Official MSP Benchmark"],
    summary="Compare Agreed Rate with Official MSP Benchmark",
)
def compare_msp(request: MSPComparisonRequest) -> MSPComparisonResponse:
    """
    Compares the agreed transaction rate against the Official Government of India MSP benchmark.
    Strictly decoupled from private trader contractual settlements.
    Never invents missing MSP values for non-mandated crops.
    """
    return msp_service.compare_with_msp(request)


# --- Localization ---

@app.get(
    "/api/languages",
    response_model=List[LanguageSpec],
    tags=["Localization"],
    summary="Centralized Indian Languages Registry",
)
def get_languages(priority_only: bool = False) -> List[LanguageSpec]:
    """
    Returns the centralized language registry containing all 22 Eighth Schedule
    languages + English (23 total), with verified capabilities and graceful fallbacks.
    """
    if priority_only:
        return list_priority_languages()
    return list_all_languages()


# --- Multimodal Extraction (Gemini 4 Hydrogen) ---

@app.post(
    "/api/receipts/extract",
    response_model=MultimodalExtractionResponse,
    tags=["Multimodal Extraction"],
    summary="Handwritten Receipt Extraction (Gemini 4 Hydrogen)",
)
async def extract_receipt(
    request: Request,
    file: UploadFile = File(..., description="Handwritten receipt image (JPEG, PNG, WebP)")
) -> MultimodalExtractionResponse:
    """
    Extracts structured agricultural sale details from a handwritten mandi receipt image.
    Uses Gemini 4 Hydrogen with strict structured JSON output.
    Guardrails:
    - Ephemeral in-memory handling; zero disk storage.
    - Magic bytes validation and executable rejection.
    - Zero-guessing: missing fields are null, never assumed zero.
    - Returns editable review payload ready for farmer confirmation.
    - AI never performs final financial calculation.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    await rate_limiter.check_rate_limit(client_ip)

    content = await file.read()
    mime_type = validate_image_media(content, file.content_type or "")
    return await extraction_service.extract_from_receipt(content, mime_type)


@app.post(
    "/api/voice/extract",
    response_model=MultimodalExtractionResponse,
    tags=["Multimodal Extraction"],
    summary="Farmer Voice Note Audio Extraction (Gemini 4 Hydrogen)",
)
async def extract_voice(
    request: Request,
    file: UploadFile = File(..., description="Farmer voice note audio (WAV, MP3, OGG, WebM, M4A)")
) -> MultimodalExtractionResponse:
    """
    Transcribes and extracts structured agricultural sale details from a spoken farmer audio recording.
    Uses Gemini 4 Hydrogen with strict structured JSON output.
    Guardrails:
    - Accurate Telugu number preservation (10 vs 100 vs 1000).
    - Mixed units (quintals gross, kg tare) are accepted without false uncertainty.
    - Ephemeral in-memory handling; zero disk storage.
    - Magic bytes validation and executable rejection.
    - Returns verbatim transcript and editable review payload.
    - AI never performs final financial calculation.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    await rate_limiter.check_rate_limit(client_ip)

    content = await file.read()
    mime_type = validate_audio_media(content, file.content_type or "")
    return await extraction_service.extract_from_audio(content, mime_type)


# =====================================================================
# Phase 4: Conversational Farmer Assistant & Natural Voice Generation
# =====================================================================

@app.post(
    "/api/assistant/text-question",
    response_model=AssistantResponse,
    tags=["Conversational Assistant"],
    summary="Farmer Typed Question Assistant (Gemini 4 Hydrogen)",
)
async def assistant_text_question(
    request: Request,
    payload: TextQuestionRequest,
) -> AssistantResponse:
    """
    Handles typed questions from farmers in any Indian language or transliterated script.
    - Automatic question-language detection independently of UI toggle.
    - Grounded in official MSP dataset v2026.12.1 and Python Decimal math.
    - Bounded conversational session continuity.
    - On-demand audio token generation or immediate audio synthesis.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    await rate_limiter.check_rate_limit(client_ip)

    return await assistant_service.ask_text(payload)


@app.post(
    "/api/assistant/voice-question",
    response_model=AssistantResponse,
    tags=["Conversational Assistant"],
    summary="Farmer Spoken Voice Note Assistant (Gemini 4 Hydrogen & Kore TTS)",
)
async def assistant_voice_question(
    request: Request,
    audio_file: UploadFile = File(..., description="Farmer voice recording (WAV, MP3, OGG, WebM, M4A)"),
    session_id: Optional[str] = Form(None, description="Optional conversational session ID"),
    ui_language: str = Form("te", description="Current UI language toggle"),
) -> AssistantResponse:
    """
    Handles spoken voice questions from farmers:
    - In-memory stream validation and duration checks.
    - Transcribes voice via Gemini 4 Hydrogen.
    - Returns answer text and automatically synthesizes calm spoken audio with Kore voice.
    - Caches audio temporarily for zero-latency replay.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    await rate_limiter.check_rate_limit(client_ip)

    content = await audio_file.read()
    return await assistant_service.ask_voice(
        audio_bytes=content,
        declared_content_type=audio_file.content_type or "",
        session_id=session_id,
        ui_language=ui_language,
    )


@app.post(
    "/api/assistant/audio",
    response_model=AudioRetrievalResponse,
    tags=["Conversational Assistant"],
    summary="Audio-Only Recovery by Opaque Token",
)
async def assistant_retrieve_audio(
    request: Request,
    payload: AudioRetrievalRequest,
) -> AudioRetrievalResponse:
    """
    Audio-only recovery endpoint using bounded, expiring opaque tokens:
    - Retrieves cached audio bytes without re-running conversation or wasting tokens.
    - Synthesizes audio on demand for the turn text if not generated earlier.
    - Rejects invalid, arbitrary, or expired tokens with HTTP 404.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    await rate_limiter.check_rate_limit(client_ip)

    return await assistant_service.retrieve_cached_or_generate_audio(payload.audio_token)


# =====================================================================
# Production Static Serving & SPA Fallback for Single-Container Service
# =====================================================================

FRONTEND_DIST = Path(os.environ.get("FRONTEND_DIST", "frontend/dist"))
if not (FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists()):
    FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if not (FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists()):
    FRONTEND_DIST = Path("/app/frontend/dist")

if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="static_assets")

    @app.get("/", include_in_schema=False)
    async def serve_root():
        return FileResponse(FRONTEND_DIST / "index.html")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        # Strictly preserve API and system routes
        if full_path.startswith("api/") or full_path in ("health", "docs", "redoc", "openapi.json"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Endpoint not found")

        target = FRONTEND_DIST / full_path
        if target.is_file():
            return FileResponse(target)

        return FileResponse(FRONTEND_DIST / "index.html")
