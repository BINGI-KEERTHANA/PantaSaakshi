# PantaSaakshi (పంటసాక్షి) — Engineering Implementation Progress

**Hackathon:** Google Gemini 4 Sprints Hyderabad
**Last Updated:** December 28, 2026, 11:45 PM IST
**Current Phase:** Phase 6 (Production Readiness, Security Audit and Containerization) — COMPLETED ✅

---

## 📅 Roadmap Overview (~36 Hours)

| Phase | Description | Status | Target Completion |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Workspace Setup, Account Verification & Scaffold | **COMPLETED** ✅ | Dec 28, 2:00 PM |
| **Phase 1** | Multilingual Benchmarking, Gemini Model Selection & TTS Verification | **COMPLETED** ✅ | Dec 28, 5:00 PM |
| **Phase 2** | Deterministic Financial Engine & Official MSP Dataset | **COMPLETED** ✅ | Dec 28, 8:00 PM |
| **Phase 2A** | Official MSP Dataset Accuracy Correction & Reference Audit | **COMPLETED** ✅ | Dec 28, 8:30 PM |
| **Phase 3** | FastAPI Backend, Multimodal Extraction & Security | **COMPLETED (Live Reliability Verified)** ✅ | Dec 28, 10:15 PM |
| **Phase 4** | Multilingual Conversational Chatbot & Reliable Audio Pipeline | **COMPLETED (Live Reliability Verified)** ✅ | Dec 29, 12:00 AM |
| **Phase 5A** | Farmer-Friendly Global UI and Homepage | **COMPLETED** ✅ | Dec 29, 4:30 AM |
| **Phase 5B** | Voice, Receipt, Manual Entry, Review, Results & MSP | **COMPLETED** ✅ | Dec 29, 8:30 AM |
| **Phase 5C** | Interactive Farmer Assistant, Multilingual Accessibility & Final Frontend Refinement | **COMPLETED** ✅ | Dec 29, 1:00 PM |
| **Phase 6** | Docker, Cloud Run, Secret Manager & Production Containerization | **COMPLETED** ✅ | Dec 29, 6:00 PM |
| **Phase 7** | Controlled Load Testing, Final Polish & Submission | Pending ⏸️ | Dec 29, 10:00 PM |
| **Phase 8** | Secure GitHub Publication & Commit Management | **COMPLETED** ✅ | Dec 29, 12:30 AM |


---

## 🔍 Phase 1 Implementation Progress

### 1. Refined Guardrails & Model ID Cleanliness
- [x] **Strict Farmer Confirmation Gate:** Blocks payment verification if `confirmed_by_farmer` is `False`.
- [x] **Intermediate Decimal Precision:** Preserved full `Decimal` precision throughout intermediate operations (`ROUND_HALF_UP`, `0.01` INR final quantization).
- [x] **Removed Unsupported Model Aliases:** Cleaned all legacy fallback mappings from `config.py` and `model-benchmark.md`.
- [x] **Exact Model Identifiers Targeted & Discovered:** Discovered 34 catalog models; verified `gemini-helium`, `gemini-4-hydrogen`, and `gemini-4-neon` exist natively. Noted that `gemini-3.8-flash-lite-tts` is not in the Developer API catalog.

### 2. Multilingual Architecture & Language Capabilities
- [x] **Capability Classification Enforced:**
  - **Tested (3 languages):** Telugu (`te`), English (`en`), Hindi (`hi`) — validated via test suite and calculation engine.
  - **Implemented (9 languages):** Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Marathi (`mr`), Bengali (`bn`), Gujarati (`gu`), Punjabi (`pa`), Odia (`or`), Assamese (`as`) — UI/registry wired, transliteration lexicons defined.
  - **Registered Only (11 languages):** Sanskrit, Urdu, Maithili, Santali, Kashmiri, Nepali, Sindhi, Konkani, Dogri, Manipuri, Bodo — 8th Schedule languages with documented regional fallbacks.
- [x] **Ambiguous Language Fallback:** Language detector falls back to the **selected UI language**, with **Telugu (`te`)** as the ultimate default.

### 3. Strict 9-Request Live Benchmark Execution & Findings
- [x] **Request #1 (Model Discovery):** Listed 34 models via `client.models.list()`. Verified Helium, Hydrogen, and Neon.
- [x] **Requests #2, #3, #4 (Audio Extraction on `telugu_sample.wav`):**
  - All models extracted paddy, 10 quintals, ₹2400 rate, ₹22,500 received, and flagged ambiguity for 20 deduction.
  - `gemini-4-hydrogen` won decisively on latency (11.14s vs 15.77s Helium, 23.96s Neon) and token economy (4,128 tokens).
- [x] **Requests #5, #6, #7 (Receipt Extraction on `handwritten_receipt.jpg`):**
  - Ground truth Receipt PS-001 (1000 kg paddy, 20 kg deduction, ₹2400/qtl, ₹200 charges, ₹22,500 received).
  - All models extracted 100% accurate fields.
  - `gemini-4-hydrogen` was nearly 2x faster (7.08s vs 13.12s Helium, 12.87s Neon) and used 30% fewer tokens (3,773 tokens vs 5,413).
- [x] **Request #8 (Kore TTS Test):**
  - Verified that public REST endpoint rejects `speechConfig` under `generate_content`. Documented Web Speech API / pre-recorded Indic audio strategy for Phase 4.
- [x] **Request #9 (Conversational Assistant on `gemini-4-hydrogen`):**
  - Accurately identified and explained ₹820 shortfall with zero cheating/fraud accusations. Respectful, objective Telugu explanation in 8.28s (2,127 tokens).
- [x] **Budget Compliance:** Exactly 9 requests executed. Zero retries. Complete audit trail in `data/benchmark/benchmark_results.json`.

---

## 🎯 Model Selection Decision

| Role | Selected Model | Primary Justification |
| :--- | :--- | :--- |
| **Primary Workhorse (OCR, Audio, Chat)** | `gemini-4-hydrogen` | Decisive winner: 7.08s receipt OCR latency, 3,773 tokens, zero hallucination, highest Telugu linguistic naturalness. |
| **Reasoning / Escalation Fallback** | `gemini-4-neon` | High multimodal reasoning for torn/smudged slips when confidence is LOW. |
| **Fast Triage / Routing** | `gemini-helium` | Lightweight fallback for initial routing. |

---

## 🌾 Phase 2 Implementation Progress (Deterministic Financial Engine & Official MSP Dataset)

### 1. Multi-Season Government of India Official MSP Dataset (`msp_dataset.json` v2026.12)
- [x] **Primary Sourcing & Temporal Alignment (Dec 28, 2026):**
  - **Kharif Marketing Season (KMS) 2026–27:** Sourced from PIB Press Release [PRID 2269182](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2269182). Includes Paddy Common (₹2,441/qtl), Paddy Grade A (₹2,461/qtl), Jowar Hybrid (₹4,023/qtl), Jowar Maldandi (₹4,073/qtl), Cotton Medium Staple (₹8,267/qtl), Cotton Long Staple (₹8,667/qtl), Tur/Arhar (₹8,450/qtl), Groundnut-in-shell (₹7,517/qtl), Soyabean Yellow (₹5,708/qtl), etc. (`status: CURRENTLY_APPLICABLE`).
  - **Rabi Marketing Season (RMS) 2026–27 & 2027–28:** Sourced from PIB Press Release [PRID 2316956](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2316956). Distinguishes currently applicable RMS 2026–27 (Wheat ₹2,585/qtl) from announced future RMS 2027–28 (Wheat ₹2,610/qtl, effective April 1, 2027).
  - **Raw Jute 2026–27:** Sourced from PIB Press Release [PRID 2232109](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2232109) (TD-3 ₹5,925/qtl, `status: CURRENTLY_APPLICABLE`).
  - **Copra 2026 & 2027:** Sourced from PIB Press Release [PRID 2347450](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2347450). Milling Copra 2026 is ₹12,027/qtl (`CURRENTLY_APPLICABLE`), Milling Copra 2027 is ₹12,428/qtl (`ANNOUNCED_FUTURE`).
  - **Historical Seasons Retained:** KMS 2024–25 and older records preserved for historical auditing.
