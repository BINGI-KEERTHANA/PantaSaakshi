from typing import List, Optional
from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """
    Application Settings for PantaSaakshi.
    Reads environment variables and .env file securely.
    All secrets (e.g. GEMINI_API_KEY) are backend-only and never exposed to the client.
    """
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "PantaSaakshi"
    APP_ENV: str = "development"
    DEBUG: bool = True
    PORT: int = 8080
    HOST: str = "0.0.0.0"

    # CORS settings
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080"

    # Multilingual & Default Language
    DEFAULT_LANGUAGE: str = "te"

    # Gemini Multimodal API Model Candidates (Pending Exact Discovery)
    # 1. Primary candidate for multimodal extraction & structured JSON
    GEMINI_MODEL_HYDROGEN: str = "gemini-3.5-flash-lite"
    # 2. Lightweight high-efficiency candidate
    GEMINI_MODEL_HELIUM: str = "gemini-helium"
    # 3. High-capacity reasoning candidate for degraded receipts
    GEMINI_MODEL_NEON: str = "gemini-4-neon"

    # Active selected model (defaults to Hydrogen)
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    # TTS Candidate (Kore voice)
    GEMINI_TTS_MODEL: str = "gemini-3.8-flash-lite-tts"
    GEMINI_TTS_VOICE: str = "Kore"

    # Secret Key (Backend-Only, Never exposed to client)
    GEMINI_API_KEY: Optional[SecretStr] = None

    @field_validator("GEMINI_TTS_MODEL")
    @classmethod
    def sanitize_tts_model(cls, v: str) -> str:
        """
        Guards against unintended legacy text-model substitutions (e.g. gemini-2.5-flash-lite).
        Ensures dedicated TTS model is used.
        """
        if not v or "gemini-2.5" in v or v in ("gemini-2.5-flash-lite", "gemini-2.5-flash"):
            return "gemini-3.8-flash-lite-tts"
        return v

    @field_validator("GEMINI_MODEL")
    @classmethod
    def sanitize_primary_model(cls, v: str) -> str:
        if not v or "gemini-2.5" in v:
            return "gemini-3.5-flash-lite"
        return v

    # Media & Upload Validation
    MAX_UPLOAD_SIZE_MB: int = 10
    ALLOWED_AUDIO_MIMES: str = "audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/x-m4a"
    ALLOWED_IMAGE_MIMES: str = "image/jpeg,image/png,image/webp"

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def allowed_audio_mime_list(self) -> List[str]:
        return [m.strip() for m in self.ALLOWED_AUDIO_MIMES.split(",") if m.strip()]

    @property
    def allowed_image_mime_list(self) -> List[str]:
        return [m.strip() for m in self.ALLOWED_IMAGE_MIMES.split(",") if m.strip()]

    @property
    def is_gemini_configured(self) -> bool:
        """Returns True if GEMINI_API_KEY is provided and non-empty."""
        if self.GEMINI_API_KEY is None:
            return False
        return len(self.GEMINI_API_KEY.get_secret_value().strip()) > 0


# Global singleton settings instance
settings = Settings()
