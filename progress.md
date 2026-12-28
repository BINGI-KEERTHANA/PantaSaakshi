# PantaSaakshi (పంటసాక్షి) — Engineering Implementation Progress

**Hackathon:** Google Gemini 4 Sprints Hyderabad  
**Last Updated:** December 28, 2026, 12:45 PM IST  
**Current Phase:** Phase 1 (Multilingual Evaluation & Integration Benchmarking) — Mocked Complete, Awaiting Live Approval ⏸️  

---

## 📅 Roadmap Overview (~36 Hours)

| Phase | Description | Status | Target Completion |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Workspace Setup, Account Verification & Scaffold | **COMPLETED** ✅ | Dec 28, 2:00 PM |
| **Phase 1** | Multilingual Benchmarking, Gemini Model Selection & TTS Verification | **MOCKED READY / AWAITING LIVE APPROVAL** ⏸️ | Dec 28, 5:00 PM |
| **Phase 2** | Deterministic Financial Engine & Official MSP Dataset | Pending ⏸️ | Dec 28, 8:00 PM |
| **Phase 3** | FastAPI Backend, Multimodal Extraction & Security | Pending ⏸️ | Dec 29, 1:00 AM |
| **Phase 4** | Multilingual Conversational Chatbot & Reliable Audio Pipeline | Pending ⏸️ | Dec 29, 5:00 AM |
| **Phase 5** | Mobile-First Multilingual React Frontend & HITL UX | Pending ⏸️ | Dec 29, 1:00 PM |
| **Phase 6** | Docker, Cloud Run, Secret Manager & Live Deployment | Pending ⏸️ | Dec 29, 6:00 PM |
| **Phase 7** | Controlled Load Testing, Final Polish & Submission | Pending ⏸️ | Dec 29, 10:00 PM |

---

## 🔍 Phase 1 Implementation Progress

### 1. Refined Guardrails (Phase 0 Corrections)
- [x] **Strict Farmer Confirmation Gate:** Updated `CalculationRequest` and `calculate_payment` to strictly prevent final payment calculations if `confirmed_by_farmer` is `False`.
- [x] **Intermediate Decimal Precision:** Preserved full `Decimal` precision throughout all intermediate conversions (`raw_net_kg`, `raw_gross_amount`, `raw_charges`), applying `ROUND_HALF_UP` quantization (`0.01` INR) strictly at final monetary outputs.
- [x] **Single Shared Calculation Engine:** Verified deterministic calculation across all crop name languages (Telugu, Hindi, Tamil, Kannada, English) using Python `Decimal`.

### 2. Scalable Multilingual Architecture (22 Scheduled Languages + English)
- [x] **Centralized Language Registry:** Implemented in `backend/app/core/languages.py` and `frontend/src/locales/registry.ts`:
  - Covers all 22 Eighth Schedule languages + English (23 total).
  - Categorized into **Tier 1 Initial Release (12 Priority Languages):** Telugu (Default), English, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, Assamese.
  - Categorized into **Tier 2 Planned Expansion (11 Languages):** Sanskrit, Urdu, Maithili, Santali, Kashmiri, Nepali, Sindhi, Konkani, Dogri, Manipuri, Bodo.
  - Explicitly documents native names, UI support, voice input support, TTS support, and graceful fallbacks for Tier 2 languages (never claiming unverified support).
- [x] **Automatic Question-Language Detection:** Implemented in `backend/app/services/language_detector.py`:
  - Unicode Indic script detection for all major regional writing systems (Telugu, Devanagari, Tamil, Kannada, Malayalam, Gujarati, Gurmukhi, Bengali/Assamese, Odia, Perso-Arabic).
  - Disambiguation logic between Hindi and Marathi in Devanagari script.
  - Transliterated / Romanized code-mixed farmer speech analysis (Telugish, Hinglish, Tanglish, etc.).
  - Default fallback safely anchored to Telugu (`te`).
- [x] **Exposed API Endpoint:** Added `GET /api/languages` with `priority_only` filter parameter.

### 3. Candidate Models Evaluation & Comparative Specification
- [x] Evaluated candidate models across extraction accuracy, structured output reliability, latency profile, and token efficiency in `docs/model-benchmark.md`:
  - **Gemini Helium (`gemini-helium` / `gemini-2.5-flash-lite`):** High-throughput, token-efficient routing & lightweight chat.
  - **Gemini 4 Hydrogen (`gemini-4-hydrogen` / `gemini-2.5-flash`):** Primary workhorse for multimodal receipt OCR and multilingual audio extraction.
  - **Gemini 4 Neon (`gemini-4-neon` / `gemini-2.5-pro`):** Deep reasoning fallback for low-confidence, torn, or heavily stained receipts.
  - **Gemini 3.8 Flash-Lite TTS (`gemini-3.8-flash-lite`, voice `Kore`):** Calibrated for calm, friendly Indic audio synthesis.
- [x] Configured backend identifiers in `backend/app/core/config.py`.
- [x] Kept all API keys backend-only in `.env` with strict 600 permissions.

### 4. Benchmarking Suite (`docs/model-benchmark.md`)
- [x] Designed 8 focused test cases in `backend/app/services/benchmark_suite.py`:
  - TC-01: Telugu numerical accuracy (10 vs 100).
  - TC-02: Telugu numerical accuracy (100 vs 1000 & hamali).
  - TC-03: Mixed weight units (bags, explicit unit weight, tare).
  - TC-04: Missing financial info (ensuring zero is never guessed).
  - TC-05: Unclear/smudged handwritten slip values (low confidence flag).
  - TC-06: Telugu conversational farmer assistance (₹820 shortfall, objective tone).
  - TC-07: Friendly Telugu audio generation (Kore voice config).
  - TC-08: Multilingual extraction (Hindi Mandi slip).
- [x] Executed mocked suite (`tests/test_benchmark_suite.py`): 100% pass rate.
- [x] Formulated live benchmark plan with exactly **8 to 9 total API calls** (< 2,500 tokens).
- [x] **PAUSED** before executing live API calls, awaiting user approval.
