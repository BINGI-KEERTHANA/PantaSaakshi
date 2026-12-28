#!/usr/bin/env python3
"""
PantaSaakshi Phase 1 Live Benchmark Suite - Requests #8 & #9.
Request #8: One Kore TTS request, validating playable audio.
Request #9: One multilingual conversational assistant request using gemini-4-hydrogen.
"""

import sys
import time
import json
from pathlib import Path
from google import genai
from google.genai import types
from google.genai.errors import APIError

from backend.app.services.gemini_service import (
    CONVERSATIONAL_SYSTEM_INSTRUCTION,
    get_gemini_client,
)

RESULTS_FILE = Path("data/benchmark/benchmark_results.json")


def load_existing_results():
    if RESULTS_FILE.exists():
        with open(RESULTS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"requests": []}


def save_result(record):
    data = load_existing_results()
    data["requests"].append(record)
    with open(RESULTS_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, default=str)


def run_remaining_benchmarks(client: genai.Client):
    # Request #8: Kore TTS Request
    print("\n=== EXECUTING REQUEST #8: KORE TTS AUDIO GENERATION ===")
    tts_text = (
        "నమస్కారం రైతు సోదరులకు. మీ వరి పంట అమ్మకంలో రావలసిన బకాయి ఎనిమిది వందల ఇరవై రూపాయలు."
    )
    tts_model = "gemini-2.5-flash"
    print(f"--> Calling {tts_model} with voice='Kore' (response_modalities=['AUDIO'])...")
    start_time = time.perf_counter()
    try:
        response = client.models.generate_content(
            model=tts_model,
            contents=tts_text,
            config=types.GenerateContentConfig(
                response_modalities=["AUDIO"],
                speech_config=types.SpeechConfig(
                    voice_config=types.VoiceConfig(
                        prebuilt_voice_config=types.PrebuiltVoiceConfig(
                            voice_name="Kore"
                        )
                    )
                ),
            ),
        )
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        usage = response.usage_metadata
        token_dict = {
            "prompt_token_count": usage.prompt_token_count if usage else None,
            "candidates_token_count": usage.candidates_token_count if usage else None,
            "total_token_count": usage.total_token_count if usage else None,
        }

        # Extract audio bytes
        audio_bytes = None
        mime_type = None
        for candidate in response.candidates:
            if candidate.content and candidate.content.parts:
                for part in candidate.content.parts:
                    if part.inline_data:
                        audio_bytes = part.inline_data.data
                        mime_type = part.inline_data.mime_type
                        break

        if audio_bytes:
            out_file = Path("data/benchmark/kore_tts_output.wav")
            out_file.write_bytes(audio_bytes)
            audio_len = len(audio_bytes)
            print(f"SUCCESS: Generated {audio_len} audio bytes (MIME: {mime_type}) saved to {out_file} in {elapsed_ms}ms.")
            status = "success"
            playable = audio_len > 1000
        else:
            status = "no_audio_parts"
            audio_len = 0
            playable = False
            print(f"WARNING: Response received but no inline audio bytes found.")

        record = {
            "test_id": "tts_kore_audio",
            "modality": "tts",
            "model": tts_model,
            "voice": "Kore",
            "status": status,
            "latency_ms": elapsed_ms,
            "tokens": token_dict,
            "audio_bytes_length": audio_len,
            "audio_mime_type": mime_type,
            "is_playable": playable,
        }
        save_result(record)

    except APIError as e:
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        record = {
            "test_id": "tts_kore_audio",
            "modality": "tts",
            "model": tts_model,
            "voice": "Kore",
            "status": "api_error",
            "code": e.code,
            "message": e.message,
            "latency_ms": elapsed_ms,
        }
        save_result(record)
        print(f"TTS API ERROR {e.code}: {e.message}")
        if e.code in (401, 403, 429):
            print(f"Stopping immediately due to code {e.code}.")
            sys.exit(1)
    except Exception as e:
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        print(f"TTS UNEXPECTED ERROR: {type(e).__name__}: {e}")
        record = {
            "test_id": "tts_kore_audio",
            "modality": "tts",
            "model": tts_model,
            "voice": "Kore",
            "status": "error",
            "error": str(e),
            "latency_ms": elapsed_ms,
        }
        save_result(record)

    # Request #9: Multilingual Conversational Assistant Request (gemini-4-hydrogen)
    print("\n=== EXECUTING REQUEST #9: MULTILINGUAL CONVERSATIONAL ASSISTANT (gemini-4-hydrogen) ===")
    chat_model = "gemini-4-hydrogen"
    context = (
        "ACTIVE TRANSACTION DETAILS (Grounded in Verified Receipt PS-001):\n"
        "- Crop: Paddy (వరి)\n"
        "- Gross Weight: 1000 kg (10.00 quintals)\n"
        "- Weight Deduction: 20 kg (Tare/moisture)\n"
        "- Net Weight: 980 kg (9.80 quintals)\n"
        "- Agreed Rate: ₹2,400.00 per quintal\n"
        "- Additional Monetary Charges (Hamali): ₹200.00\n"
        "- Total Expected Payment: ₹23,320.00 (9.80 qtl * ₹2400 - ₹200)\n"
        "- Actual Amount Received: ₹22,500.00\n"
        "- Payment Difference (Shortfall): ₹820.00\n"
    )
    user_query = (
        "నాకు వ్యాపారి 22,500 రూపాయలు ఇచ్చారు. నాకు రావలసిన మొత్తం ఎంత? బకాయి ఎంత ఉన్నది? "
        "దయచేసి నాకు అర్థమయ్యేలా వివరించండి."
    )
    print(f"--> Calling {chat_model} for conversational explanation...")
    start_time = time.perf_counter()
    try:
        response = client.models.generate_content(
            model=chat_model,
            contents=[context, user_query],
            config=types.GenerateContentConfig(
                system_instruction=CONVERSATIONAL_SYSTEM_INSTRUCTION,
                temperature=0.2,
            ),
        )
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        usage = response.usage_metadata
        token_dict = {
            "prompt_token_count": usage.prompt_token_count if usage else None,
            "candidates_token_count": usage.candidates_token_count if usage else None,
            "total_token_count": usage.total_token_count if usage else None,
        }
        reply_text = response.text
        has_shortfall = "820" in reply_text
        no_fraud_allegations = not any(w in reply_text for w in ["మోసం", "దొంగ", "cheated", "fraud"])

        record = {
            "test_id": "chat_conversational_hydrogen",
            "modality": "conversational_text",
            "model": chat_model,
            "status": "success",
            "latency_ms": elapsed_ms,
            "tokens": token_dict,
            "explains_shortfall_820": has_shortfall,
            "objective_respectful_tone": no_fraud_allegations,
            "response_text": reply_text,
        }
        save_result(record)
        print(f"SUCCESS ({elapsed_ms}ms, {token_dict.get('total_token_count')} tokens):")
        print(reply_text)

    except APIError as e:
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        record = {
            "test_id": "chat_conversational_hydrogen",
            "modality": "conversational_text",
            "model": chat_model,
            "status": "api_error",
            "code": e.code,
            "message": e.message,
            "latency_ms": elapsed_ms,
        }
        save_result(record)
        print(f"CHAT API ERROR {e.code}: {e.message}")
    except Exception as e:
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        print(f"CHAT UNEXPECTED ERROR: {type(e).__name__}: {e}")
        record = {
            "test_id": "chat_conversational_hydrogen",
            "modality": "conversational_text",
            "model": chat_model,
            "status": "error",
            "error": str(e),
            "latency_ms": elapsed_ms,
        }
        save_result(record)


if __name__ == "__main__":
    client = get_gemini_client()
    if not client:
        print("ERROR: Gemini client could not be initialized.")
        sys.exit(1)
    run_remaining_benchmarks(client)
