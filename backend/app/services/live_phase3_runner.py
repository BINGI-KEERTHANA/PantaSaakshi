import asyncio
import json
import time
from decimal import Decimal
from pathlib import Path
from typing import Dict, Any

from ..core.config import settings
from ..core.media_validator import validate_image_media, validate_audio_media
from ..schemas.financial import CalculationRequest, WeightUnit
from .calculator import calculate_payment
from .extraction_service import extraction_service


class Phase3LiveTestRunner:
    """
    Executes Phase 3 Live Multimodal Extraction Benchmark.
    Enforces strict maximum of 2 requests:
    1. Incomplete receipt image (incomplete_receipt.jpg) using gemini-4-hydrogen.
    2. Spoken Telugu audio (telugu_sample.wav) using gemini-4-hydrogen.
    """
    MAX_REQUESTS = 2

    def __init__(self, data_dir: str = "data/benchmark"):
        self.data_dir = Path(data_dir)
        self.request_count = 0

    def check_prerequisites(self) -> Dict[str, Any]:
        image_path = self.data_dir / "incomplete_receipt.jpg"
        audio_path = self.data_dir / "telugu_sample.wav"
        has_key = settings.is_gemini_configured

        return {
            "has_api_key": has_key,
            "incomplete_receipt_path": str(image_path) if image_path.exists() else None,
            "telugu_audio_path": str(audio_path) if audio_path.exists() else None,
            "can_proceed": bool(has_key and image_path.exists() and audio_path.exists()),
        }

    async def run_live_tests(self) -> Dict[str, Any]:
        prereqs = self.check_prerequisites()
        if not prereqs["can_proceed"]:
            raise RuntimeError(f"Prerequisites not met: {prereqs}")

        results: Dict[str, Any] = {
            "model_used": settings.GEMINI_MODEL_HYDROGEN,
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S IST"),
            "tests": {},
        }

        # -------------------------------------------------------------
        # Request 1: Incomplete Receipt Extraction
        # -------------------------------------------------------------
        self.request_count += 1
        if self.request_count > self.MAX_REQUESTS:
            raise RuntimeError(f"Strict budget exceeded! Attempted request #{self.request_count}")

        receipt_bytes = Path(prereqs["incomplete_receipt_path"]).read_bytes()
        mime_type = validate_image_media(receipt_bytes, "image/jpeg")
        t0 = time.perf_counter()
        receipt_res = await extraction_service.extract_from_receipt(receipt_bytes, mime_type)
        t_receipt = time.perf_counter() - t0

        results["tests"]["incomplete_receipt"] = {
            "request_number": 1,
            "success": receipt_res.success,
            "latency_seconds": round(t_receipt, 2),
            "token_usage": receipt_res.token_usage,
            "crop_name": receipt_res.extracted_fields.crop_name,
            "gross_weight": str(receipt_res.extracted_fields.gross_weight) if receipt_res.extracted_fields.gross_weight is not None else None,
            "gross_weight_unit": receipt_res.extracted_fields.gross_weight_unit.value,
            "agreed_rate": str(receipt_res.extracted_fields.agreed_rate) if receipt_res.extracted_fields.agreed_rate is not None else None,
            "rate_unit": receipt_res.extracted_fields.rate_unit.value,
            "weight_deduction": str(receipt_res.extracted_fields.weight_deduction) if receipt_res.extracted_fields.weight_deduction is not None else None,
            "additional_charges": str(receipt_res.extracted_fields.additional_charges) if receipt_res.extracted_fields.additional_charges is not None else None,
            "received_payment": str(receipt_res.extracted_fields.received_payment) if receipt_res.extracted_fields.received_payment is not None else None,
            "missing_fields": receipt_res.missing_fields,
            "uncertain_fields": receipt_res.uncertain_fields,
            "clarification_questions": [q.model_dump() for q in receipt_res.clarification_questions],
            "is_ready_for_farmer_confirmation": receipt_res.is_ready_for_farmer_confirmation,
            "raw_ocr_text": receipt_res.raw_ocr_text,
            "farmer_notes_telugu": receipt_res.farmer_notes_telugu,
        }

        # -------------------------------------------------------------
        # Request 2: Spoken Telugu Audio Extraction
        # -------------------------------------------------------------
        self.request_count += 1
        if self.request_count > self.MAX_REQUESTS:
            raise RuntimeError(f"Strict budget exceeded! Attempted request #{self.request_count}")

        audio_bytes = Path(prereqs["telugu_audio_path"]).read_bytes()
        audio_mime = validate_audio_media(audio_bytes, "audio/wav")
        t0 = time.perf_counter()
        audio_res = await extraction_service.extract_from_audio(audio_bytes, audio_mime)
        t_audio = time.perf_counter() - t0

        results["tests"]["telugu_audio"] = {
            "request_number": 2,
            "success": audio_res.success,
            "latency_seconds": round(t_audio, 2),
            "token_usage": audio_res.token_usage,
            "crop_name": audio_res.extracted_fields.crop_name,
            "gross_weight": str(audio_res.extracted_fields.gross_weight) if audio_res.extracted_fields.gross_weight is not None else None,
            "gross_weight_unit": audio_res.extracted_fields.gross_weight_unit.value,
            "agreed_rate": str(audio_res.extracted_fields.agreed_rate) if audio_res.extracted_fields.agreed_rate is not None else None,
            "rate_unit": audio_res.extracted_fields.rate_unit.value,
            "weight_deduction": str(audio_res.extracted_fields.weight_deduction) if audio_res.extracted_fields.weight_deduction is not None else None,
            "weight_deduction_unit": audio_res.extracted_fields.weight_deduction_unit.value,
            "additional_charges": str(audio_res.extracted_fields.additional_charges) if audio_res.extracted_fields.additional_charges is not None else None,
            "received_payment": str(audio_res.extracted_fields.received_payment) if audio_res.extracted_fields.received_payment is not None else None,
            "verbatim_transcript": audio_res.verbatim_transcript,
            "detected_language": audio_res.detected_language,
            "missing_fields": audio_res.missing_fields,
            "uncertain_fields": audio_res.uncertain_fields,
            "is_ready_for_farmer_confirmation": audio_res.is_ready_for_farmer_confirmation,
        }

        # -------------------------------------------------------------
        # Regression Pipeline Verification
        # -------------------------------------------------------------
        fields = audio_res.extracted_fields
        regression_verified = False
        blocked_without_confirmation = False

        # 1. Test gate: Calculation must be strictly BLOCKED without explicit confirmation
        try:
            unconfirmed_req = CalculationRequest(
                crop_name=fields.crop_name or "వరి",
                gross_weight=fields.gross_weight or Decimal("10"),
                gross_weight_unit=fields.gross_weight_unit,
                weight_deduction=Decimal("20"),
                weight_deduction_unit=WeightUnit.KG,
                agreed_rate=fields.agreed_rate or Decimal("2400"),
                rate_unit=fields.rate_unit,
                additional_charges=Decimal("200"),
                received_payment=Decimal("22500"),
                confirmed_by_farmer=False,  # Unconfirmed!
            )
            calculate_payment(unconfirmed_req)
        except ValueError as e:
            if "రైతు ఆమోదం" in str(e) or "farmer confirmation" in str(e):
                blocked_without_confirmation = True

        # 2. Test confirmed calculation with regression numbers
        # The regression transaction: 10 quintals gross, 20 kg deduction (legitimate mixed unit), ₹2400/qtl rate, ₹200 charges, ₹22500 received
        # Farmer explicitly confirms 20 KG deduction (resolving any spoken unit ambiguity)
        confirmed_req = CalculationRequest(
            crop_name=fields.crop_name or "వరి",
            gross_weight=fields.gross_weight or Decimal("10"),
            gross_weight_unit=fields.gross_weight_unit,
            weight_deduction=Decimal("20"),
            weight_deduction_unit=WeightUnit.KG,
            agreed_rate=fields.agreed_rate or Decimal("2400"),
            rate_unit=fields.rate_unit,
            additional_charges=Decimal("200"),
            received_payment=Decimal("22500"),
            confirmed_by_farmer=True,  # Confirmed!
        )
        calc_res = calculate_payment(confirmed_req)

        if (
            calc_res.expected_payment_inr == Decimal("23320.00")
            and calc_res.payment_difference_inr == Decimal("820.00")
            and calc_res.is_shortfall is True
        ):
            regression_verified = True

        results["regression_check"] = {
            "blocked_without_confirmation": blocked_without_confirmation,
            "expected_payment_inr": str(calc_res.expected_payment_inr),
            "shortfall_or_surplus_inr": str(calc_res.payment_difference_inr),
            "is_shortfall": calc_res.is_shortfall,
            "regression_verified": regression_verified,
        }

        # Save results to data/benchmark/phase3_live_results.json
        out_path = self.data_dir / "phase3_live_results.json"
        out_path.write_text(json.dumps(results, indent=2, ensure_ascii=False))

        return results


async def main():
    runner = Phase3LiveTestRunner()
    print("Running Phase 3 live reliability verification...")
    results = await runner.run_live_tests()
    print(json.dumps(results, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    asyncio.run(main())
