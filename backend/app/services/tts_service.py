import base64
import io
import logging
import re
import struct
import wave
from typing import Optional, Tuple, Callable, Any
from ..core.config import settings
from ..core.languages import LANGUAGE_REGISTRY

logger = logging.getLogger(__name__)

try:
    from google import genai
    from google.genai import types
    from google.genai.errors import APIError
    GENAI_AVAILABLE = True
except ImportError:
    GENAI_AVAILABLE = False
    genai = None  # type: ignore
    types = None  # type: ignore
    APIError = Exception  # type: ignore


class TTSService:
    """
    Dedicated Natural Voice Generation Service using Gemini 3.8 Flash Lite TTS.
    Features:
    1. Dedicated model: gemini-3.8-flash-lite-tts with v1beta client configuration.
    2. Primary calm, farmer-friendly voice: Kore.
    3. Multilingual voice mapping based on LANGUAGE_REGISTRY.
    4. HTTP 429 & Rate-Limiting Guardrail: Zero automatic retries on 429; preserves text answers.
    5. Mock injection hook for 100% deterministic testing without live API keys.
    """
    def __init__(self, mock_synthesizer: Optional[Callable[[str, str, str], Tuple[Optional[bytes], str, Optional[str]]]] = None):
        self._mock_synthesizer = mock_synthesizer

    def set_mock_synthesizer(self, mock_func: Optional[Callable[[str, str, str], Tuple[Optional[bytes], str, Optional[str]]]]) -> None:
        self._mock_synthesizer = mock_func

    def get_voice_for_language(self, language_code: str) -> str:
        lang_spec = LANGUAGE_REGISTRY.get(language_code)
        if lang_spec and lang_spec.tts_voice_candidate:
            return lang_spec.tts_voice_candidate
        return settings.GEMINI_TTS_VOICE

    def is_tts_supported_for_language(self, language_code: str) -> bool:
        lang_spec = LANGUAGE_REGISTRY.get(language_code)
        return lang_spec.tts_supported if lang_spec else False

    async def generate_speech(
        self,
        text: str,
        language_code: str = "te",
        voice_override: Optional[str] = None
    ) -> Tuple[Optional[bytes], str, Optional[str]]:
        """
        Synthesizes text into natural, calm spoken audio.
        Returns: (audio_bytes, mime_type, error_code)
        If synthesis fails or is rate-limited, returns (None, "audio/wav", error_code).
        Never raises exceptions that break the text response.
        """
        clean_text = text.strip()
        if not clean_text:
            return None, "audio/wav", "EMPTY_TEXT"

        voice_name = voice_override or self.get_voice_for_language(language_code)

        # 1. Use mock synthesizer if injected (for test suite)
        if self._mock_synthesizer is not None:
            return self._mock_synthesizer(clean_text, language_code, voice_name)

        # 2. Check prerequisites
        if not GENAI_AVAILABLE:
            logger.warning("google-genai SDK is not installed; TTS unavailable.")
            return None, "audio/wav", "SDK_UNAVAILABLE"

        if not settings.is_gemini_configured:
            logger.warning("Gemini API key is not configured; TTS unavailable.")
            return None, "audio/wav", "API_KEY_NOT_CONFIGURED"

        # 3. Dedicated Gemini 3.8 Flash Lite TTS Call
        try:
            api_key = settings.GEMINI_API_KEY.get_secret_value()
            # v1beta is required for dedicated TTS endpoints
            client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})

            speech_config = types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(
                        voice_name=voice_name
                    )
                )
            )

            gen_config = types.GenerateContentConfig(
                response_modalities=["AUDIO"],
                speech_config=speech_config,
            )

            # Invoke dedicated TTS model
            response = await client.aio.models.generate_content(
                model=settings.GEMINI_TTS_MODEL,
                contents=clean_text,
                config=gen_config,
            )

            # Extract audio bytes from response
            if response.candidates and response.candidates[0].content and response.candidates[0].content.parts:
                for part in response.candidates[0].content.parts:
                    if hasattr(part, "inline_data") and part.inline_data:
                        raw_data = part.inline_data.data
                        mime = part.inline_data.mime_type or "audio/wav"
                        if isinstance(raw_data, str):
                            audio_bytes = base64.b64decode(raw_data)
                        else:
                            audio_bytes = raw_data

                        # If raw PCM audio is returned (e.g. audio/pcm, audio/L16, or missing RIFF header),
                        # wrap it into a standard 16-bit mono WAV container for universal player compatibility.
                        if audio_bytes and not (audio_bytes.startswith(b"RIFF") and b"WAVE" in audio_bytes[:12]):
                            sample_rate = 24000
                            rate_match = re.search(r"rate=(\d+)", mime)
                            if rate_match:
                                sample_rate = int(rate_match.group(1))
                            buf = io.BytesIO()
                            with wave.open(buf, "wb") as wav_out:
                                wav_out.setnchannels(1)
                                wav_out.setsampwidth(2)  # 16-bit PCM
                                wav_out.setframerate(sample_rate)
                                wav_out.writeframes(audio_bytes)
                            audio_bytes = buf.getvalue()
                            mime = "audio/wav"

                        return audio_bytes, mime, None

            logger.warning("TTS response received but contained no inline audio data.")
            return None, "audio/wav", "NO_AUDIO_IN_RESPONSE"

        except APIError as api_err:
            status_code = getattr(api_err, "code", None)
            if status_code == 429 or "RESOURCE_EXHAUSTED" in str(api_err) or "429" in str(api_err):
                logger.warning("TTS API rate limit reached (HTTP 429). Preserving text response without retry.")
                return None, "audio/wav", "RATE_LIMITED"

            logger.error("TTS API error: %s", str(api_err))
            return None, "audio/wav", f"API_ERROR_{status_code or 'UNKNOWN'}"

        except Exception as exc:
            err_str = str(exc)
            if "429" in err_str or "quota" in err_str.lower():
                logger.warning("TTS quota/rate limit error: %s. Preserving text response.", err_str)
                return None, "audio/wav", "RATE_LIMITED"

            logger.error("Unexpected TTS generation failure: %s", err_str)
            return None, "audio/wav", "TTS_GENERATION_FAILED"


# Global singleton
tts_service = TTSService()
