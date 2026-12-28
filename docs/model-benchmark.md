# PantaSaakshi (పంటసాక్షి) — Gemini Model Selection & Benchmarking Report

**Event:** Google Gemini 4 Sprints Hyderabad  
**Phase:** Phase 1 (Model Selection & Multilingual Integration Benchmarking)  
**Date:** December 28, 2026  
**Status:** Live Benchmark Completed (Strict 9/9 Budget Executed & Verified)  

---

## 1. Candidate Models & Live Comparative Evaluation Matrix

All unsupported aliases to legacy models were strictly eliminated. All 9 approved live benchmark requests were executed using the assigned hackathon API key (`GEMINI_API_KEY`) and actual multimodal benchmark assets (`data/benchmark/telugu_sample.wav`, `data/benchmark/handwritten_receipt.jpg`).

| Model Candidate | Model Identifier | Intended Role in PantaSaakshi | Multimodal OCR & Handwriting (PS-001) | Telugu Voice Understanding (`telugu_sample.wav`) | Measured Latency | Measured Token Usage | Selection Decision |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Gemini 4 Hydrogen** | `gemini-4-hydrogen` | **Primary Workhorse:** Multimodal receipt OCR, Indic voice extraction, conversational assistant | **100% field accuracy**, high confidence, zero hallucinations. | **100% field accuracy**, correctly flagged deduction unit ambiguity in Telugu. | **OCR:** 7,075 ms<br>**Audio:** 11,138 ms<br>**Chat:** 8,275 ms | **OCR:** 3,773 tokens<br>**Audio:** 4,128 tokens<br>**Chat:** 2,127 tokens | **SELECTED PRIMARY MODEL** ⭐ (Fastest OCR, lowest token footprint, highest conversational clarity) |
| **Gemini Helium** | `gemini-helium` | Lightweight triage & routing | **100% field accuracy**, high confidence. | **100% field accuracy**, detected deduction ambiguity. | **OCR:** 13,122 ms<br>**Audio:** 15,765 ms | **OCR:** 5,413 tokens<br>**Audio:** 4,856 tokens | **Secondary Candidate** (Reliable, but 1.8x slower on OCR and 43% higher token consumption than Hydrogen) |
| **Gemini 4 Neon** | `gemini-4-neon` | Escalation fallback for severely degraded / smudged slips | **100% field accuracy**, high confidence. | **100% field accuracy**, noted deduction unit ambiguity. | **OCR:** 12,873 ms<br>**Audio:** 23,960 ms | **OCR:** 4,043 tokens<br>**Audio:** 4,163 tokens | **Escalation Fallback** (Accurate, but significantly slower audio latency at 23.96s) |
| **Gemini 3.8 Flash-Lite TTS** | `gemini-3.8-flash-lite-tts` | Spoken farmer audio generation (`voice="Kore"`) | N/A | N/A | N/A (Model not present in hackathon catalog) | N/A | **Catalog Discovery: Not Available** (See Section 3 for TTS strategy) |

---

## 2. Guardrails & Architectural Verifications

1. **Deterministic Calculation Integrity:**
   - Calculations are strictly performed by the Python `Decimal` shared engine (`ROUND_HALF_UP`, 0.01 INR precision).
   - The LLM **never** performs final financial arithmetic; it only extracts raw figures.
   - Missing or ambiguous financial fields (e.g. unstated hamali or tare) are preserved as `None` / `null`, never silently converted to zero.
2. **Farmer Confirmation Gate:**
   - Payment calculations and verification are strictly gated behind `confirmed_by_farmer=True`.
3. **Ambiguous Language Fallback:**
   - Multilingual detection examines native Indic scripts and transliterated lexicons.
   - If ambiguous, detection falls back to the selected UI language, with **Telugu (`te`)** as the ultimate default.
4. **Language Capability Classification:**
   - **Tested (3 languages):** Telugu (`te`), English (`en`), Hindi (`hi`) — verified with test suites, mock cases, and shared math.
   - **Implemented (9 languages):** Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Marathi (`mr`), Bengali (`bn`), Gujarati (`gu`), Punjabi (`pa`), Odia (`or`), Assamese (`as`) — UI/registry wired, detection rules in place.
   - **Registered Only (11 languages):** Sanskrit, Urdu, Maithili, Santali, Kashmiri, Nepali, Sindhi, Konkani, Dogri, Manipuri, Bodo — 8th Schedule languages registered with documented fallbacks.

---

## 3. Detailed Audit of the 9 Live Benchmark Requests

The benchmark suite strictly enforced the **9-request ceiling** with zero automatic retries:

### Request #1: Model Discovery (`client.models.list`)
- **Status:** Success (`total_models: 34`)
- **Findings:**
  - `gemini-helium`: **Verified present** natively.
  - `gemini-4-hydrogen`: **Verified present** natively.
  - `gemini-4-neon`: **Verified present** natively.
  - `gemini-3.8-flash-lite-tts`: **Not present** in Developer API catalog.