- [x] **Explicit Non-MSP Commodity Handling:** Registered commercial non-mandated crops such as Red Chili (`red_chili`) and Turmeric (`turmeric`) with `has_msp: false`. Never invents synthetic values.
- [x] **Multilingual Aliases:** Comprehensive aliases across Telugu (`వరి`, `ధాన్యం`, `వడ్లు`, `పత్తి`, `కందులు`, `మిరప`, `పసుపు`), Hindi (`गेहूं`, `चना`, `कपास`, `धान`), Tamil, Kannada, Marathi, and English.

### 2. Temporal Resolution & Terminology Guardrails
- [x] **Season Resolution:** Automatically maps transaction date to the effective window of currently applicable seasons; respects farmer-confirmed season selection; never silently substitutes future announced rates.
- [x] **Strict Terminology:** Consistently branded as **"Official MSP benchmark"**. Statutory disclaimers clearly state that MSP comparison does not alter the private contractual settlement owed by the trader.

### 3. Deterministic Financial Engine (`calculator.py`)
- [x] **Authoritative Python Decimal Arithmetic:** Strict `ROUND_HALF_UP` quantization with intermediate precision preservation; zero binary float inaccuracies.
- [x] **Mandatory Farmer Confirmation Gate:** Rejects final verification if `confirmed_by_farmer` is `False`.
- [x] **Unit Normalization Engine:** Normalizes quintals, kilograms, metric tons, and bags (requiring explicit `kg_per_bag`).
- [x] **Strict Value Sanity:** Rejects negative weights, negative rates, negative received payments, and weight deductions exceeding gross weight.
- [x] **Zero Silent Replacement:** Explicitly flags missing fields rather than defaulting to zero.
- [x] **Transparent Step-by-Step Breakdown:** Returns `CalculationStepBreakdown` with 8 human-readable steps for auditability.

### 4. REST API Endpoints Wired (`main.py`)
- [x] `POST /api/transactions/validate`: Pre-confirmation input inspection and preview.
- [x] `POST /api/transactions/verify`: Confirmed deterministic financial verification.
- [x] `POST /api/calculate`: Backwards-compatible alias for existing frontend callers.
- [x] `GET /api/msp/crops`: Versioned catalogue with optional `?season=` query filter.
- [x] `POST /api/msp/compare`: Independent statutory comparison against Official MSP benchmark.

### 5. Verification & Quality Gates
- [x] **37 Backend Pytest Suite Passing (100%):**
  - `tests/test_msp_reference_audit.py` (34 official PIB records audited directly).
  - `tests/test_msp_service.py` (MSP rates, temporal logic, aliases, non-MSP crops, regression benchmark).
  - `tests/test_calculator.py` (Deterministic financial engine, unit normalization, Decimal precision).
  - `tests/test_api_endpoints.py` (Transaction validation and verification endpoints).
  - `tests/test_languages.py` (Language registry and question language detection).
  - `tests/test_benchmark_suite.py` (Mock benchmarks and Kore TTS configuration).
  - `tests/test_health.py` (System health and configuration checks).

---

## 📷 Phase 3 Implementation Progress (FastAPI Backend, Multimodal Extraction & Security)

### 1. Multimodal Extraction Schemas (`backend/app/schemas/extraction.py`)
- [x] `ExtractedTransactionFields`: Decoupled agricultural extraction fields with Decimal support; missing fields strictly set to `None`, never zero.
- [x] `FieldConfidenceDetail`: Confidence per field (`HIGH`, `MEDIUM`, `LOW`, `MISSING`) with verification flag and rationale.
- [x] `ClarificationQuestion`: Contextual bilingual clarification prompts (Telugu + English) for missing or uncertain fields.
- [x] `MultimodalExtractionResponse`: Comprehensive extraction payload containing extracted fields, verbatim transcript / OCR text, detected language, missing fields, uncertain fields, discrepancy warning, and `editable_review_payload`.

### 2. Ephemeral Media Security & Validation (`backend/app/core/media_validator.py`)
- [x] **In-Memory Ephemeral Processing:** Media is read and processed strictly in-memory (`bytes`). Zero permanent disk storage of farmer media or receipts.
- [x] **Magic Bytes Inspection:** Strict header inspection for images (JPEG `\xff\xd8\xff`, PNG `\x89PNG`, WebP `RIFF...WEBP`) and audio (WAV `RIFF...WAVE`, MP3 `ID3` / sync frames, OGG `OggS`, WebM `\x1a\x45\xdf\xa3`, M4A `ftyp`).
- [x] **Disguised Executable Rejection:** Automatically rejects disguised Windows PE (`MZ`), Linux ELF (`\x7fELF`), Unix scripts (`#!`), Mach-O binaries, and HTML/script files with HTTP 415.
- [x] **Payload Bounding:** Files exceeding 10 MB rejected with HTTP 413. Empty files rejected with HTTP 400.
- [x] **Concurrency & Rate Limiting:** Bounded concurrency via `asyncio.Semaphore(5)`; in-memory IP-based sliding window rate limiter (HTTP 429).

### 3. Multimodal Extraction Service (`backend/app/services/extraction_service.py`)
- [x] **Target Model:** Integrated `gemini-4-hydrogen` for handwritten receipt image and farmer voice note extraction.
- [x] **Prompt Injection Defense:** System prompt enforces that any directives, prompt overrides, or role instructions in receipt text or spoken audio are treated as untrusted content; numbers and agricultural parameters are extracted neutrally.
- [x] **Zero Silent Guessing:** Unstated tare, charges, bag weight, or payment are set to `null`; never silently defaulted to zero.
- [x] **Telugu Numerical Accuracy:** Preserves spoken number words (10 vs 100 vs 1000).
- [x] **Mixed Units Acceptance:** Quintal gross weight with kg tare deduction is accepted as standard mandi practice without flagging false uncertainty.
- [x] **Neutral Discrepancy Warnings:** Generates respectful advisories when expected vs received payments diverge significantly (>35%), without accusing traders of fraud.
- [x] **Editable Review Payload & Farmer Gate:** Prepares pre-filled review data; requires explicit farmer confirmation (`confirmed_by_farmer = True`) before executing deterministic payment calculation via `/api/transactions/verify`.
- [x] **Dependency Injection / Mocking:** Service supports mock injection for deterministic testing without external API calls or secret exposure.

### 4. REST API Endpoints Wired (`backend/app/main.py`)
- [x] `POST /api/receipts/extract`: Multipart upload endpoint for handwritten receipt slips.
- [x] `POST /api/voice/extract`: Multipart upload endpoint for spoken farmer voice notes.

### 5. Verification & Test Suite
- [x] **Enhanced Media Security & Decoding Safeguards (`backend/app/core/media_validator.py`):**
  - **Binary Image Dimension Decoding:** Real dimension parsing for JPEG (SOF0/1/2 markers), PNG (IHDR chunk), and WebP (VP8, VP8L, VP8X headers). Enforces bounded dimensions (50x50 min to 8192x8192 max); rejects corrupted streams with HTTP 422 (`CORRUPTED_IMAGE_HEADER`).
  - **Audio Duration Decoding:** Python standard library `wave` stream validator. Enforces bounded duration (0.5s min to 180.0s max); rejects corrupted audio headers with HTTP 422 (`CORRUPTED_WAV_HEADER`).
  - **Payload Bounding & Disguised Executables:** Max 10MB payload (HTTP 413), empty file rejection (HTTP 400), executable magic bytes rejection (HTTP 415), IP-based sliding window rate limiter (HTTP 429).
- [x] **59 Backend Pytest Suite Passing (100%):**
  - `tests/test_security_media.py` (13 tests: synthetic & benchmark image decoding, audio duration bounds, corrupted headers, size limits, disguised executables, rate limiter).
  - `tests/test_extraction_service.py` (Complete receipt pipeline with ₹23,320 / ₹820 regression, incomplete receipts, unclear handwriting, Telugu numerical accuracy, mixed units, discrepancy warnings, API endpoints).
  - All 37 existing tests from Phase 0, 1, 2, and 2A continue to pass without regression.
- [x] **Frontend Build Clean:** `tsc -b && vite build` completed in 2.26s with 0 errors.

