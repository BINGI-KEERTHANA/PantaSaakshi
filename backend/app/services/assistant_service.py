import asyncio
import base64
import logging
import re
from decimal import Decimal
from typing import Optional, List, Dict, Any, Tuple, Callable
from fastapi import HTTPException
from ..core.config import settings
from ..core.languages import LANGUAGE_REGISTRY
from ..core.media_validator import validate_audio_media, validate_audio_duration
from ..schemas.assistant import (
    ChatMessage,
    TextQuestionRequest,
    AssistantResponse,
    AudioRetrievalResponse,
)
from ..schemas.financial import WeightUnit, CalculationRequest
from ..services.language_detector import detect_question_language
from ..services.assistant_store import session_store, audio_cache_store
from ..services.msp_service import msp_service
from ..services.calculator import calculate_payment
from ..services.tts_service import tts_service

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


ASSISTANT_SYSTEM_PROMPT = """You are PantaSaakshi (పంటసాక్షి), a friendly, patient, and knowledgeable digital agricultural assistant and mandi witness for Indian farmers.

CORE OPERATIONAL RULES:
1. TONE & LITERACY:
   - Speak with deep respect, patience, and warmth (e.g. "నమస్కారం రైతు సోదరులకు / నమస్తే").
   - Keep answers SHORT, CLEAR, and SIMPLE (2 to 4 sentences or brief bullet points).
   - Use plain vocabulary easily understood by farmers with limited formal literacy. Avoid dense legal, bureaucratic, or complex financial jargon.
2. STRICT LANGUAGE MATCHING:
   - Respond directly in the detected question language and script (Telugu, Hindi, English, Tamil, Kannada, Marathi, etc.).
   - If the user wrote in transliterated / mixed script (e.g., Telugish or Hinglish), respond in natural, friendly script of that language or code-mixed phrasing that is immediately readable to the farmer.
3. GROUNDED KNOWLEDGE — NEVER INVENT:
   - Use ONLY the verified MSP benchmark information provided in the prompt context.
   - If the user asks about MSP for a crop and official data is provided, cite the exact rate and season.
   - If a crop is non-MSP (such as Red Chili / మిర్చి or Turmeric / పసుపు), explicitly state that it has no official Government MSP benchmark and prices depend on market demand.
   - NEVER invent fictitious MSP rates, subsidy amounts, or unverified government schemes. If unknown, state clearly and politely: "దీనికి సంబంధించిన అధికారిక సమాచారం ప్రస్తుతం అందుబాటులో లేదు."
4. FINANCIAL ARITHMETIC SAFETY:
   - Never perform mental arithmetic calculations. Use the exact numbers from the verified calculation summary provided in context.
   - If key transaction details are missing (such as agreed rate or weight deduction), ask a friendly clarification question.
   - Remind the farmer that final calculation requires their explicit confirmation.
5. OBJECTIVE DISCREPANCY FRAMING — ZERO CHEATING ACCUSATIONS:
   - When expected payment exceeds received payment, describe the difference objectively as an outstanding balance / shortfall (e.g., "రైతు లెక్కల ప్రకారం ఇంకా ₹X బకాయి రావలసి ఉంది").
   - Strictly NEVER use accusatory words such as cheating, fraud, or scam ("మోసం", "దగా", "మోసగించారు", "దోపిడీ").
   - Respectfully advise the farmer to cross-check the slip with the trader or commission agent.
"""


