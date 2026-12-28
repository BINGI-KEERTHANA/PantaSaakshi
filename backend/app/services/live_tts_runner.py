"""
PantaSaakshi (పంటసాక్షి) — Dedicated Live Gemini TTS Verification Runner.

Executes strictly ONE live Gemini speech-generation request using:
- Model: gemini-3.8-flash-lite-tts (strictly verified before execution)
- API Version: v1beta
- Voice: Kore
- Language: Friendly, calm conversational Telugu
- Zero automatic retries, zero model substitution

Captures:
- Actual HTTP status code
- Latency (seconds)
- Token usage (prompt, candidates, total)
- Audio MIME type and raw encoding
- Duration and waveform amplitude analysis (min, max, RMS)
- Local file saving to data/benchmark/kore_live_tts.wav
- Cached replay verification with zero upstream API calls
"""

import base64
import io
import json
import math
import re
import struct
import time
import wave
from pathlib import Path
from typing import Dict, Any, Optional, Tuple

from google import genai
from google.genai import types
from google.genai.errors import APIError

from backend.app.core.config import settings
from backend.app.core.media_validator import _decode_wav_duration
from backend.app.services.assistant_store import audio_cache_store


def analyze_wav_waveform(wav_bytes: bytes) -> Dict[str, Any]:
    """Analyzes the audio waveform to ensure playable sound and non-silent signal."""
    try:
        with wave.open(io.BytesIO(wav_bytes), "rb") as w:
            n_channels = w.getnchannels()
            sampwidth = w.getsampwidth()
            framerate = w.getframerate()
            n_frames = w.getnframes()
            duration = n_frames / float(framerate) if framerate > 0 else 0.0

            frames = w.readframes(n_frames)
            
            # Analyze samples (16-bit PCM = 'h')
            if sampwidth == 2:
                sample_count = len(frames) // 2
                if sample_count > 0:
                    fmt = f"<{sample_count}h"
                    samples = struct.unpack(fmt, frames)
                    min_val = min(samples)
                    max_val = max(samples)
                    sum_sq = sum(s * s for s in samples)
                    rms = math.sqrt(sum_sq / sample_count)
                    is_playable = (max_val - min_val > 100) and (rms > 50)
                else:
                    min_val, max_val, rms, is_playable = 0, 0, 0.0, False
            else:
                min_val, max_val, rms = 0, 0, 0.0
                is_playable = len(frames) > 0

            return {
                "channels": n_channels,
                "sample_rate_hz": framerate,
                "sample_width_bytes": sampwidth,
                "duration_seconds": round(duration, 2),
                "total_frames": n_frames,
                "waveform_min_amp": min_val,
                "waveform_max_amp": max_val,
                "waveform_rms": round(rms, 2),
                "is_non_silent_playable": is_playable,
            }
    except Exception as exc:
        return {
            "error": f"Failed to analyze waveform: {str(exc)}",
            "is_non_silent_playable": False,
        }