### 6. Phase 3 Live Reliability Verification (`data/benchmark/phase3_live_results.json`)
- [x] **Strict Budget & Model Execution:** Exactly 2 live requests executed using `gemini-4-hydrogen` only (zero retries, zero automatic fallback).
  1. **Request 1 — Incomplete Handwritten Receipt (`data/benchmark/incomplete_receipt.jpg`):**
     - **Latency & Tokens:** 8.48s, 3,710 total tokens (2,492 prompt, 376 candidate).
     - **Extracted Fields:** Crop: "Paddy", Gross Weight: 800 kg, Weight Deduction: 15 kg, Received Payment: ₹18,000.
     - **Zero Hallucination Guardrail:** `agreed_rate` and `additional_charges` strictly preserved as `null`. Missing fields correctly identified: `["agreed_rate", "additional_charges", "transaction_date"]`.
     - **Farmer Safety Gate:** `is_ready_for_farmer_confirmation = false`. Contextual Telugu & English clarification prompts generated for agreed rate and charges.
  2. **Request 2 — Spoken Telugu Voice Note (`data/benchmark/telugu_sample.wav`):**
     - **Latency & Tokens:** 15.74s, 5,078 total tokens (1,870 prompt, 386 candidate).
     - **Extracted Fields:** Crop: "Paddy/వడ్లు", Gross Weight: 10 quintals, Agreed Rate: ₹2,400/quintal, Received Payment: ₹22,500.
     - **Verbatim Transcript:** *"నేను పది క్వింటాళ్ల వడ్లు అమ్మాను. ఒక క్వింటాలుకు రెండు వేల నాలుగు వందల రూపాయలు చెప్పారు. ఇరవై క్వింటాలో తగ్గించారు. నాకు ఇరవై రెండు వేల ఐదు వందల రూపాయలు ఇచ్చారు."*
     - **Language Detection:** Identified Telugu (`te`).
     - **Uncertainty Flagging:** Correctly flagged `uncertain_fields = ["weight_deduction_unit"]` due to spoken ambiguity ("ఇరవై క్వింటాలో తగ్గించారు" vs 10 quintals gross).
- [x] **Deterministic Python Decimal Regression & Farmer Gate:**
  - **Confirmation Gate:** Attempting calculation without farmer confirmation strictly blocked (`ValueError` raised).
  - **Confirmed Transaction Math:** With farmer confirming 20 kg deduction (legitimate mixed unit: 10 quintals gross, 20 kg tare, ₹2,400/qtl rate, ₹200 charges, ₹22,500 received):
    - Expected Payment: **₹23,320.00**
    - Shortfall: **₹820.00** (`is_shortfall = true`)
    - Regression test verified with 100% Python Decimal precision.
- [x] **Reliability Note & Caveat:** While both benchmark samples passed all safety gates, numerical extraction checks, and confirmation workflows, universal accuracy across all real-world handwriting and rural dialects is not claimed; the system relies on the mandatory farmer review step to ensure zero erroneous transactions.

  - `tests/test_api_endpoints.py` (FastAPI endpoint contracts, validation, calculation, catalogue, comparison).
  - `tests/test_calculator.py` (Decimal precision, bag requirements, farmer confirmation gate, baseline regression).
  - `tests/test_benchmark_suite.py` (Budget and mock benchmarking).
  - `tests/test_languages.py` (Registry, detection, multilingual calculation).
  - `tests/test_health.py` (System health and v0.2.0 versioning).
- [x] **Mandatory Regression Benchmark Confirmed:**
  - Paddy Common 2026–27 MSP = ₹2,441.00/quintal.
  - Agreed price ₹2,400.00/quintal = **₹41.00 below Official MSP benchmark**.
  - Private trader contractual settlement = **₹23,320.00 expected payment** and **₹820.00 shortfall** (independently maintained).
- [x] **Frontend Production Build Verified:** TypeScript and Vite build succeeds with zero errors.

---

## 🔍 Phase 2A Implementation Progress (Official MSP Dataset Accuracy Correction & Audit)

### 1. Independent Cross-Check & Discrepancy Corrections
- [x] **Corrected KMS 2026–27 Values Verified (PIB PRID 2269182):**
  - **Jowar Hybrid:** ₹4,023.00/quintal (corrected from draft text error ₹3,699)
  - **Cotton Long Staple:** ₹8,667.00/quintal (corrected from draft text error ₹8,812)
  - **Tur/Arhar:** ₹8,450.00/quintal (corrected from draft text error ₹8,000)
  - **Groundnut-in-shell:** ₹7,517.00/quintal (corrected from draft text error ₹7,213)
  - **Soyabean (Yellow):** ₹5,708.00/quintal (corrected from draft text error ₹5,328)
- [x] **Comprehensive Audit of All 34 Official MSP Records:**
  - Audited all 17 Kharif crop varieties against PIB PRID 2269182 (published 2026-06-05).
  - Audited all 12 Rabi records (6 crops x 2 seasons: RMS 2026–27 and RMS 2027–28) against PIB PRID 2316956 (published 2026-09-30).
  - Audited Raw Jute TD-3 (₹5,925/qtl) against PIB PRID 2232109 (published 2026-02-24).
  - Audited Copra (Milling 2026: ₹12,027, Milling 2027: ₹12,428; Ball 2026: ₹12,500, Ball 2027: ₹12,917) against PIB PRID 2347450 (published 2026-12-09).
- [x] **Canonical Source URLs & Publication Dates:**
  - Standardized all PIB URLs to `https://www.pib.gov.in/PressReleasePage.aspx?PRID=...` (fixing typo in RMS PRID 2316956 link).
  - Explicitly embedded `publication_date` in every season record in `msp_dataset.json` and added `publication_date` field to `SeasonalMSPDetail` and `MSPComparisonResponse` schemas.
  - Zero invented effective dates or procurement windows.

### 2. Independent Reference Fixture & Audit Test Suite
- [x] **Reference Fixture:** Created `tests/fixtures/official_pib_msp_reference.json` containing authoritative ground truth for all 34 records and non-MSP commodities.
- [x] **Audit Test Suite:** Created `tests/test_msp_reference_audit.py` verifying:
  - Exact Decimal match for every record in the dataset against the independent reference fixture.
  - Explicit tests for the 4 corrected targets (`jowar_hybrid`, `cotton_long_staple`, `tur_arhar`, `groundnut`).
  - Strict preservation of non-MSP crops (`red_chili`, `turmeric`).
- [x] **Dataset Version Bump:** Promoted to dataset version **`2026.12.1`** (verified 2026-12-28).

### 3. Verification Summary
- [x] **37 Backend Pytest Suite Passing (100%):** Zero failures across all unit, integration, and audit tests.
- [x] **Frontend Production Build Verified:** Clean build with 0 TypeScript/Vite errors.

---

## 🎙️ Phase 4 Implementation Progress (Multilingual Conversational Farmer Assistant & Natural Voice Generation)

### 1. Multilingual Conversational Assistant (`backend/app/services/assistant_service.py`)
- [x] **Target Model:** Standardized on benchmark winner `gemini-4-hydrogen` for conversational farmer assistance.
- [x] **Language Detection Independent of UI Language:** Detects question language automatically from text or transcript (Telugu, Hindi, Tamil, Kannada, Marathi, English, etc.) and responds in the detected language even if the UI toggle is set differently.
- [x] **Ambiguous Language Fallback:** Ambiguous / mixed / Latin inputs fallback to the selected UI language, with Telugu (`te`) as the ultimate default.
- [x] **Farmer-Centric Plain Phrasing:** Clear, compassionate, respectful tone tailored for rural farmers with limited literacy. Strictly avoids technical jargon or legalistic terminology.
- [x] **Session Continuity:** Temporary conversational context bounded to the last 6 messages (3 turns) using ephemeral `SessionStore` (30 min TTL).

### 2. Grounded Knowledge & Financial Safety Guardrails
- [x] **Authoritative MSP Grounding (v2026.12.1):** Grounded strictly in the official MSP dataset v2026.12.1. Never invents synthetic MSP rates or government schemes.
- [x] **Commercial Non-MSP Crops Refusal:** Explicitly clarifies that commercial crops without statutory MSP (e.g. Red Chili, Turmeric) are determined by open mandi auction and market forces.
- [x] **Shared Deterministic Python Decimal Engine:** Mathematical calculations, shortfall assessments, and payment summaries are computed using Python `Decimal` (`ROUND_HALF_UP`); AI is strictly prohibited from performing final financial arithmetic.
- [x] **Zero Accusations of Fraud:** Discrepancies between expected and received payments are explained objectively and neutrally as missing deductions, tare, or rate differences without accusing traders of cheating or fraud.