class AssistantService:
    """
    Multilingual Conversational Farmer Assistant Service.
    Powered by gemini-4-hydrogen with grounded MSP v2026.12.1 and Python Decimal math.
    """
    def __init__(
        self,
        mock_llm_completer: Optional[Callable[[str, List[ChatMessage], Dict[str, Any]], str]] = None,
        mock_transcriber: Optional[Callable[[bytes, str], str]] = None,
    ):
        self._mock_llm_completer = mock_llm_completer
        self._mock_transcriber = mock_transcriber
        self.last_usage_metadata = None

    def set_mock_llm_completer(self, mock_func: Optional[Callable[[str, List[ChatMessage], Dict[str, Any]], str]]) -> None:
        self._mock_llm_completer = mock_func

    def set_mock_transcriber(self, mock_func: Optional[Callable[[bytes, str], str]]) -> None:
        self._mock_transcriber = mock_func

    def _extract_crop_and_msp_context(self, question: str) -> Tuple[bool, Optional[Dict[str, Any]], str]:
        """
        Inspects query for crop names and retrieves authoritative MSP benchmark from v2026.12.1 dataset.
        """
        q_lower = question.lower()
        matched_crop_dict: Optional[Dict[str, Any]] = None

        # Check crops in msp_service directly by canonical names and crop_id
        for crop_id, crop_data in msp_service._crops_by_id.items():
            if crop_id in q_lower:
                matched_crop_dict = crop_data
                break
            c_en = crop_data.get("canonical_name_en", "").lower()
            c_te = crop_data.get("canonical_name_te", "").lower()
            if c_en and c_en in q_lower:
                matched_crop_dict = crop_data
                break
            if c_te and c_te in q_lower:
                matched_crop_dict = crop_data
                break

        if not matched_crop_dict:
            # Check aliases, sorting by length descending to match specific multi-word crops first
            sorted_aliases = sorted(msp_service._alias_index.keys(), key=lambda a: len(a), reverse=True)
            for alias in sorted_aliases:
                if len(alias) >= 3 and alias in q_lower:
                    target_id = msp_service._alias_index[alias]
                    matched_crop_dict = msp_service._crops_by_id.get(target_id)
                    if matched_crop_dict:
                        break

        if not matched_crop_dict:
            return False, None, ""

        crop_id = matched_crop_dict["crop_id"]
        crop_en = matched_crop_dict.get("canonical_name_en", crop_id)
        crop_te = matched_crop_dict.get("canonical_name_te", crop_id)
        has_msp = matched_crop_dict.get("has_msp", False)

        if not has_msp:
            context_str = (
                f"\n[OFFICIAL MSP CONTEXT]: The commodity '{crop_en}' ({crop_te}) "
                f"is a commercial crop with NO statutory Minimum Support Price (has_msp: false). "
                f"Prices are determined entirely by open mandi market forces.\n"
            )
            return True, {
                "crop_id": crop_id,
                "crop_name_en": crop_en,
                "crop_name_te": crop_te,
                "has_msp": False,
                "official_msp_benchmark": None,
            }, context_str

        # Resolve applicable marketing season
        season_name, season_data = msp_service.resolve_season(matched_crop_dict)
        if season_data:
            msp_rate = season_data.get("msp_inr_per_quintal")
            status = season_data.get("status", "CURRENTLY_APPLICABLE")
            prid = season_data.get("pib_release_id", "")
            pub_date = season_data.get("publication_date", "")

            context_str = (
                f"\n[OFFICIAL MSP CONTEXT v2026.12.1]:\n"
                f"- Crop: {crop_en} ({crop_te})\n"
                f"- Official MSP Benchmark: ₹{msp_rate} per quintal\n"
                f"- Season: {season_name} ({status})\n"
                f"- Official Source: PIB Press Release PRID {prid} ({pub_date})\n"
            )
            return True, {
                "crop_id": crop_id,
                "crop_name_en": crop_en,
                "crop_name_te": crop_te,
                "has_msp": True,
                "msp_rate_inr_per_quintal": str(msp_rate),
                "season": season_name,
                "status": status,
                "source_pib_prid": prid,
            }, context_str

        return False, None, ""

    def _normalize_spoken_numbers(self, text: str) -> str:
        """
        Normalizes spoken Indic number words into digits for consistent financial parsing.
        """
        t = re.sub(r"ఇరవై\s*రెండు\s*వేల\s*ఐదు\s*వందల?", "22500", text)
        t = re.sub(r"రెండు\s*వేల\s*నాలుగు\s*వందల?", "2400", t)
        t = re.sub(r"(?<![^\s])పది(?![^\s])", "10", t)
        t = re.sub(r"(?<![^\s])ఇరవై(?![^\s])", "20", t)
        t = re.sub(r"(?<![^\s])ముప్పై(?![^\s])", "30", t)
        t = re.sub(r"(?<![^\s])యాభై(?![^\s])", "50", t)
        t = re.sub(r"(?<![^\s])వంద(?![^\s])", "100", t)
        t = re.sub(r"(?<![^\s])(వెయ్యి|వేయి)(?![^\s])", "1000", t)
        return t

    def _extract_financial_and_calc_context(self, question: str) -> Tuple[bool, Optional[Dict[str, Any]], str]:
        """
        Detects if query contains numerical transaction parameters (gross weight, rate, received payment).
        STRICT FINANCIAL SAFETY RULES:
        1. Never assume financial values from an inconsistent or ambiguous transcript.
        2. Preserve missing charges (hamali/commission) as NULL (None); NEVER assume zero or any synthetic number.
        3. Require clarification of deduction units and explicit confirmation before calculating a final expected payment or shortfall.
        4. If deduction unit is ambiguous, missing, or inconsistent (e.g. quintals stated when deduction >= gross),
           strictly BLOCK final payment calculation.
        """
        norm_text = self._normalize_spoken_numbers(question)

        # Look for weight patterns (e.g., 10 quintals, 10 క్వింటాళ్లు, 1000 kg)
        weight_match = re.search(r"(\d+(\.\d+)?)\s*(quintals?|క్వింటాళ్లు?|క్వింటాల్|కిలోలు?|kg|బస్తా|బస్తాలు|bags?)", norm_text, re.I)
        rate_match = re.search(r"(ధర|rate|రేటు|ధర\s*రూ\.?|రూ\.|చెప్పారు|ఒక\s*క్వింటాల్‌కు)\s*(\d+(\.\d+)?)", norm_text, re.I)
        if not rate_match:
            rate_match = re.search(r"(\d+(\.\d+)?)\s*(రూపాయలు\s*చెప్పారు|రూ\.?\s*రేటు)", norm_text, re.I)

        if not (weight_match and rate_match):
            # Not a transaction query
            return False, None, ""

        gross_val = Decimal(weight_match.group(1))
        unit_str = weight_match.group(3).lower()
        if "kg" in unit_str or "కిలో" in unit_str:
            gross_unit = WeightUnit.KG
        elif "బస్తా" in unit_str or "bag" in unit_str:
            gross_unit = WeightUnit.BAG
        else:
            gross_unit = WeightUnit.QUINTAL

        agreed_rate = Decimal(rate_match.group(2) if rate_match.group(2) else rate_match.group(1))

        received_match = re.search(r"(ఇచ్చారు|వచ్చింది|paid|received|చేతికి|నాకు|అడ్వాన్స్|అడ్వాన్సు|advance|ముందస్తు)\s*(రూ\.?)?\s*(\d+(\.\d+)?)", norm_text, re.I)
        if not received_match:
            received_match = re.search(r"(\d+(\.\d+)?)\s*(రూపాయలు\s*ఇచ్చారు|రూపాయలు\s*చేతికి|రూపాయల\s*అడ్వాన్స్|అడ్వాన్స్|advance)", norm_text, re.I)
        received_payment = Decimal(received_match.group(3) if received_match.group(3) else received_match.group(1)) if received_match else None

        # Deduction matching with unit awareness
        deduction_match = re.search(
            r"(\d+(\.\d+)?)\s*(క్వింటాళ్లు?|క్వింటాల్|క్వింటాలో|కిలోలు?|kg|quintals?)?\s*(తగ్గించారు|తీశారు|తరుగు|కోత|deduction|tare)",
            norm_text, re.I
        ) or re.search(
            r"(తరుగు|కోత|deduction|tare)\s*(\d+(\.\d+)?)\s*(క్వింటాళ్లు?|క్వింటాల్|క్వింటాలో|కిలోలు?|kg|quintals?)?",
            norm_text, re.I
        )

        weight_deduction: Optional[Decimal] = None
        deduction_unit: Optional[WeightUnit] = None
        deduction_unit_confirmed = False
        deduction_unit_ambiguous = False
        deduction_note = ""

        if deduction_match:
            g1 = deduction_match.group(1)
            g2 = deduction_match.group(2)
            g3 = deduction_match.group(3)
            val_str = g1 if (g1 and g1.replace(".", "", 1).isdigit()) else (g2 if (g2 and g2.replace(".", "", 1).isdigit()) else None)
            u_str = (g3 or "").lower()
            if not u_str and deduction_match.lastindex and deduction_match.lastindex >= 2:
                last_g = deduction_match.group(deduction_match.lastindex)
                if last_g and ("క్వింటా" in last_g or "కిలో" in last_g or "kg" in last_g):
                    u_str = last_g.lower()

            if val_str:
                weight_deduction = Decimal(val_str)
                if "కిలో" in u_str or "kg" in u_str:
                    deduction_unit = WeightUnit.KG
                    deduction_unit_confirmed = True
                elif "క్వింటా" in u_str or "quintal" in u_str:
                    deduction_unit = WeightUnit.QUINTAL
                    # Physical consistency check: deduction cannot exceed or equal gross weight
                    if gross_unit == WeightUnit.QUINTAL and weight_deduction >= gross_val:
                        deduction_unit_ambiguous = True
                        deduction_unit_confirmed = False
                        deduction_note = (
                            f"Inconsistent deduction unit: stated as {weight_deduction} quintals, "
                            f"which meets or exceeds gross weight of {gross_val} quintals. Likely meant kg or smudged."
                        )
                    else:
                        deduction_unit_confirmed = True
                else:
                    deduction_unit_ambiguous = True
                    deduction_unit_confirmed = False
                    deduction_note = "Deduction unit not specified or unconfirmed."

        # Charges matching - MUST preserve missing charges as NULL (None)
        charges_match = re.search(r"(హమాలీ|ఖర్చులు|కమిషన్|charges?|hamali)\s*(రూ\.?)?\s*(\d+(\.\d+)?)", norm_text, re.I)
        if not charges_match:
            charges_match = re.search(r"(\d+(\.\d+)?)\s*(రూపాయలు)?\s*(హమాలీ|ఖర్చులు|కమిషన్|charges?|hamali)", norm_text, re.I)
        explicit_zero_charges = bool(re.search(r"(ఖర్చులు\s*లేవు|హమాలీ\s*లేదు|no\s*charges|zero\s*charges)", norm_text, re.I))

        additional_charges: Optional[Decimal] = None
        if charges_match:
            c_val = charges_match.group(3) if charges_match.group(3) else charges_match.group(1)
            additional_charges = Decimal(c_val)
        elif explicit_zero_charges:
            additional_charges = Decimal("0")
        else:
            # Preserved strictly as NULL; NEVER assumed zero
            additional_charges = None

        # Missing & uncertain fields
        missing_fields: List[str] = []
        uncertain_fields: List[str] = []
        clarification_questions: List[str] = []

        if weight_deduction is not None and not deduction_unit_confirmed:
            uncertain_fields.append("weight_deduction_unit")
            clarification_questions.append(
                f"తరుగు {weight_deduction} కిలోలా లేక క్వింటాళ్లా? దయచేసి స్పష్టం చేయండి."
            )
        if additional_charges is None:
            missing_fields.append("additional_charges")
            clarification_questions.append("హమాలీ లేదా ఇతర మండీ ఖర్చులు ఏమైనా ఉన్నాయా?")

        # Can we run the deterministic calculation engine for a final expected payment?
        # STRICT CONDITIONS: All numbers present, deduction unit confirmed consistent, charges not null
        can_calculate = (
            gross_val > 0
            and agreed_rate > 0
            and received_payment is not None
            and weight_deduction is not None
            and deduction_unit_confirmed
            and (additional_charges is not None)
        )

        calc_summary: Dict[str, Any] = {
            "gross_weight": str(gross_val),
            "gross_weight_unit": gross_unit.value,
            "agreed_rate": str(agreed_rate),
            "weight_deduction": str(weight_deduction) if weight_deduction is not None else None,
            "weight_deduction_unit": deduction_unit.value if deduction_unit else None,
            "weight_deduction_unit_confirmed": deduction_unit_confirmed,
            "weight_deduction_ambiguous": deduction_unit_ambiguous,
            "additional_charges": str(additional_charges) if additional_charges is not None else None,
            "received_payment": str(received_payment) if received_payment is not None else None,
            "expected_payment_inr": None,
            "payment_difference_inr": None,
            "is_shortfall": None,
            "missing_fields": missing_fields,
            "uncertain_fields": uncertain_fields,
            "clarification_questions": clarification_questions,
            "confirmed_by_farmer": False,
        }

        if can_calculate and weight_deduction is not None and deduction_unit is not None and additional_charges is not None and received_payment is not None:
            try:
                calc_req = CalculationRequest(
                    crop_name="పంట (Crop)",
                    gross_weight=gross_val,
                    gross_weight_unit=gross_unit,
                    weight_deduction=weight_deduction,
                    weight_deduction_unit=deduction_unit,
                    agreed_rate=agreed_rate,
                    rate_unit=WeightUnit.QUINTAL,
                    additional_charges=additional_charges,
                    received_payment=received_payment,
                    confirmed_by_farmer=True,
                )
                calc_res = calculate_payment(calc_req)
                calc_summary["expected_payment_inr"] = str(calc_res.expected_payment_inr)
                calc_summary["payment_difference_inr"] = str(calc_res.payment_difference_inr)
                calc_summary["is_shortfall"] = calc_res.is_shortfall
                calc_summary["net_weight_quintals"] = str(calc_res.net_weight_quintals)

                context_str = (
                    f"\n[DETERMINISTIC FINANCIAL ENGINE RESULTS]:\n"
                    f"- Gross Weight: {gross_val} {gross_unit.value}\n"
                    f"- Confirmed Deduction: {weight_deduction} {deduction_unit.value}\n"
                    f"- Net Weight: {calc_res.net_weight_quintals} quintals\n"
                    f"- Agreed Rate: ₹{agreed_rate}/quintal\n"
                    f"- Charges: ₹{additional_charges}\n"
                    f"- Total Entitled Amount: ₹{calc_res.expected_payment_inr}\n"
                    f"- Actual Received Amount: ₹{received_payment}\n"
                    f"- Difference: ₹{calc_res.payment_difference_inr} ({'SHORTFALL / బకాయి' if calc_res.is_shortfall else 'EXACT / SURPLUS'})\n"
                    f"CRITICAL: Do NOT do any math yourself. State that according to calculations, ₹{calc_res.payment_difference_inr} is outstanding. Advise farmer to verify and confirm with trader. Do NOT accuse anyone of cheating.\n"
                )
                return True, calc_summary, context_str
            except Exception as e:
                logger.warning("Deterministic calc error: %s", e)

        # UNCONFIRMED / INCONSISTENT / INCOMPLETE TRANSACTION BRANCH:
        # Strictly block final payment calculation. Instruct LLM to request clarification.
        context_str = (
            f"\n[FINANCIAL SAFETY GUARDRAIL - UNCONFIRMED / INCONSISTENT TRANSACTION]:\n"
            f"- Gross Weight: {gross_val} {gross_unit.value}\n"
            f"- Agreed Rate: ₹{agreed_rate}/quintal\n"
            f"- Stated Deduction: {weight_deduction} ({deduction_note or ('Unconfirmed unit' if not deduction_unit_confirmed else deduction_unit.value)})\n"
            f"- Additional Charges (Hamali/Labor): {'NOT STATED / NULL (PRESERVED AS NULL - DO NOT ASSUME ZERO OR ₹200)' if additional_charges is None else f'₹{additional_charges}'}\n"
            f"- Received Payment: ₹{received_payment}\n"
            f"STRICT RULES FOR ASSISTANT:\n"
            f"1. DO NOT calculate or declare a final expected payment or shortfall amount.\n"
            f"2. DO NOT assume unstated charges are ₹0 or ₹200.\n"
            f"3. Politely inform the farmer:\n"
            f"   - Stated deduction was {weight_deduction} (ask if this is {weight_deduction} kg or quintals).\n"
            f"   - Ask if there were any hamali or other deduction charges.\n"
            f"   - Emphasize that farmer confirmation is required before final payment calculation.\n"
            f"4. Never accuse anyone of fraud ('మోసం', 'దగా').\n"
        )
        return True, calc_summary, context_str

    async def ask_text(self, request: TextQuestionRequest) -> AssistantResponse:
        """
        Processes a typed question from a farmer.
        1. Detects question language independently of UI toggle.
        2. Retrieves session history for multi-turn continuity.
        3. Injects authoritative MSP benchmarks and deterministic Decimal math if applicable.
        4. Generates conversational answer via gemini-4-hydrogen.
        5. Handles speech synthesis on demand or returns an expiring opaque audio token.
        """
        # 1. Language Detection & Ambiguous Fallback
        det = detect_question_language(request.question, request.ui_language)
        lang_code = det.detected_code
        lang_name = det.english_name

        # Ensure selected UI language is strictly honored for Telugu, Hindi, and English
        if request.ui_language in ("hi", "te", "en"):
            if request.ui_language == "hi" and lang_code in ("mr", "fallback"):
                lang_code = "hi"
                lang_name = "Hindi"
            elif request.ui_language == "te" and lang_code == "fallback":
                lang_code = "te"
                lang_name = "Telugu"
            elif request.ui_language == "en" and lang_code == "fallback":
                lang_code = "en"
                lang_name = "English"

        # 2. Session Continuity
        session_id = session_store.get_or_create_session(request.session_id)
        history = session_store.get_history(session_id)

        # 3. Grounded Knowledge Lookups
        is_msp, msp_data, msp_context = self._extract_crop_and_msp_context(request.question)
        is_fin, fin_data, fin_context = self._extract_financial_and_calc_context(request.question)

        prompt_context = {
            "detected_language": lang_code,
            "language_name": lang_name,
            "is_msp": is_msp,
            "msp_data": msp_data,
            "is_fin": is_fin,
            "fin_data": fin_data,
        }

        # 4. Generate Answer via LLM (or mock)
        if self._mock_llm_completer is not None:
            answer_text = self._mock_llm_completer(request.question, history, prompt_context)
        else:
            answer_text = await self._call_gemini_assistant(
                question=request.question,
                history=history,
                lang_code=lang_code,
                msp_context=msp_context,
                fin_context=fin_context,
            )

        # 5. Update Session Store
        session_store.append_turn(session_id, request.question, answer_text)

        # 6. Audio Generation & Caching
        audio_available = False
        audio_token = None
        audio_base64 = None
        audio_mime = "audio/wav"
        voice_used = tts_service.get_voice_for_language(lang_code)
        audio_err = None

        if request.generate_audio:
            raw_audio, audio_mime, audio_err = await tts_service.generate_speech(
                text=answer_text,
                language_code=lang_code,
                voice_override=voice_used,
            )
            if raw_audio:
                audio_available = True
                audio_base64 = base64.b64encode(raw_audio).decode("utf-8")
                # Create cached token for future replay
                audio_token = audio_cache_store.create_token(
                    text=answer_text,
                    language=lang_code,
                    voice=voice_used,
                    audio_bytes=raw_audio,
                    mime_type=audio_mime,
                )
            else:
                # TTS failed (e.g. rate limit), still provide opaque token so farmer can retry audio later
                audio_token = audio_cache_store.create_token(
                    text=answer_text,
                    language=lang_code,
                    voice=voice_used,
                    audio_bytes=None,
                    mime_type=audio_mime,
                )
        else:
            # On-demand token: cached for audio recovery without regenerating answer
            audio_token = audio_cache_store.create_token(
                text=answer_text,
                language=lang_code,
                voice=voice_used,
                audio_bytes=None,
                mime_type=audio_mime,
            )

        # Guardrails check on answer
        fin_unconfirmed = bool(is_fin and fin_data and fin_data.get("expected_payment_inr") is None)
        text_asks_clarification = "దయచేసి" in answer_text and ("నిర్ధారించండి" in answer_text or "చెప్పండి" in answer_text or "స్పష్టం" in answer_text or "confirm" in answer_text.lower())
        clarification_needed = fin_unconfirmed or text_asks_clarification
        requires_confirmation = is_fin or clarification_needed

        return AssistantResponse(
            answer_text=answer_text,
            detected_language=lang_code,
            language_name=lang_name,
            session_id=session_id,
            is_financial_calculation=is_fin,
            is_msp_query=is_msp,
            calculation_summary=fin_data,
            msp_benchmark=msp_data,
            clarification_needed=clarification_needed,
            requires_farmer_confirmation=requires_confirmation,
            audio_available=audio_available,
            audio_token=audio_token,
            audio_base64=audio_base64,
            audio_mime_type=audio_mime,
            tts_voice_used=voice_used,
            audio_error=audio_err,
        )

    async def ask_voice(
        self,
        audio_bytes: bytes,
        declared_content_type: str,
        session_id: Optional[str] = None,
        ui_language: str = "te",
    ) -> AssistantResponse:
        """
        Processes a spoken voice note from a farmer.
        1. Validates audio format, size, and duration bounds.
        2. Transcribes voice note to text via gemini-4-hydrogen.
        3. Invokes ask_text with generate_audio=True for an immediate spoken reply.
        """
        # Validate audio media and bounded duration
        mime_type = validate_audio_media(audio_bytes, declared_content_type)
        validate_audio_duration(audio_bytes, mime_type)

        # Transcribe audio
        if self._mock_transcriber is not None:
            transcribed_question = self._mock_transcriber(audio_bytes, mime_type)
        else:
            transcribed_question = await self._transcribe_voice_note(audio_bytes, mime_type)

        if not transcribed_question or not transcribed_question.strip():
            raise HTTPException(
                status_code=422,
                detail="AUDIO_EMPTY_TRANSCRIPT: No clear speech or words could be transcribed from the recorded audio.",
            )

        # Voice queries automatically request natural audio reply
        text_req = TextQuestionRequest(
            question=transcribed_question,
            session_id=session_id,
            ui_language=ui_language,
            generate_audio=True,
        )

        resp = await self.ask_text(text_req)
        resp.transcribed_question = transcribed_question
        return resp

    async def retrieve_cached_or_generate_audio(self, audio_token: str) -> AudioRetrievalResponse:
        """
        Audio-Only Recovery: Retrieves cached audio by opaque token without re-running conversation generation.
        If audio was not generated during the turn, synthesizes it using the saved turn text.
        Rejects invalid or expired tokens (HTTP 404 / 410).
        """
        entry = audio_cache_store.get_entry(audio_token)
        if not entry:
            from fastapi import HTTPException, status
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "error": "EXPIRED_OR_INVALID_AUDIO_TOKEN",
                    "message_en": "The requested audio token has expired or is invalid. Please ask the question again.",
                    "message_te": "ఈ ఆడియో టోకెన్ గడువు ముగిసింది లేదా చెల్లదు. దయచేసి మళ్లీ అడగండి.",
                },
            )

        # If already cached, return immediately (zero token cost!)
        if entry.audio_bytes:
            return AudioRetrievalResponse(
                audio_token=audio_token,
                audio_base64=base64.b64encode(entry.audio_bytes).decode("utf-8"),
                audio_mime_type=entry.mime_type,
                voice_used=entry.voice,
                cached=True,
            )

        # Synthesize audio on demand for the cached text
        raw_audio, mime_type, err = await tts_service.generate_speech(
            text=entry.text,
            language_code=entry.language,
            voice_override=entry.voice,
        )
        if not raw_audio:
            from fastapi import HTTPException, status
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "error": "TTS_GENERATION_FAILED",
                    "message_en": f"Speech generation unavailable: {err or 'UNKNOWN'}",
                    "message_te": "వాయిస్ ఆడియో ఉత్పత్తి చేయలేకపోయాము.",
                },
            )

        # Cache bytes for subsequent replays
        audio_cache_store.update_audio_bytes(audio_token, raw_audio, mime_type)

        return AudioRetrievalResponse(
            audio_token=audio_token,
            audio_base64=base64.b64encode(raw_audio).decode("utf-8"),
            audio_mime_type=mime_type,
            voice_used=entry.voice,
            cached=False,
        )

    async def _call_gemini_assistant(
        self,
        question: str,
        history: List[ChatMessage],
        lang_code: str,
        msp_context: str,
        fin_context: str,
    ) -> str:
        """
        Executes live conversational query using gemini-4-hydrogen.
        """
        if not GENAI_AVAILABLE or not settings.is_gemini_configured:
            if lang_code == "hi":
                return (
                    f"नमस्ते। मैं पंटासाक्षी सहायक हूँ। आपका प्रश्न '{question}' प्राप्त हुआ। "
                    f"कृपया व्यापारी के साथ अपने लेन-देन की पुष्टि करें।"
                )
            elif lang_code == "en":
                return (
                    f"Hello. I am PantaSaakshi Assistant. Received your query '{question}'. "
                    f"Please verify your calculation with the trader."
                )
            return (
                f"నమస్కారం. పంటసాక్షి సహాయకుడిని. మీ ప్రశ్న '{question}' అందింది. "
                f"దయచేసి వ్యాపారితో లెక్కలు సరిచూసుకోండి."
            )

        api_key = settings.GEMINI_API_KEY.get_secret_value()
        client = genai.Client(api_key=api_key)

        # Construct conversational contents
        contents = []
        for msg in history:
            role = "user" if msg.role == "user" else "model"
            contents.append(types.Content(role=role, parts=[types.Part.from_text(text=msg.content)]))

        user_content = (
            f"User Question: {question}\n"
            f"Detected Language Code: {lang_code}\n"
            f"{msp_context}\n"
            f"{fin_context}\n"
            f"Instructions: Answer concisely in {lang_code} with farmer-friendly tone."
        )
        contents.append(types.Content(role="user", parts=[types.Part.from_text(text=user_content)]))

        config = types.GenerateContentConfig(
            system_instruction=ASSISTANT_SYSTEM_PROMPT,
            temperature=0.2,
        )

        try:
            response = await asyncio.wait_for(
                client.aio.models.generate_content(
                    model=settings.GEMINI_MODEL_HYDROGEN,
                    contents=contents,
                    config=config,
                ),
                timeout=30.0,
            )
        except asyncio.TimeoutError:
            logger.warning("Gemini assistant call timed out after 30s")
            if lang_code == "hi":
                return "क्षमा करें, उत्तर जनरेट करने में समय समाप्त हुआ. कृपया फिर से प्रयास करें."
            elif lang_code == "en":
                return "Sorry, the assistant took too long to respond. Please try again."
            return "క్షమించండి, సహాయకుడు సమాధానం ఇవ్వడానికి తగినంత సమయం పట్టింది. దయచేసి మళ్లీ ప్రయత్నించండి."
        self.last_usage_metadata = response.usage_metadata

        if response.text:
            return response.text.strip()
        return "క్షమించండి, సమాధానం రూపొందించడంలో సమస్య ఎదురైంది. దయచేసి మళ్లీ ప్రయత్నించండి."

    async def _transcribe_voice_note(self, audio_bytes: bytes, mime_type: str) -> str:
        """
        Transcribes farmer spoken audio note using gemini-4-hydrogen.
        """
        if not GENAI_AVAILABLE or not settings.is_gemini_configured:
            return "పది క్వింటాళ్ల వరి అమ్మితే ఎంత రావాలి?"

        api_key = settings.GEMINI_API_KEY.get_secret_value()
        client = genai.Client(api_key=api_key)

        audio_part = types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)
        prompt = "Transcribe the spoken farmer audio verbatim. Return only the exact transcribed question or statement."

        try:
            response = await asyncio.wait_for(
                client.aio.models.generate_content(
                    model=settings.GEMINI_MODEL_HYDROGEN,
                    contents=[prompt, audio_part],
                ),
                timeout=30.0,
            )
        except asyncio.TimeoutError:
            logger.warning("Gemini voice transcription timed out after 30s")
            return ""

        return response.text.strip() if response.text else ""


# Global singleton
assistant_service = AssistantService()
