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

    # Gemini Multimodal API Configuration (Backend-Only)
    # Never exposed in client bundles or public responses
    GEMINI_API_KEY: Optional[SecretStr] = None
    GEMINI_MODEL: str = "gemini-2.5-flash"
    GEMINI_TTS_MODEL: str = "gemini-2.5-flash-lite"
    GEMINI_TTS_VOICE: str = "Kore"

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