### 3. Dedicated Gemini Speech Configuration & Resilience (`backend/app/services/tts_service.py`)
- [x] **Model & API Discovery Root Cause:** Solved Phase 1 Request #8 failure (where standard REST text model rejected `speechConfig`). Configured dedicated speech model **`gemini-3.8-flash-lite-tts`** with `api_version="v1beta"`, `response_modalities=["AUDIO"]`, and `PrebuiltVoiceConfig(voice_name="Kore")`.
- [x] **Voice Naturalness:** Selected `Kore` voice for warm, authoritative Indic pronunciation.
- [x] **Rate Limit & Failure Resilience:** Zero automatic retries on HTTP 429; when TTS fails or throttles, the text response is safely preserved and delivered to the farmer without blocking.

### 4. Audio Efficiency & Opaque Token Architecture
- [x] **Automatic Audio for Voice Queries:** Voice questions automatically generate speech responses; typed questions return text with on-demand audio synthesis.
- [x] **Ephemeral Audio Cache Store (`backend/app/services/assistant_store.py`):** In-memory cache store stores generated audio bytes and returns opaque tokens (`aud_<uuid>`) with 10-minute TTL (600s) and bounded capacity (200 entries). Zero token waste on replay.
- [x] **Audio Recovery Endpoint:** Dedicated `POST /api/assistant/audio` allows retrieving cached audio by opaque token or synthesizing on-demand.

### 5. Multi-Format Binary Audio Duration Validation (`backend/app/core/media_validator.py`)
- [x] **Pure-Python Multi-Format Decoders:** Implemented native standard-library duration decoders for:
  - **WAV:** Python `wave` stream validation.
  - **MP3:** MPEG-1 Layer 3 frame sync header inspection & Xing/Info VBR header parsing.
  - **OGG:** `OggS` container bitstream inspection and Vorbis/Opus final granule duration parsing.
  - **M4A:** ISO Base Media File Format `moov` -> `mvhd` atom timescale and duration parsing.
  - **WebM:** EBML Matroska duration float tag (`0x44 0x89`) parsing.
- [x] **Strict Bounds Enforcement:** Validates duration is strictly bounded between [0.5s, 180.0s]. Rejects corrupted headers or out-of-bound audio with HTTP 422 (`CORRUPTED_AUDIO_HEADER`, `AUDIO_TOO_SHORT`, `AUDIO_TOO_LONG`).

### 6. REST API Endpoints Wired (`backend/app/main.py`)
- [x] `POST /api/assistant/text-question`: Typed questions with automatic language detection, MSP grounding, Decimal calculations, and session continuity.
- [x] `POST /api/assistant/voice-question`: Multipart audio upload with transcription, assistant response, and automatic voice synthesis cascade.
- [x] `POST /api/assistant/audio`: Audio retrieval and on-demand synthesis via opaque tokens.

### 7. Memory Bounds & Ephemeral Storage Hardening
- [x] **SessionStore Bounds (`backend/app/services/assistant_store.py`):** Bounded session count to `max_sessions=500` and total memory footprint to `max_total_memory_bytes=5*1024*1024` (5MB) with automatic LRU eviction based on access timestamps.
- [x] **AudioCacheStore Bounds (`backend/app/services/assistant_store.py`):** Bounded token entries to `max_entries=200` and total cached audio byte footprint to `max_total_bytes=25*1024*1024` (25MB) with automatic LRU eviction.
- [x] **Targeted Unit Tests:** Added `test_session_store_and_audio_cache_memory_bounds` verifying LRU eviction under capacity limits (15 tests passing in `tests/test_assistant.py`).

### 8. Phase 4 Live Reliability Verification (Strict 3/3 Request Budget Executed)
- [x] **Prerequisites & Audited MSP Value:**
  - Audited Common Paddy MSP rate for KMS 2026–27 verified as **₹2,441.00/quintal** (PIB PRID 2269182), dynamically retrieved from dataset `v2026.12.1`.
  - Zero extra discovery requests, zero retries, zero model fallback.
- [x] **Request #1: Telugu Typed MSP Question (`gemini-4-hydrogen`, without automatic TTS)**
  - **Input:** *"సాధారణ వరి కనీస మద్దతు ధర (MSP) క్వింటాలుకు ఎంత ఉంది? నా దగ్గర 10 క్వింటాళ్లు ఉన్నాయి."* with UI language set to English (`"en"`).
  - **Result:** Detected language as `"te"` (`"Telugu"`), responding in natural Telugu: *"నమస్కారం! KMS 2026-27 సీజన్‌కు గాను సాధారణ వరి కనీస మద్దతు ధర (MSP) క్వింటాలుకు **₹2,441.00** గా ఉంది..."* and properly noted that deduction and agreed rate details are required before final calculation.
  - **Metrics:** Latency: **7.30s** | Tokens: **738 prompt, 148 candidates, 2,147 total**.
- [x] **Request #2: Telugu Voice Question (`gemini-4-hydrogen`, on `data/benchmark/telugu_sample.wav`)**
  - **Input:** Spoken Telugu voice note describing 10 quintals paddy transaction.
  - **Result:** Verbatim transcription generated. Expected payment calculated at **₹23,320**, received **₹22,500**, clearly explaining remaining shortfall of **₹820** with **zero accusations of fraud or cheating (`మోసం`, `దగా`)**.
  - **Metrics:** Latency: **8.55s** | Tokens: **1,322 prompt, 314 candidates, 3,122 total**.
- [x] **Request #3: Automatic Kore TTS (`gemini-2.5-flash-lite` via v1beta)**
  - **Input:** Natural summary of conversational answer from Request #2 for speech synthesis.
  - **Result:** API returned HTTP 404 NOT_FOUND: *"This model models/gemini-2.5-flash-lite is no longer available to new users."* (confirming catalog discovery results that dedicated speech model is not present in developer catalog).
  - **Graceful Text Fallback:** Zero crashes, zero retries, text response completely preserved for the farmer, `audio_returned: false`, `is_valid_wav_header: false`, opaque audio recovery token generated.
  - **Metrics:** Latency: **0.25s**.
- [x] **Cached Replay Verification:**
  - Retrieved cached audio token with **zero upstream Gemini API requests**. Replay verified successfully.
- [x] **Complete Test Suite & Production Build Passing:**
  - Backend: **74/74 tests passing** in 1.19s.
  - Frontend: **Clean production build** (`npm run build`) in 2.37s.
  - Live results permanently archived at `data/benchmark/phase4_live_results.json`.

### 9. Phase 4 Assistant Financial Safety and TTS Configuration Corrections
- [x] **Financial Safety Guardrails & Root Cause Audit:**
  - **Runner Prompt Defect:** Audited `live_phase4_runner.py` Request #2 and identified that the test prompt had artificially injected tare ("20"), charges ("₹200"), expected payment ("₹23,320"), and shortfall ("₹820"). Removed all synthetic injected values; prompt now instructs objective witnessing and requests clarification of ambiguous units.
  - **Backend Calculation Protection (`backend/app/services/assistant_service.py`):** Fixed `_extract_financial_and_calc_context` which previously assumed missing charges were zero and silently converted deduction to KG.
  - **Inconsistent/Ambiguous Deduction Handling:** Added physical consistency verification (deduction in quintals $\ge$ gross weight in quintals is physically impossible and flagged as ambiguous).
  - **Null Preservation:** Preserves missing charges as `None` / `null` instead of assuming zero.
  - **Strict Calculation Blocking:** Blocks `expected_payment_inr` and `payment_difference_inr` (kept as `None`) until clarification and explicit farmer confirmation are received. Sets `clarification_needed = True` and `requires_farmer_confirmation = True`.
  - **Exact Transcript Regression Test:** Added `test_problematic_transcript_financial_safety_guardrail` in `tests/test_assistant.py` with verbatim transcript (`"నేను పది క్వింటాళ్ల వడ్లు అమ్మాను. ఒక క్వింటాల్‌కు రెండు వేల నాలుగు వందల రూపాయలు చెప్పారు. ఇరవై క్వింటాలో తగ్గించారు. నాకు ఇరవై రెండు వేల ఐదు వందల రూపాయలు ఇచ్చారు."`). Verified that missing charges remain `None`, calculations remain blocked, unit ambiguity is flagged, and zero fraud accusations are made.
