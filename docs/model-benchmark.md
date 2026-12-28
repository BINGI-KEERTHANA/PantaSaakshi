# PantaSaakshi (పంటసాక్షి) — Gemini Model Selection & Benchmarking Report

**Event:** Google Gemini 4 Sprints Hyderabad  
**Phase:** Phase 1 (Model Selection & Multilingual Integration Benchmarking)  
**Date:** December 28, 2026  
**Status:** Pre-Benchmark Verification Complete; Test Assets & API Key Required for Live Run  

---

## 1. Candidate Models & Comparative Evaluation Matrix

In accordance with Phase 1 instructions, all unsupported aliases to legacy/2.5 models have been removed. All unmeasured performance and latency figures are strictly marked as **[Unverified - Pending Live Benchmark]**.

| Model Candidate | Model Identifier | Intended Role in PantaSaakshi | Multimodal OCR & Handwriting Capability | Structured JSON Reliability | Latency Profile | Token Usage / Efficiency | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Gemini Helium** | `gemini-helium` | Fast language routing, lightweight conversational assistance | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | Candidate |
| **Gemini 4 Hydrogen** | `gemini-4-hydrogen` | Primary workhorse: Multimodal receipt extraction, Indic voice understanding | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | Primary Candidate |
| **Gemini 4 Neon** | `gemini-4-neon` | Escalation fallback: Complex visual reasoning on torn/smudged slips | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | High-Reasoning Candidate |
| **Gemini 3.8 Flash-Lite TTS** | `gemini-3.8-flash-lite-tts` | Spoken farmer audio generation (`voice="Kore"`) | N/A (Audio Generation) | N/A | [Unverified - Pending Live Benchmark] | [Unverified - Pending Live Benchmark] | Voice Candidate (Exact ID to confirm via discovery) |

*Note: Discovery will verify exact model ID availability (`gemini-3.8-flash-lite-tts` vs `gemini-3.8-flash-lite`) using the assigned hackathon account.*

---

## 2. Guardrails & Architecture Status

1. **Deterministic Calculation Integrity:**
   - Single shared calculation engine implemented in Python `Decimal` (`ROUND_HALF_UP`, 0.01 INR precision).
   - The LLM **never** performs final financial arithmetic.
   - Missing or ambiguous financial values are **never** silently defaulted to zero.
2. **Farmer Confirmation Gate:**
   - Explicit confirmation gate strictly prevents payment calculations unless `confirmed_by_farmer=True`.
3. **Ambiguous Language Fallback:**
   - Automatic language detection inspects Indic scripts and transliterated lexicons.
   - If ambiguous or unclassified, detection falls back to the **selected UI language**, with **Telugu (`te`) as the ultimate default**.
4. **Language Capability Classification:**
   - **Tested (3 languages):** Telugu (`te`), English (`en`), Hindi (`hi`) — verified with test suites, mock cases, and shared math.
   - **Implemented (9 languages):** Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Marathi (`mr`), Bengali (`bn`), Gujarati (`gu`), Punjabi (`pa`), Odia (`or`), Assamese (`as`) — UI/registry wired, detection rules in place.
   - **Registered Only (11 languages):** Sanskrit, Urdu, Maithili, Santali, Kashmiri, Nepali, Sindhi, Konkani, Dogri, Manipuri, Bodo — 8th Schedule languages registered with documented fallbacks; unverified.

---

## 3. Strict 9-Request Live Benchmark Protocol

Execution is capped at a strict maximum of **9 API requests** total (including discovery and pagination). Automatic retries and model fallbacks are strictly disabled:

| Request # | Phase / Operation | Target Model | Test Asset / Payload | Evaluation Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **Req 1** | Model Discovery | `client.models.list()` | 1 discovery call (no pagination or single page) | Confirm exact availability of `gemini-helium`, `gemini-4-hydrogen`, `gemini-4-neon`, and `gemini-3.8-flash-lite-tts`. |
| **Req 2** | Audio Extraction | `gemini-helium` | Actual Telugu Audio Sample (`audio/wav` or `audio/mp3`) | Field extraction accuracy (crop, weights, rate, hamali), confidence scoring, JSON validity, actual latency & token usage. |
| **Req 3** | Audio Extraction | `gemini-4-hydrogen` | Identical Telugu Audio Sample | Field extraction accuracy, numerical distinction (10 vs 100), latency & tokens. |
| **Req 4** | Audio Extraction | `gemini-4-neon` | Identical Telugu Audio Sample | Voice parsing depth, accuracy under dialect/noise, latency & tokens. |
| **Req 5** | Receipt Extraction | `gemini-helium` | Actual Handwritten Mandi Receipt Image | OCR extraction of handwritten numbers/Telugu text, missing field detection, latency & tokens. |
| **Req 6** | Receipt Extraction | `gemini-4-hydrogen` | Identical Handwritten Receipt Image | Multimodal OCR precision, adherence to `response_schema`, latency & tokens. |
| **Req 7** | Receipt Extraction | `gemini-4-neon` | Identical Handwritten Receipt Image | Visual reasoning on smudges/folds, uncertainty flagging, latency & tokens. |
| **Req 8** | Voice Generation (TTS) | `gemini-3.8-flash-lite-tts` | Spoken payment summary text (`voice="Kore"`) | Playable audio byte generation, audio format validity, latency. |
| **Req 9** | Conversational Assistant | Selected Winner (`gemini-4-hydrogen`) | Code-mixed farmer query on ₹820 shortfall | Respectful, objective tone, zero fraud accusations, grounded in transaction data. |

### Strict Failure & Budget Bounds
- **Maximum Requests Allowed:** Exactly 9 requests.
- **Retry Policy:** Zero automatic retries on HTTP `429` (Rate Limit) or `503`. Benchmark halts immediately on error.
- **Authentication:** Immediate halt on HTTP `401`/`403` auth errors.
- **Key Safety:** Backend-only via `.env`, never printed or logged.
- **No Text Substitutions:** Text-only prompts must **not** be substituted for the actual Telugu audio sample or actual handwritten receipt image.

---

## 4. Prerequisite Assets Check

| Prerequisite | Required Location | Current Status | Action Needed |
| :--- | :--- | :--- | :--- |
| **Backend API Key** | `.env` (`GEMINI_API_KEY=...`) | **Missing / Empty** | User to add valid hackathon key to `.env` |
| **Actual Telugu Audio Sample** | `data/benchmark/telugu_sample.wav` | **Missing** | User to provide audio file or instruct staging |
| **Actual Handwritten Receipt Image** | `data/benchmark/handwritten_receipt.jpg` | **Missing** | User to provide slip image or instruct staging |

*Per instructions: "Do not substitute text-only prompts for actual audio or receipt image testing. If test assets are missing, stop and request them."*