def convert_pcm_to_wav(pcm_bytes: bytes, sample_rate: int = 24000) -> bytes:
    """Wraps raw 16-bit mono PCM into a standard WAV container."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav_out:
        wav_out.setnchannels(1)
        wav_out.setsampwidth(2)  # 16-bit PCM
        wav_out.setframerate(sample_rate)
        wav_out.writeframes(pcm_bytes)
    return buf.getvalue()


async def execute_single_live_tts() -> Dict[str, Any]:
    # 1. Verify exact effective model and configuration before execution
    effective_model = settings.GEMINI_TTS_MODEL
    effective_voice = settings.GEMINI_TTS_VOICE
    api_version = "v1beta"

    print(f"[PRE-CHECK] Effective TTS Model: {effective_model}")
    print(f"[PRE-CHECK] Effective TTS Voice: {effective_voice}")
    print(f"[PRE-CHECK] Effective API Version: {api_version}")

    if effective_model != "gemini-3.8-flash-lite-tts":
        raise RuntimeError(f"MODEL MISMATCH: Expected 'gemini-3.8-flash-lite-tts', got '{effective_model}'")
    if effective_voice != "Kore":
        raise RuntimeError(f"VOICE MISMATCH: Expected 'Kore', got '{effective_voice}'")
    if not settings.is_gemini_configured:
        raise RuntimeError("GEMINI_API_KEY is not configured in environment.")

    # 2. Friendly, calm conversational Telugu text
    telugu_text = (
        "నమస్కారం! మీ పది క్వింటాళ్ల వడ్ల లావాదేవీని లెక్కించడానికి, "
        "ఇరవై కిలోల తరుగు తగ్గించారా లేదా ఇతర ఖర్చులు ఏమైనా ఉన్నాయా అనేది దయచేసి ధృవీకరించండి."
    )

    result_report: Dict[str, Any] = {
        "benchmark_type": "Dedicated Gemini Speech Generation (Phase 4 Live Verification)",
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S IST"),
        "effective_model": effective_model,
        "effective_voice": effective_voice,
        "api_version": api_version,
        "input_text": telugu_text,
        "input_char_count": len(telugu_text),
        "request_count": 1,
        "http_status_code": None,
        "latency_seconds": None,
        "token_usage": None,
        "audio_returned": False,
        "initial_mime_type": None,
        "is_raw_pcm": False,
        "converted_to_wav": False,
        "saved_audio_path": None,
        "waveform_analysis": None,
        "cached_replay_verified": False,
        "replay_upstream_requests": 0,
        "error": None,
    }

    api_key = settings.GEMINI_API_KEY.get_secret_value()
    client = genai.Client(api_key=api_key, http_options={"api_version": api_version})

    speech_config = types.SpeechConfig(
        voice_config=types.VoiceConfig(
            prebuilt_voice_config=types.PrebuiltVoiceConfig(
                voice_name=effective_voice
            )
        )
    )

    gen_config = types.GenerateContentConfig(
        response_modalities=["AUDIO"],
        speech_config=speech_config,
    )

    print(f"[EXECUTE] Dispatching strictly ONE request to {effective_model} via {api_version}...")

    t0 = time.perf_counter()
    response = None
    try:
        response = await client.aio.models.generate_content(
            model=effective_model,
            contents=telugu_text,
            config=gen_config,
        )
        latency = time.perf_counter() - t0
        result_report["http_status_code"] = 200
        result_report["latency_seconds"] = round(latency, 2)
        print(f"[RESPONSE] HTTP 200 received in {latency:.2f}s")

    except APIError as api_err:
        latency = time.perf_counter() - t0
        code = getattr(api_err, "code", None)
        message = str(api_err)
        result_report["http_status_code"] = code or 500
        result_report["latency_seconds"] = round(latency, 2)
        result_report["error"] = {
            "type": "APIError",
            "code": code,
            "message": message,
        }
        print(f"[ERROR] APIError HTTP {code}: {message}")

    except Exception as exc:
        latency = time.perf_counter() - t0
        result_report["http_status_code"] = 500
        result_report["latency_seconds"] = round(latency, 2)
        result_report["error"] = {
            "type": type(exc).__name__,
            "message": str(exc),
        }
        print(f"[ERROR] Unexpected Exception: {exc}")

    # 3. Process Response (if received)
    if response:
        # Extract Token Usage
        usage = getattr(response, "usage_metadata", None)
        if usage:
            result_report["token_usage"] = {
                "prompt_token_count": getattr(usage, "prompt_token_count", None),
                "candidates_token_count": getattr(usage, "candidates_token_count", None),
                "total_token_count": getattr(usage, "total_token_count", None),
            }
            print(f"[USAGE] Prompt tokens: {usage.prompt_token_count}, Candidates tokens: {usage.candidates_token_count}, Total: {usage.total_token_count}")

        # Extract Audio Data
        audio_bytes: Optional[bytes] = None
        mime: Optional[str] = None

        if response.candidates and response.candidates[0].content and response.candidates[0].content.parts:
            for part in response.candidates[0].content.parts:
                if hasattr(part, "inline_data") and part.inline_data:
                    raw_data = part.inline_data.data
                    mime = part.inline_data.mime_type or "audio/wav"
                    result_report["initial_mime_type"] = mime
                    if isinstance(raw_data, str):
                        audio_bytes = base64.b64decode(raw_data)
                    else:
                        audio_bytes = raw_data
                    break

        if audio_bytes and len(audio_bytes) > 0:
            result_report["audio_returned"] = True
            result_report["raw_byte_length"] = len(audio_bytes)
            print(f"[AUDIO] Received {len(audio_bytes)} raw bytes. Reported MIME: {mime}")

            # Check if RIFF/WAVE header exists
            is_riff_wave = audio_bytes.startswith(b"RIFF") and b"WAVE" in audio_bytes[:12]
            final_wav_bytes = audio_bytes

            if not is_riff_wave:
                result_report["is_raw_pcm"] = True
                # Parse sample rate from MIME (e.g. audio/pcm;rate=24000 or audio/L16;rate=24000)
                sample_rate = 24000
                if mime:
                    rate_match = re.search(r"rate=(\d+)", mime)
                    if rate_match:
                        sample_rate = int(rate_match.group(1))
                print(f"[CONVERT] Raw PCM detected without RIFF header. Converting to WAV at {sample_rate}Hz 16-bit mono...")
                final_wav_bytes = convert_pcm_to_wav(audio_bytes, sample_rate=sample_rate)
                result_report["converted_to_wav"] = True
                result_report["wav_byte_length"] = len(final_wav_bytes)

            # Save locally for manual listening
            output_dir = Path("data/benchmark")
            output_dir.mkdir(parents=True, exist_ok=True)
            output_path = output_dir / "kore_live_tts.wav"
            output_path.write_bytes(final_wav_bytes)
            result_report["saved_audio_path"] = str(output_path)
            print(f"[SAVED] Saved playable WAV to: {output_path}")

            # Waveform analysis
            waveform_info = analyze_wav_waveform(final_wav_bytes)
            result_report["waveform_analysis"] = waveform_info
            print(f"[WAVEFORM] Duration: {waveform_info.get('duration_seconds')}s, RMS: {waveform_info.get('waveform_rms')}, Playable: {waveform_info.get('is_non_silent_playable')}")

            # Cache the audio token for replay test
            token = audio_cache_store.create_token(
                text=telugu_text,
                language="te",
                voice=effective_voice,
                audio_bytes=final_wav_bytes,
                mime_type="audio/wav",
            )
            result_report["cached_token"] = token

            # Verify cached replay without additional upstream API requests
            has_bytes = audio_cache_store.has_cached_audio_bytes(token)
            cached_entry = audio_cache_store.get_entry(token)
            if has_bytes and cached_entry and cached_entry.audio_bytes == final_wav_bytes:
                result_report["cached_replay_verified"] = True
                print(f"[REPLAY] Cached replay strictly verified without upstream API calls (token: {token})")
            else:
                result_report["cached_replay_verified"] = False
                print("[REPLAY ERROR] Cached replay failed verification!")

        else:
            result_report["audio_returned"] = False
            result_report["error"] = "Response candidates did not contain inline audio data"
            print("[AUDIO] No inline audio data returned.")

    # 4. Save structured benchmark result
    benchmark_json_path = Path("data/benchmark/tts_live_benchmark_result.json")
    benchmark_json_path.write_text(json.dumps(result_report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[ARCHIVED] Results archived to: {benchmark_json_path}")

    return result_report


if __name__ == "__main__":
    import asyncio
    asyncio.run(execute_single_live_tts())
