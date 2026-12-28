# PantaSaakshi (పంటసాక్షి) — Engineering Implementation Progress

**Hackathon:** Google Gemini 4 Sprints Hyderabad  
**Last Updated:** December 28, 2026, 12:55 PM IST  
**Current Phase:** Phase 1 (Model Selection & Integration Benchmarking) — Prerequisite Asset Verification ⏸️  

---

## 📅 Roadmap Overview (~36 Hours)

| Phase | Description | Status | Target Completion |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Workspace Setup, Account Verification & Scaffold | **COMPLETED** ✅ | Dec 28, 2:00 PM |
| **Phase 1** | Multilingual Benchmarking, Gemini Model Selection & TTS Verification | **PRE-BENCHMARK VERIFIED / ASSETS REQUESTED** ⏸️ | Dec 28, 5:00 PM |
| **Phase 2** | Deterministic Financial Engine & Official MSP Dataset | Pending ⏸️ | Dec 28, 8:00 PM |
| **Phase 3** | FastAPI Backend, Multimodal Extraction & Security | Pending ⏸️ | Dec 29, 1:00 AM |
| **Phase 4** | Multilingual Conversational Chatbot & Reliable Audio Pipeline | Pending ⏸️ | Dec 29, 5:00 AM |
| **Phase 5** | Mobile-First Multilingual React Frontend & HITL UX | Pending ⏸️ | Dec 29, 1:00 PM |
| **Phase 6** | Docker, Cloud Run, Secret Manager & Live Deployment | Pending ⏸️ | Dec 29, 6:00 PM |
| **Phase 7** | Controlled Load Testing, Final Polish & Submission | Pending ⏸️ | Dec 29, 10:00 PM |

---

## 🔍 Phase 1 Implementation Progress

### 1. Refined Guardrails & Model ID Cleanliness
- [x] **Strict Farmer Confirmation Gate:** Block payment verification if `confirmed_by_farmer` is `False`.
- [x] **Intermediate Decimal Precision:** Preserved full `Decimal` precision throughout all intermediate conversions (`ROUND_HALF_UP`, `0.01` INR final quantization).
- [x] **Removed Unsupported Model Aliases:** Cleaned all legacy/2.5 fallback mappings from `config.py` and `model-benchmark.md`.
- [x] **Exact Model Identifiers Targeted:** Configured `gemini-helium`, `gemini-4-hydrogen`, `gemini-4-neon`, and `gemini-3.8-flash-lite-tts` for exact discovery check.
- [x] **Unmeasured Estimates Marked:** All latency, throughput, and token estimates marked as `[Unverified - Pending Live Benchmark]`.

### 2. Multilingual Architecture & Language Capabilities
- [x] **Capability Classification Enforced:**
  - **Tested (3 languages):** Telugu (`te`), English (`en`), Hindi (`hi`) — validated via test suite and calculation engine.
  - **Implemented (9 languages):** Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Marathi (`mr`), Bengali (`bn`), Gujarati (`gu`), Punjabi (`pa`), Odia (`or`), Assamese (`as`) — UI/registry wired, transliteration lexicons defined.
  - **Registered Only (11 languages):** Sanskrit, Urdu, Maithili, Santali, Kashmiri, Nepali, Sindhi, Konkani, Dogri, Manipuri, Bodo — 8th Schedule languages with documented regional fallbacks; explicitly unverified.
- [x] **Ambiguous Language Fallback:** Language detector updated so ambiguous/unclassified input falls back to the **selected UI language**, with **Telugu (`te`)** as the ultimate default.

### 3. Strict 9-Request Benchmark Allocation & Controller
- [x] Implemented `LiveBenchmarkController` in `backend/app/services/benchmark_suite.py`:
  - 1 model discovery request (`client.models.list()`).
  - 3 audio extraction requests using the identical Telugu audio sample across Helium, Hydrogen, and Neon.
  - 3 receipt extraction requests using the identical handwritten receipt image across Helium, Hydrogen, and Neon.
  - 1 Kore TTS request validating playable audio bytes.
  - 1 multilingual conversational assistant request on the selected winner.
  - Hard cap at **9 total requests**; raises exception if exceeded.
  - Zero automatic retries on HTTP 429; immediate stop on auth/rate errors.
  - Strictly prohibits substituting text-only prompts for audio or image testing.

### 4. Benchmark Prerequisites Status
- [x] Automated prerequisite check reports:
  - `has_api_key`: `False` (Awaiting key in backend `.env`).
  - `audio_asset`: `None` (Awaiting actual Telugu audio sample at `data/benchmark/telugu_sample.*`).
  - `image_asset`: `None` (Awaiting actual handwritten receipt image at `data/benchmark/handwritten_receipt.*`).
- [x] Execution cleanly paused to request missing assets per user instructions.
