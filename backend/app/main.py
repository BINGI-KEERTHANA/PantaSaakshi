from typing import List
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from .core.config import settings
from .core.languages import list_all_languages, list_priority_languages, LanguageSpec
from .schemas.health import HealthResponse
from .schemas.financial import CalculationRequest, CalculationResponse
from .services.calculator import calculate_payment

app = FastAPI(
    title="PantaSaakshi API (పంటసాక్షి)",
    description=(
        "Post-sale agricultural payment verification engine powered by Google Gemini 4 "
        "and deterministic Python Decimal arithmetic. Built for Google Gemini 4 Sprints Hyderabad."
    ),
    version="0.1.0",
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
        version="0.1.0",
        environment=settings.APP_ENV,
        deterministic_engine="Python Decimal (ROUND_HALF_UP, 0.01 precision)",
        gemini_configured=settings.is_gemini_configured,
        default_language="te",
    )


@app.post(
    "/api/calculate",
    response_model=CalculationResponse,
    tags=["Financial Calculation"],
    summary="Deterministic Payment Calculation Engine",
)
def calculate_transaction(request: CalculationRequest) -> CalculationResponse:
    """
    Computes deterministic payment calculations using Python Decimal.
    Strictly enforces:
    1. Missing or uncertain fields are NEVER silently replaced with zero.
    2. Farmer confirmation status is preserved.
    """
    try:
        return calculate_payment(request)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )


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