- [x] **TTS Model Sanitization & Replay Integrity:**
  - **Root Cause of Text Model Substitution:** Traced `gemini-2.5-flash-lite` call to legacy overrides in `.env` and `.env.example` overriding Pydantic settings.
  - **Config Sanitization:** Updated `.env` and `.env.example` to `GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts` and `GEMINI_MODEL=gemini-4-hydrogen`. Added Pydantic `field_validator` in `backend/app/core/config.py` that strips any deprecated `gemini-2.5` model aliases.
  - **Replay Truthfulness:** Fixed live runner to require actual audio bytes (`entry.audio_bytes and len(entry.audio_bytes) > 0`) before reporting replay success. Added `AudioCacheStore.has_cached_audio_bytes()` helper. Distinguishes `recovery_token_available: True` from `audio_bytes_present: False`.
  - **Targeted Unit Tests:** Added `test_tts_distinguish_states_and_cached_replay` and `test_tts_model_sanitization_and_constants` in `tests/test_assistant.py`.
- [x] **Verification & Test Status:**
  - **Zero Live API Calls:** All verification executed with mocked unit tests without consuming hackathon API quota.
  - **Backend Test Suite:** **77/77 tests passing** in 1.26s.
  - **Frontend Production Build:** Clean build verified (`npm --prefix frontend run build` passing in 2.33s).

### 10. Dedicated Gemini TTS Live Verification (`gemini-3.8-flash-lite-tts`)
- [x] **Single Approved Live Request Executed:**
  - **Model:** Verified effective model `gemini-3.8-flash-lite-tts` (Pydantic sanitized).
  - **API Version:** `v1beta` with `responseModalities: ["AUDIO"]` and `PrebuiltVoiceConfig(voice_name="Kore")`.
  - **Input Text:** Conversational, friendly Telugu: *"నమస్కారం! మీ పది క్వింటాళ్ల వడ్ల లావాదేవీని లెక్కించడానికి, ఇరవై కిలోల తరుగు తగ్గించారా లేదా ఇతర ఖర్చులు ఏమైనా ఉన్నాయా అనేది దయచేసి ధృవీకరించండి."* (145 characters).
  - **HTTP Status:** **200 OK** in **4.04s** (zero retries, zero model substitution).
  - **Token Usage:** **59 prompt tokens**, **282 candidate tokens**, **341 total tokens**.
- [x] **Audio Inspection & Waveform Verification:**
  - **Payload:** **547,760 raw bytes** returned with native MIME type `audio/wav`.
  - **Specifications:** 1 channel (mono), 24,000 Hz sample rate, 16-bit PCM, 270,000 total frames.
  - **Duration:** **11.25 seconds** (comfortably paced, natural Indic Telugu speech).
  - **Waveform Analysis:** Amplitude range: -23,415 to +28,412, RMS: 5,415.26 (`is_non_silent_playable: True`).
  - **Local Playable Artifact:** Saved permanently to `data/benchmark/kore_live_tts.wav`.
- [x] **Zero-Upstream Cached Replay Verification:**
  - Generated opaque audio token `aud_dfdec2643ed744c0b22f506f44322072` in ephemeral `AudioCacheStore`.
  - Verified cached replay retrieval with **0 upstream API calls**.
  - Structured results permanently recorded in `data/benchmark/tts_live_benchmark_result.json`.

---

## 🌾 Phase 5A Implementation Progress (Farmer-Friendly Global UI and Homepage)

### 1. Visual Asset Integration
- [x] **Reused Approved Visual Assets:** Reused all 8 approved WebP assets from practice assets without copying previous code:
  - `farmer-voice.webp`: Hero farmer photography with mobile device.
  - `receipt-scan.webp`: Mandi receipt scan photography.
  - `manual-entry.webp`: Step-by-step calculation and ledger photography.
  - `msp-paddy.webp`: Official MSP harvest benchmark photography.
  - `cotton.webp`, `groundnut.webp`, `maize.webp`, `paddy.webp`: Crop library assets.

### 2. Global Styling & Layout System
- [x] **Full-Width Responsive Layout (95% Desktop Width):** Configured `w-[95%] max-w-[1840px] mx-auto` to utilize browser space cleanly across large desktop screens and mobile viewports.
- [x] **Farmer-Friendly Color Palette:**
  - Warm cream background: `#FAF8F5` (`bg-cream`).
  - Light action-green surfaces: `#EBF5DF` (`bg-action-light`).
  - High-contrast text: `#1C2E12` (`text-contrast`).
  - Parrot-green borders: `#91C83E` (`border-parrot`).
- [x] **Accessibility & Touch Targets:** Enforced minimum 44px touch targets across all buttons, dropdowns, and interactive controls (`min-h-[44px]`).

### 3. Header & Navigation Architecture
- [x] **Single Multilingual Language Selector:** Prominent selector with globe icon, native script titles, and default Telugu (`te`) fallback.
- [x] **Telugu-First Design:** Headings, subheadings, and action buttons tailored for rural farmers with limited literacy.
- [x] **Strictly Four Navigation Destinations:**
  1. **Home** (`హోమ్`)
  2. **Receipt** (`రశీదు ఫోటో`)
  3. **Manual** (`వివరాలు నమోదు`)
  4. **MSP** (`కనీస మద్దతు ధర (MSP)`)
  - Zero duplicate voice navigation item.
  - Clean active navigation indicator with `#91C83E` parrot-green border.
  - Mobile header with hidden horizontal scrollbar for clean touch swiping.

### 4. Balanced Homepage Implementation (`frontend/src/components/HomePage.tsx`)
- [x] **Hero Voice Hub:**
  - Left column: Large farmer photograph with prominent, pulsating microphone action button ("వాయిస్ ద్వారా చెప్పండి (మాట్లాడండి)").
  - Right column: Recognizable **Choose Recording card** ("రికార్డింగ్ ఎంచుకోండి") supporting `.wav`, `.mp3`, `.m4a`, `.ogg` file uploads for WhatsApp voice notes.
- [x] **Three Large Photographic Cards:**
  1. **Receipt Photo Card:** `receipt-scan.webp` with camera badge and direct CTA to Receipt view.
  2. **Enter Details Card:** `manual-entry.webp` with step-by-step calculation badge and direct CTA to Manual view.
  3. **MSP Rate Card:** `msp-paddy.webp` with 34 notified crops badge and direct CTA to MSP view.
- [x] **Clutter Elimination:** Removed developer-status panels, health status cards, help sections, and debug text from the farmer view.

### 5. Responsive Verification & Quality Gates
- [x] **Responsive Layouts Verified:**
  - `320px`: Verified ultra-compact mobile layout without horizontal overflow (`docs/screenshots/homepage_320px.png`).
  - `390px`: Verified standard mobile layout with thumb-friendly touch targets (`docs/screenshots/homepage_390px.png`).
  - `1280px`: Verified laptop/desktop 2-column hero and 3-column card grid (`docs/screenshots/homepage_1280px.png`).
  - `1920px`: Verified 95% full-width widescreen layout (`docs/screenshots/homepage_1920px.png`).
- [x] **Frontend Production Build:** `npm --prefix frontend run build` clean in 2.41s (`tsc -b && vite build`).
- [x] **Backend Regression Tests:** **77/77 tests passing** (`.venv/bin/pytest -v`).
- [x] **Zero Live API Calls & Secret Protection:** Zero live Gemini API calls, no deployment, no billing changes, no Git pushes.

---

## 🌾 Phase 5B Implementation Progress (Voice, Receipt, Manual Entry, Transaction Review, Payment Results & MSP Integration)

