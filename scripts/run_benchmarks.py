#!/usr/bin/env python3
"""
PantaSaakshi Phase 1 Live Benchmark Suite.
Strictly capped at 9 API requests:
- Request #1: Model discovery (already executed)
- Requests #2, #3, #4: Audio extraction on telugu_sample.wav across Helium, Hydrogen, Neon
- Requests #5, #6, #7: Receipt extraction on handwritten_receipt.jpg across Helium, Hydrogen, Neon
- Request #8: Kore TTS audio generation
- Request #9: Multilingual conversational assistant Q&A
"""

import sys
import time
import json
from decimal import Decimal
from pathlib import Path
from google import genai
from google.genai import types
from google.genai.errors import APIError

from backend.app.core.config import settings
from backend.app.services.gemini_service import (
    ExtractedReceiptPayload,
    EXTRACTION_SYSTEM_INSTRUCTION,
    CONVERSATIONAL_SYSTEM_INSTRUCTION,
    get_gemini_client,
)

MODELS = ["gemini-helium", "gemini-4-hydrogen", "gemini-4-neon"]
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


def run_extraction_benchmark(client: genai.Client):
    audio_path = Path("data/benchmark/telugu_sample.wav")
    image_path = Path("data/benchmark/handwritten_receipt.jpg")

    if not audio_path.exists():
        raise FileNotFoundError(f"Missing audio sample: {audio_path}")
    if not image_path.exists():
        raise FileNotFoundError(f"Missing receipt image: {image_path}")

    audio_bytes = audio_path.read_bytes()
    image_bytes = image_path.read_bytes()

    audio_part = types.Part.from_bytes(data=audio_bytes, mime_type="audio/wav")
    image_part = types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg")

    extraction_config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=ExtractedReceiptPayload,
        system_instruction=EXTRACTION_SYSTEM_INSTRUCTION,
        temperature=0.1,
    )

    # Requests 2, 3, 4: Audio Extraction across Helium, Hydrogen, Neon
    print("=== EXECUTING REQUESTS 2-4: AUDIO EXTRACTION (telugu_sample.wav) ===")
    for model_name in MODELS:
        req_id = f"audio_{model_name}"
        print(f"\n--> Calling {model_name} for Telugu audio extraction...")
        start_time = time.perf_counter()
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=[
                    audio_part,
                    "Transcribe this spoken Telugu mandi transaction into structured JSON. "
                    "Extract the crop name, gross weight, weight deduction, agreed rate, "
                    "additional charges, and received payment. Set missing fields to null."
                ],
                config=extraction_config,
            )
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            usage = response.usage_metadata
            token_dict = {
                "prompt_token_count": usage.prompt_token_count if usage else None,
                "candidates_token_count": usage.candidates_token_count if usage else None,
                "total_token_count": usage.total_token_count if usage else None,
            }
            raw_text = response.text
            parsed = json.loads(raw_text) if raw_text else None
            
            record = {
                "test_id": req_id,
                "modality": "audio",
                "model": model_name,
                "status": "success",
                "latency_ms": elapsed_ms,
                "tokens": token_dict,
                "extracted": parsed,
                "raw_text": raw_text,
            }
            save_result(record)
            print(f"SUCCESS ({elapsed_ms}ms, {token_dict.get('total_token_count')} tokens):")
            print(json.dumps(parsed, indent=2, ensure_ascii=False))

        except APIError as e:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            record = {
                "test_id": req_id,
                "modality": "audio",
                "model": model_name,
                "status": "api_error",
                "code": e.code,
                "message": e.message,
                "latency_ms": elapsed_ms,
            }
            save_result(record)
            print(f"API ERROR {e.code}: {e.message}")
            if e.code in (401, 403, 429):
                print(f"Stopping benchmark immediately due to status code {e.code}.")
                sys.exit(1)
        except Exception as e:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            print(f"UNEXPECTED ERROR: {type(e).__name__}: {e}")
            record = {
                "test_id": req_id,
                "modality": "audio",
                "model": model_name,
                "status": "error",
                "error": str(e),
                "latency_ms": elapsed_ms,
            }
            save_result(record)

    # Requests 5, 6, 7: Handwritten Receipt Extraction across Helium, Hydrogen, Neon
    print("\n=== EXECUTING REQUESTS 5-7: RECEIPT EXTRACTION (handwritten_receipt.jpg) ===")
    for model_name in MODELS:
        req_id = f"receipt_{model_name}"
        print(f"\n--> Calling {model_name} for Handwritten Receipt extraction...")
        start_time = time.perf_counter()
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=[
                    image_part,
                    "Extract this handwritten agricultural receipt slip (kacha parchi) into structured JSON. "
                    "Extract the crop name, gross weight, weight deduction, agreed rate, "
                    "additional charges, and received payment. Follow all extraction rules: "
                    "never calculate totals, and set missing fields to null."
                ],
                config=extraction_config,
            )
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            usage = response.usage_metadata
            token_dict = {
                "prompt_token_count": usage.prompt_token_count if usage else None,
                "candidates_token_count": usage.candidates_token_count if usage else None,
                "total_token_count": usage.total_token_count if usage else None,
            }
            raw_text = response.text
            parsed = json.loads(raw_text) if raw_text else None

            record = {
                "test_id": req_id,
                "modality": "image",
                "model": model_name,
                "status": "success",
                "latency_ms": elapsed_ms,
                "tokens": token_dict,
                "extracted": parsed,
                "raw_text": raw_text,
            }
            save_result(record)
            print(f"SUCCESS ({elapsed_ms}ms, {token_dict.get('total_token_count')} tokens):")
            print(json.dumps(parsed, indent=2, ensure_ascii=False))

        except APIError as e:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            record = {
                "test_id": req_id,
                "modality": "image",
                "model": model_name,
                "status": "api_error",
                "code": e.code,
                "message": e.message,
                "latency_ms": elapsed_ms,
            }
            save_result(record)
            print(f"API ERROR {e.code}: {e.message}")
            if e.code in (401, 403, 429):
                print(f"Stopping benchmark immediately due to status code {e.code}.")
                sys.exit(1)
        except Exception as e:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            print(f"UNEXPECTED ERROR: {type(e).__name__}: {e}")
            record = {
                "test_id": req_id,
                "modality": "image",
                "model": model_name,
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
    run_extraction_benchmark(client)
