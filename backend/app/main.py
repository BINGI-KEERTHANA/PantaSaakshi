from typing import List, Optional
from fastapi import FastAPI, HTTPException, status, Query
from fastapi.middleware.cors import CORSMiddleware
from .core.config import settings
from .core.languages import list_all_languages, list_priority_languages, LanguageSpec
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
from .services.calculator import calculate_payment, validate_transaction_payload
from .services.msp_service import msp_service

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