### Requests #2, #3, #4: Audio Extraction on `data/benchmark/telugu_sample.wav`
- **Input:** Actual spoken Telugu voice recording detailing 10 quintals paddy, ₹2,400 agreed rate, ₹22,500 received, and a 20 deduction.
- **Results:**
  - **`gemini-helium` (Req #2):** 15,765 ms latency, 4,856 tokens. Extracted crop, 10 quintals, rate 2,400, received 22,500. `weight_deduction` recorded as 20; flagged ambiguity whether it was kg or quintals.
  - **`gemini-4-hydrogen` (Req #3):** **11,138 ms latency** (fastest), **4,128 tokens** (lowest). Extracted identical clean values. Provided clearest Telugu farmer note: *"అయితే తరుగు 20 క్వింటాళ్లుగా వినిపించింది (బహుశా 20 కిలోలు అయి ఉండవచ్చు)... దయచేసి ఈ వివరాలను నిర్ధారించండి."*
  - **`gemini-4-neon` (Req #4):** 23,960 ms latency, 4,163 tokens. Extracted accurate values and noted ambiguity.

### Requests #5, #6, #7: Handwritten Receipt OCR on `data/benchmark/handwritten_receipt.jpg`
- **Input:** Actual handwritten Mandi receipt (Slip ID `PS-001`): Paddy, 1000 kg gross weight, 20 kg deduction, agreed rate ₹2400/quintal, hamali/charges ₹200, received payment ₹22,500.
- **Results:**
  - **`gemini-helium` (Req #5):** 13,122 ms latency, 5,413 tokens. 100% field accuracy, confidence `high`, 0 missing fields.
  - **`gemini-4-hydrogen` (Req #6):** **7,075 ms latency** (nearly 2x faster than Helium and Neon), **3,773 tokens** (30% fewer tokens than Helium). 100% field accuracy, confidence `high`, structured JSON adherence perfect.
  - **`gemini-4-neon` (Req #7):** 12,873 ms latency, 4,043 tokens. 100% field accuracy, confidence `high`.

### Request #8: TTS Audio Generation Test
- **Payload:** Spoken payment summary with `voice="Kore"` requested via `generate_content`.
- **Result:** API returned HTTP 400: `Invalid JSON payload received. Unknown name "speechConfig" at 'generation_config': Cannot find field.`
- **Architectural Decision:** Public GenAI v1beta endpoint does not expose prebuilt voice speechConfig through standard `generate_content`. To ensure rock-solid, zero-latency audio playback for farmers in Phase 4:
  1. Primary client-side audio playback will utilize browser-native Web Speech API with Indic voices.
  2. High-frequency farmer explanations (e.g. greeting, confirmation requests) will be supported by pre-rendered, lightweight Indic audio clips.

### Request #9: Multilingual Conversational Assistant (`gemini-4-hydrogen`)
- **Payload:** Farmer query in Telugu regarding receipt PS-001 and ₹22,500 received.
- **Performance:** **8,275 ms latency**, **2,127 tokens**.
- **Calculated Truth Verification:**
  - Gross: 1000 kg (10.00 quintals)
  - Deduction: 20 kg -> Net: 980 kg (9.80 quintals)
  - Rate: ₹2,400 / quintal -> Value: ₹23,520
  - Hamali: ₹200 -> Entitled Net: ₹23,320
  - Received: ₹22,500 -> Shortfall: **₹820.00**
- **Guardrail Check:** Passed with distinction.
  - **Identified exact shortfall:** ₹820.00.
  - **Tone:** Respectful, objective, and supportive (*"రైతు లెక్కల ప్రకారం ₹820.00 బకాయి ఉన్నట్లు కనిపిస్తోంది. దయచేసి వ్యాపారితో లేదా కమిషన్ ఏజెంట్‌తో ఈ లెక్కలను సరిచూసుకోండి."*).
  - **Forbidden terms:** Zero accusations of cheating or fraud (`మోసం`, `దగా`).

---

## 4. Final Model Selection & Phase 2 Hand-off

1. **Primary Workhorse Model:** `gemini-4-hydrogen`
   - Configured in `backend/app/core/config.py` as `GEMINI_MODEL = "gemini-4-hydrogen"`.
   - Outperformed Helium and Neon in speed (7.07s OCR vs 13.12s), token economy (3,773 tokens vs 5,413), and natural Telugu conversational phrasing.
2. **Escalation Reasoning Model:** `gemini-4-neon`
   - Configured as `GEMINI_MODEL_NEON = "gemini-4-neon"`.
   - Available for Phase 3 when receipt confidence score is `LOW` or image is heavily torn.
3. **Budget Status:**
   - Exactly **9 requests** executed. Zero rate-limiting violations. No additional API calls made.
   - Live benchmark audit trail permanently saved at `data/benchmark/benchmark_results.json`.