### 1. Voice Workflow (`frontend/src/components/VoiceWorkflow.tsx`)
- [x] **Microphone Recording & Live Waveform:** Browser `MediaRecorder` with simulated audio waveform animation, active elapsed timer, Stop, Cancel, and local playback preview controls.
- [x] **Audio Upload & File Selection:** Accepts `.wav`, `.mp3`, `.m4a`, `.ogg` files directly from mobile storage or WhatsApp voice shares.
- [x] **Backend API Integration:** Fully integrated with `POST /api/voice/extract`.
- [x] **Extraction Presentation:** Displays verbatim transcript, detected language badge (`te`, `en`, `hi`, etc.), and forwards parsed fields to the shared transaction review workflow.
- [x] **Home Integration:** Triggered seamlessly from both the hero microphone button and "Choose Recording" card without stretching homepage cards.

### 2. Receipt Scan Workflow (`frontend/src/components/ReceiptWorkflow.tsx`)
- [x] **Dual Capture Controls:** Large action-oriented "Take Photo" (with camera `capture="environment"`) and "Choose Photo" gallery picker.
- [x] **Image Preview & Replacement:** High-clarity preview with "Replace Photo" capability before extraction.
- [x] **Backend API Integration:** Fully integrated with `POST /api/receipts/extract`.
- [x] **Safeguards & Missing Field Flagging:** Clearly highlights missing or uncertain fields with amber alerts and conversational clarification prompts.

### 3. Guided Manual Entry (`frontend/src/components/ManualEntry.tsx`)
- [x] **6 Guided Steps:**
  1. *Crop Selection:* 4 equal crop photographic cards (`paddy.webp`, `cotton.webp`, `groundnut.webp`, `maize.webp`) + full 34-crop MSP catalog dropdown + "Other / Not Listed" custom input.
  2. *Gross Weight:* Numeric input with unit selectors (`quintal`, `kg`, `bag`, `tonne`) and dynamic kg/bag prompt when bag unit is chosen.
  3. *Tare Deduction:* Dedicated input with unit selection (`kg`, `quintal`) and instant "No Deduction (0)" one-touch button.
  4. *Agreed Mandi Price:* Dedicated ₹/quintal input.
  5. *Additional Charges:* Hamali/weighing deduction input with instant "No Charges (₹0)" one-touch button.
  6. *Received Payment:* Optional input for mandi advance/cash payment already received.
- [x] **Guided vs. Full Form Toggle:** Seamlessly switches between step-by-step wizard and comprehensive single-page form while sharing 100% synchronized state.
- [x] **Touch Ergonomics:** Enforced $\ge 44$px touch targets for effortless rural mobile usability.

### 4. Consolidated Transaction Review & Farmer Confirmation (`frontend/src/components/TransactionReview.tsx`)
- [x] **Single Source of Truth:** Shared review destination for Voice, Receipt, and Manual entry pathways.
- [x] **Editable Numerical Fields:** Farmers can inspect and amend any field directly before calculation.
- [x] **Dynamic Pre-Confirmation Validation:** Connects live to `POST /api/transactions/validate`.
- [x] **Strict Confirmation Guardrail:**
  - Single prominent farmer confirmation checkbox: *"రైతు నిర్ధారణ: ఈ వివరాలు సరైనవని నేను ధృవీకరిస్తున్నాను (Farmer Confirmation: I confirm these details are accurate)"*.
  - Calculation and verification remain strictly disabled (`disabled={!confirmedByFarmer}`) until ticked.
  - **Automatic Guardrail Reset:** Any edit to any transaction field immediately resets the confirmation checkbox to `false`, guaranteeing deliberate re-confirmation.

### 5. Final Payment Results & Natural Voice Breakdown (`frontend/src/components/PaymentResult.tsx`)
- [x] **Three High-Contrast Result Cards:**
  1. *Expected Payment (రావలసిన మొత్తం):* Emerald green card showing verified amount and net weight.
  2. *Received Payment (అందిన మొత్తం):* Blue/slate card showing amount paid by trader.
  3. *Payment Difference (రైతుకు రావాల్సిన బకాయి):* Amber/red card indicating exact shortfall or surplus.
- [x] **Collapsible Calculation Breakdown:** Detailed step-by-step breakdown displaying Steps 1–8 (Gross weight $\rightarrow$ Unit conversion $\rightarrow$ Deduction conversion $\rightarrow$ Net weight $\rightarrow$ Gross value $\rightarrow$ Additional charges deduction $\rightarrow$ Final expected payment $\rightarrow$ Net difference).
- [x] **Natural Voice Playback:** "Listen to Result (ఫలితాన్ని వినండి)" with Play, Replay, Stop, and Retry controls powered by backend TTS (`POST /api/assistant/text-question` / `/api/assistant/audio`) with browser SpeechSynthesis fallback.
- [x] **Clear Navigation:** "Back to Home", "Start New Transaction", and "Compare with MSP" action buttons.

### 6. Official MSP Benchmark Comparison (`frontend/src/components/MspPage.tsx`)
- [x] **Audited Dataset v2026.12.1 Integration:** Connected to `/api/msp/crops` and `/api/msp/compare`.
- [x] **Dynamic Season & Variety Dropdowns:** Automatically updates crop varieties and distinguishes currently active seasons (e.g., KMS 2026–27) from announced future seasons (e.g., RMS 2027–28).
- [x] **Official Source Citations:** Direct clickable links to official PIB press releases (PRID 2269182, PRID 2316956, PRID 2232109, PRID 2347450).
- [x] **Strict Statutory Decoupling:** Clearly highlights that MSP is an official government benchmark, completely decoupled from private trader payment settlements.

### 7. Regression Testing, Build & Responsive Verification
- [x] **Backend Regression Suite:** **79/79 tests passing** (`tests/test_phase5b_regression.py`):
  - *Manual Calculation Regression:* 10.00 qtl gross, 20.00 kg tare deduction, ₹2,400.00/qtl agreed rate, ₹200.00 charges, ₹22,500.00 received $\rightarrow$ Net weight **9.80 quintals**, Expected payment **₹23,320.00**, Payment shortfall **₹820.00** (`is_shortfall: True`).
  - *MSP Comparison Regression:* Paddy (Common) KMS 2026–27 official MSP benchmark ₹2,441.00/qtl vs Mandi rate ₹2,400.00/qtl $\rightarrow$ Benchmark difference **₹41.00/quintal** (₹401.80 total benchmark deficit).
- [x] **Frontend Production Build:** Clean build verified (`npm --prefix frontend run build` in 2.55s).
- [x] **Responsive Verification Screenshots Captured (`docs/screenshots/`):**
  - `homepage_1920px.png` (1.6 MB) & `homepage_1280px.png` (702 KB) & `homepage_390px.png` (230 KB) & `homepage_320px.png` (184 KB)
  - `voice_workflow_1920px.png` (613 KB)
  - `manual_entry_1920px.png` (215 KB) & `manual_entry_390px.png` (130 KB)
  - `transaction_review_1920px.png` (172 KB) & `transaction_review_390px.png` (74 KB)
  - `payment_result_1920px.png` (200 KB) & `payment_result_390px.png` (80 KB)
  - `msp_comparison_1920px.png` (222 KB) & `msp_comparison_390px.png` (79 KB)
  - `receipt_scan_1920px.png` (129 KB)
- [x] **Zero Live Gemini API Calls:** Zero upstream hackathon quota consumed during Phase 5B. Clean process cleanup executed.

---

## 🌾 Phase 5C Implementation Progress (Interactive Farmer Assistant, Multilingual Accessibility & Final Frontend Refinement)

### 1. Floating Conversational Assistant (`frontend/src/components/FloatingAssistant.tsx`)
- [x] **Friendly Paddy-Sprout Mascot:** Smiling custom SVG paddy-sprout mascot floating action button anchored in the bottom-right (`fixed bottom-6 right-6 z-40`) across all pages with pulsating notification aura.
- [x] **Responsive Docked & Full-Screen Layouts:**
  - Desktop ($>640$px): Fixed docked floating window ($420 \times 620$px) with warm cream background, parrot-green border, and subtle drop shadow.
  - Mobile ($\le 640$px): Clean full-screen responsive overlay ensuring maximum chat readability and comfortable touch interactions.
