from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """
    Response model for the system health check endpoint.
    Confidential values (like API keys) are strictly masked or omitted.
    """
    status: str = Field(..., description="Application health status, e.g. 'ok'")
    app: str = Field(..., description="Application name")
    version: str = Field(..., description="Semantic version string")
    environment: str = Field(..., description="Current running environment")
    deterministic_engine: str = Field(
        default="Python Decimal (ROUND_HALF_UP)",
        description="Calculation engine specification",
    )
    gemini_configured: bool = Field(
        ...,
        description="Flag indicating if Gemini API credentials are set in backend (key is never revealed)",
    )
    default_language: str = Field(
        default="te",
        description="Primary localization code (Telugu)",
    )