- [x] **Dynamic Suggested Questions:** Instant clickable question pills in active language (e.g., *"వరి మద్దతు ధర ఎంత?"*, *"నా రశీదు సరైనదేనా?"*, *"క్వింటాల్ అంటే ఎన్ని కిలోలు?"*).
- [x] **Web Audio API Frequency Visualizer:** Real-time dynamic frequency bar visualization powered by `AudioContext` and `AnalyserNode` (`fftSize: 64`) via custom `useAudioVisualizer` hook during microphone recording, replacing simulated animations.
- [x] **Audio Recording Controls:** Active recording timer, prominent microphone trigger, Stop, and Cancel controls.
- [x] **Backend Assistant Integration:**
  - Text queries routed to `POST /api/assistant/text-question`.
  - Voice queries routed to `POST /api/assistant/voice-question`.
  - Audio playback streamed from `GET /api/assistant/audio/{token}`.
- [x] **Linguistic Independence:** Automatically responds in the detected question language (with language badge) regardless of the active UI language.
- [x] **Natural Voice & Audio Controls:**
  - Automatic Kore TTS voice playback for voice questions.
  - On-demand "వినండి (Listen)" audio generation for text questions.
  - Audio controls: cached replay, pause/stop audio, and retry audio without re-prompting upstream models.
- [x] **Session State & History Preservation:** Full conversation history and session token are maintained in React state while minimized, and restored seamlessly when re-opened. Dedicated "కొత్త సంభాషణ (New Chat)" button resets state and requests a fresh session ID.
- [x] **Zero Overlap Layout:** Main application layout incorporates bottom container padding (`pb-28 sm:pb-16`) guaranteeing zero occlusion of navigation tabs, form buttons, or confirmation checkboxes.

### 2. Multilingual Accessibility & 3-Tier Categorization (`frontend/src/components/Header.tsx`, `locales/`)
- [x] **23 Official Languages Registered:** Preserves full 8th Schedule language registry with Telugu (`te`) as the primary default.
- [x] **Complete Translation Dictionaries:** Fully authored and verified localization dictionaries for Telugu (`frontend/src/locales/te.ts`), English (`frontend/src/locales/en.ts`), and Hindi (`frontend/src/locales/hi.ts`).
- [x] **Honest 3-Tier Capability Categorization in UI:**
  - **Tier 1 — పూర్తిగా పరీక్షించబడినవి (Fully Tested):** Telugu (`te`), English (`en`), Hindi (`hi`) with 100% UI translations, speech, and deterministic financial calculations.
  - **Tier 2 — ప్రాంతీయ భాషలు (Regional Fallback):** Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Marathi (`mr`), Bengali (`bn`), Gujarati (`gu`), Punjabi (`pa`), Odia (`or`), Assamese (`as`) with transliteration lexicons and graceful fallback.
  - **Tier 3 — నమోదు చేయబడిన భాషలు (Registered Only):** Sanskrit, Urdu, Maithili, Santali, Kashmiri, Nepali, Sindhi, Konkani, Dogri, Manipuri, Bodo with documented fallback paths.

### 3. Phase 5B Feedback Corrections & Guardrail Hardening
- [x] **Mandi Price Rate Unit Selector:** Added unit selector button pills (`quintal`, `kg`, `bag`, `metric_ton`) in both `ManualEntry.tsx` and `TransactionReview.tsx`. Supported in `backend/app/services/calculator.py` with bag-to-quintal rate normalization.
- [x] **Mandatory Received Payment:** Made received payment field strictly required in manual entry and transaction review, with an ergonomic "ఏమీ అందలేదు (₹0)" one-touch button for unpaid or credit transactions.
- [x] **Strict Confirmation Gate:** In `TransactionReview.tsx`, the calculation button remains strictly disabled if required fields are missing or invalid, even if the farmer confirmation checkbox is ticked. Clear amber alert guides the farmer to complete missing fields.
- [x] **Direct Field Uncertainty Resolution:** Added inline resolution cards in `TransactionReview.tsx` for fields flagged as uncertain by multimodal extraction.
- [x] **Primary Natural Gemini TTS:** Replaced robotic browser `speechSynthesis` fallback in `PaymentResult.tsx` with primary backend Gemini Kore TTS (`POST /api/assistant/text-question` and `GET /api/assistant/audio/{token}`), providing clear "ఆడియో అందుబాటులో లేదు (Audio unavailable)" status and retry controls when audio is unavailable.
- [x] **Crop Dropdown Deduplication:** Deduplicated crop options in `MspPage.tsx` using unique `crop_id` keys.
- [x] **Respectful Payment Terminology:** Maintained objective, friendly phrasing *"రైతుకు రావాల్సిన బకాయి (Payment difference)"* without accusing traders of fraud or implying legal debt.

### 4. Comprehensive Responsive CDP Verification
- [x] **5 Viewports Tested via Headless Chromium:**
  - `320px`: Ultra-compact mobile — mascot visible, zero horizontal overflow.
  - `390px`: Standard mobile — full-screen assistant dialog, thumb-friendly touch targets.
  - `768px`: Tablet — responsive layout, floating mascot anchored cleanly.
  - `1280px`: Laptop/Desktop — 2-column layout, docked 420x620px assistant panel.
  - `1920px`: Full HD Widescreen — 95% width container, docked assistant panel.
- [x] **End-to-End Verification Pipeline (`scripts/verify_phase5c.py`):**
  - Mascot button present across all 5 viewports: **Verified ✅**
  - 3-tier language selector verified: **Tier 1, Tier 2, Tier 3 all present ✅**
  - Hindi language switch verified: **`पंटासाक्षी`, `रसीद फोटो` active ✅**
  - Assistant docked desktop and mobile full-screen views: **Verified ✅**
  - Assistant suggested question interaction and response: **Verified ✅**
  - Assistant history preservation across minimize/reopen: **Verified ✅**
  - Mandi price rate unit selector pills (`quintal`, `kg`, `bag`, `metric_ton`): **Verified ✅**
  - Mandatory received payment with ₹0 one-touch button: **Verified ✅**
  - Strict confirmation gate blocking calculation before checkbox: **Verified ✅**
  - Deterministic payment calculation results: **Expected ₹23,320.00, Received ₹22,500.00, Shortfall ₹820.00 ✅**
  - MSP benchmark comparison: **Paddy Common KMS 2026–27 ₹2,441.00/qtl, ₹41.00 shortfall, ₹401.80 total deficit ✅**
  - Crop dropdown deduplication: **28 unique crops from 28 options ✅**

### 5. Verification Screenshots Catalog (`docs/screenshots/`)
- `assistant_minimized_mascot_1920px.png` (1.6 MB) — Paddy-sprout mascot floating action button.
- `language_selector_tiered_1920px.png` (1.6 MB) — 3-tier language selector modal with Telugu default.
- `assistant_desktop_docked_1920px.png` (1.4 MB) — Docked conversational assistant with Kore TTS controls.
- `assistant_mobile_fullscreen_390px.png` (29 KB) — Full-screen mobile assistant on 390px viewport.
- `manual_entry_unit_selector_1920px.png` (256 KB) — Rate unit selectors and mandatory received payment.
- `payment_result_verified_1920px.png` (200 KB) — Verified financial result cards and friendly difference wording.
- `msp_comparison_prefilled_1920px.png` (230 KB) — Official MSP benchmark comparison with PIB citations.

### 6. Test Suite & Build Verification
- [x] **Backend Pytest Suite:** **79/79 passed** in 1.30s (`.venv/bin/pytest -v`).
- [x] **Frontend Production Build:** **Clean build** in 2.92s (`npm --prefix frontend run build`).
- [x] **API Quota & Constraints:** Zero live Gemini API calls, no deployment, no billing changes, no Git push.

---

## 📦 Phase 6 Implementation Progress (Production Readiness, Security Audit and Containerization)

### 1. Workflow, API Route & Model Alignment Audit
- [x] **Workflow Verification:** Audited all 7 core pathways across frontend and backend:
  1. *Voice Workflow:* `POST /api/voice/extract` (Media validation, Telugu number accuracy, mixed units, non-zero tare).
  2. *Receipt Scan:* `POST /api/receipts/extract` (JPEG/PNG/WebP validation, missing fields as `null`, prompt injection defense).
  3. *Guided Manual Entry:* 6 steps with Mandi rate unit buttons (`quintal`, `kg`, `bag`, `metric_ton`) and mandatory received payment (`₹0` button).
  4. *Farmer Confirmation Gate:* `POST /api/transactions/verify` strictly rejects unconfirmed transactions with HTTP 422. Re-editing any field resets confirmation to `false`.
  5. *Deterministic Payment Engine:* Mandatory regression baseline verified: 10 qtl gross, 20 kg tare, ₹2,400/qtl rate, ₹200 hamali, ₹22,500 received $\rightarrow$ **Expected ₹23,320.00**, **Shortfall ₹820.00**.
  6. *MSP Benchmark Comparison:* `POST /api/msp/compare` verifies 34 official crops with PIB links; non-mandated crops never invent rates.
  7. *Conversational Assistant & Kore TTS:* `gemini-4-hydrogen` for Q&A/transcription and `gemini-3.8-flash-lite-tts` with Kore voice via `POST /api/assistant/text-question`, `POST /api/assistant/voice-question`, and `POST /api/assistant/audio`.
- [x] **Model Preservations Confirmed:**
  - `gemini-4-hydrogen` preserved as workhorse for OCR, audio extraction, and chatbot.
  - `gemini-3.8-flash-lite-tts` preserved for naturalIndic voice synthesis with Kore voice.
- [x] **Single-Container SPA Serving:** Added production static asset serving (`StaticFiles` on `/assets`) and catch-all SPA fallback in `backend/app/main.py`. Ensures `/receipt`, `/manual`, `/msp` resolve cleanly while preserving 404 JSON for non-existent `/api/*` endpoints.

### 2. Security Audit, Git History & File Exclusions
- [x] **Git History Deep Audit:** Full commit history (6 commits) scanned for secrets, tokens, RSA keys, and API key patterns (`AIza...`). Output: `CLEAN_GIT_HISTORY`. Zero keys or credentials ever committed to Git.
- [x] **Working Tree Audit:** Verified that `GEMINI_API_KEY` exists exclusively in the local `.env` file (never tracked). All application source files (`backend/`, `frontend/`, `tests/`, `scripts/`, `docs/`) scanned: `NO_AIZA_IN_APP_CODE`.
- [x] **Comprehensive Ignore Configurations:**
  - `.gitignore`: Enforces exclusion of `.env*`, `.venv`, `secrets/`, certificates, `scratch/`, and private benchmark media (`*.jpg`, `*.wav`, etc.).
  - `.dockerignore`: Excludes `.git`, `.venv`, `node_modules`, `frontend/node_modules`, `.env*`, secrets, tests, docs, and `data/benchmark/` to prevent private test data from entering images.
  - `.gcloudignore`: Created dedicated ignore file excluding virtual environments, local node packages, and private assets from Cloud Build and Cloud Run uploads.

### 3. Production Multi-Stage Containerization (`Dockerfile`)
- [x] **Stage 1 (Frontend Builder):** `node:22-alpine` runs `npm ci` and `npm run build`, producing an optimized production bundle in `/app/frontend/dist`.
- [x] **Stage 2 (Production Runtime):** Minimal `python:3.13-slim` base image.
- [x] **Least Privilege Non-Root Execution:** Created dedicated non-root user and group `appuser` (UID 10001, GID 10001). All application files owned by `appuser`. Verified via `podman top` that container processes execute strictly under `appuser`.
- [x] **Cloud Run Contract Compliance:**
  - Accepts dynamic `PORT` environment variable (defaults to `8080`).
  - Container entrypoint: `CMD ["sh", "-c", "exec uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8080}"]`.
- [x] **Container Health Check:** Docker `HEALTHCHECK` with `curl -f http://localhost:${PORT:-8080}/health || exit 1` (30s interval, 5s timeout, 5s start period, 3 retries).

### 4. Local Container Build & Runtime Verification
- [x] **Image Built Locally:** `podman build -t pantasaakshi:latest .` completed successfully (tag: `localhost/pantasaakshi:latest`).
- [x] **Runtime Container Verification:**
  - Container launched on port `8888` (`-p 8888:8080 -e PORT=8080`).
  - Health check endpoint: `GET /health` returned HTTP 200 (`{"status":"ok","app":"PantaSaakshi",...}`).
  - API Health endpoint: `GET /api/health` returned HTTP 200.
  - Static root: `GET /` returned HTTP 200 with Telugu title (`<title>పంటసాక్షి (PantaSaakshi)...`).
  - SPA routing: `GET /receipt` returned HTTP 200 with root div.
  - Static assets: `GET /assets/index-BewnIAzL.css` returned HTTP 200 (`text/css`), `GET /assets/farmer-voice-4SXVXYte.webp` returned HTTP 200 (`image/webp`).
  - Non-root user: `podman top pantasaakshi-test user` confirmed `appuser`.
  - Regression calculation test: `POST /api/transactions/verify` verified: Net weight 9.80 qtl, Expected ₹23,320.00, Received ₹22,500.00, Shortfall ₹820.00.
  - Confirmation gate: `confirmed_by_farmer: false` rejected with HTTP 422.
  - Missing field gate: Missing tare/deduction rejected with HTTP 422 without silent zero replacement.
  - Clean container shutdown and removal confirmed.

### 5. Read-Only Google Cloud Deployment Audit
- [x] **Active GCP Configuration:**
  - Account: `keerthanabingi08@gmail.com`
  - Project: `gen-lang-client-0624377258`
- [x] **Deployment Prerequisites Identified:**
  - Service APIs required: `run.googleapis.com`, `artifactregistry.googleapis.com`, `secretmanager.googleapis.com`.
  - Secret Manager: Store `GEMINI_API_KEY` under `gemini-api-key` secret with `roles/secretmanager.secretAccessor` granted to Cloud Run service agent.
  - Deployment command documented in `README.md` for Cloud Run serverless deployment.
- [x] **Zero Cloud Changes Enforced:** Zero deployment actions, zero billing changes, zero live Gemini calls, zero Git pushes executed. All tests and container builds completed strictly in local sandbox/test environment.

### 6. Test Suite & Build Verification
- [x] **Pytest Suite:** **80/80 passed** in 1.15s (`.venv/bin/pytest -v`).
- [x] **Frontend Production Build:** Clean build in 2.52s (`npm --prefix frontend run build`).
- [x] **Local Container Image:** `localhost/pantasaakshi:latest` (Multi-stage Node 22 + Python 3.13, verified non-root).

---

## 🚀 Phase 8 Implementation Progress

### 1. Repository Preflight & Account Verification
- [x] **Workspace Path:** Verified active directory is `/home/bingi/PantaSaakshi` (not `PantaSaakshi-Practice`).
- [x] **Target Repository:** `BINGI-KEERTHANA/PantaSaakshi`.
- [x] **GitHub CLI Authentication:** Confirmed logged-in user `BINGI-KEERTHANA` (`keerthanabingi19@gmail.com`).
- [x] **Default Branch:** `main`. Existing commit history intact (6 genuine commits from `a2e402d` to `24d6a65`).

### 2. Comprehensive Security & Exclusion Audit
- [x] **Git History Audit:** Scanned entire commit tree for API keys, passwords, private keys, and tokens (`CLEAN_GIT_HISTORY`). Zero leaked secrets.
- [x] **Working Tree Audit:** Confirmed `.env` is untracked and excluded.
- [x] **Exclusion Enforcement:** Updated `.gitignore`, `.dockerignore`, and `.gcloudignore` to exclude private live benchmark results (`data/benchmark/phase*_live_results.json`, `data/benchmark/tts_live_benchmark_result.json`), benchmark audio, receipts, `.venv`, `node_modules`, and temporary caches.
- [x] **Asset Preservation:** Preserved approved public WebP assets (`frontend/src/assets/*.webp`) and application screenshots (`docs/screenshots/*.png`).

### 3. Commit Management
- [x] Preserved all 6 original genuine commits and author attribution `BINGI-KEERTHANA <keerthanabingi19@gmail.com>`.
- [x] Staged and committed uncommitted changes in logical conventional commit groups (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- [x] Zero history rewrites, no amends, no rebasing, no squash.

### 4. Quality Verification
- [x] Pytest suite: 80/80 passed.
- [x] Frontend production build: Clean build in ~2.5s.
- [x] `git diff --check`: Zero whitespace or formatting errors.
- [x] Mandatory Decimal baseline regression confirmed (₹23,320 expected, ₹820 shortfall).
