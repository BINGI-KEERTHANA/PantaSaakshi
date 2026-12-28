# PantaSaakshi (పంటసాక్షి) — Phased Engineering Implementation Plan

**Event:** Gemini 4 Sprints Hyderabad  
**Start Time:** Monday, December 28, 2026, 11:55 AM IST  
**Submission Deadline:** Tuesday, December 29, 2026, 11:59 PM IST (~36 hours total)  
**Target Environment:** Tier 3 Frictionless Hackathon Account (no personal billing, zero exposed API keys)  
**Stack:** React + TypeScript + Vite + Tailwind CSS | Python + FastAPI + Pydantic + `Decimal` | Google Cloud Run + Secret Manager  

---

## 0. Architectural Guardrails & Non-Negotiable Constraints

### Multilingual Scalability & Indian Language Architecture
* **All 22 Scheduled Indian Languages + English (23 Total):** Designed from the ground up to support all 22 Eighth Schedule languages plus English.
* **Initial Release Priority (Tier 1 — 12 Languages):**
  1. **Telugu (`te`) — Non-negotiable Default Language**
  2. English (`en`)
  3. Hindi (`hi`)
  4. Tamil (`ta`)
  5. Kannada (`kn`)
  6. Malayalam (`ml`)
  7. Marathi (`mr`)
  8. Bengali (`bn`)
  9. Gujarati (`gu`)
  10. Punjabi (`pa`)
  11. Odia (`or`)
  12. Assamese (`as`)
* **Planned Expansion (Tier 2 — 11 Languages):** Sanskrit (`sa`), Urdu (`ur`), Maithili (`mai`), Santali (`sat`), Kashmiri (`ks`), Nepali (`ne`), Sindhi (`sd`), Konkani (`kok`), Dogri (`doi`), Manipuri / Meitei (`mni`), and Bodo (`brx`).
* **Honest Capability Reporting:** We **never** claim untested languages are fully supported. Tier 2 languages have documented graceful fallbacks (e.g., Bodo falls back to Assamese/English; Dogri to Hindi; Konkani to Marathi/English) and are clearly marked in the API and registry.
* **Centralized Language Registry:** A unified specification (`backend/app/core/languages.py` and `frontend/src/locales/registry.ts`) providing ISO/BCP-47 codes, native names, UI translation availability, voice-input capability, TTS capability, and fallback mappings.
* **Automatic Question-Language Detection:** Independent of selected UI language. Detects native Indic scripts (Unicode block analysis), transliterated / Romanized code-mixed farmer speech (e.g., *Telugish*, *Hinglish*, *Tanglish*), with an instant, safe default fallback to **Telugu**.

### Model Evaluation & Integration Strategy
* **Candidate Models Evaluated:**
  * **Gemini Helium (`gemini-helium` / `gemini-2.5-flash-lite`):** Evaluated for ultra-fast language routing, lightweight conversational assistance, and high token efficiency.
  * **Gemini 4 Hydrogen (`gemini-4-hydrogen` / `gemini-2.5-flash`):** Primary multimodal workhorse evaluated for handwritten mandi receipt extraction (*kacha parchi*), multilingual Indic audio comprehension, and structured JSON output.
  * **Gemini 4 Neon (`gemini-4-neon` / `gemini-2.5-pro`):** Deep reasoning fallback evaluated for heavily damaged, torn, or low-contrast handwritten slips.
  * **Gemini 3.8 Flash-Lite TTS (`gemini-3.8-flash-lite`, voice `Kore`):** Calibrated for calm, friendly, clearly paced Indic speech generation.
* **Account & Secret Safety:** Use **only** the assigned Tier 3 frictionless hackathon account. Never enable personal billing. Never hardcode or expose API keys in frontend bundles, Git commits, or logs. Store secrets exclusively in backend `.env` locally and **Google Cloud Secret Manager** on Cloud Run.

### Deterministic Financial Accuracy Across All Languages (Python `Decimal`)
The LLM **must never** compute authoritative totals or invent missing values. A **single shared calculation engine** executes across all languages using `decimal.Decimal` with `ROUND_HALF_UP` (0.01 INR precision). AI extracts raw tokens; Python performs 100% of arithmetic:

$$\text{Net Weight} = \text{Gross Weight} - \text{Weight Deduction}$$

$$\text{Expected Payment} = (\text{Net Weight} \times \text{Agreed Unit Price}) - \text{Additional Monetary Charges}$$

$$\text{Payment Difference} = \text{Expected Payment} - \text{Received Payment}$$

* **Mandatory Regression Baseline (Verified across all language labels):**
  * Gross weight: `10 quintals` (`1000 kg`)
  * Weight deduction: `20 kg` (`0.20 quintals`)
  * Net weight: `9.80 quintals` (`980 kg`)
  * Agreed unit price: `₹2,400 / quintal`
  * Additional monetary charges: `₹200`
  * Received payment: `₹22,500`
  * **Expected Payment:** `9.80 × 2400 − 200 = ₹23,320.00`
  * **Payment Difference (Shortfall):** `23320.00 − 22500.00 = ₹820.00`
* **Zero Silent Guessing:** Missing or ambiguous deductions, tare weights, or charges are never defaulted to zero.
* **Strict Farmer Confirmation Gate:** Calculations are blocked until the farmer explicitly confirms extracted values.

### Scope Boundary & Hackathon Rules
* All code written for PantaSaakshi during this sprint is built fresh for Gemini 4 Sprints Hyderabad in compliance with event rules regarding existing prototypes and previous work.
* **No unverified claims:** Documentation and UI copy must not invent concurrent-user capacity numbers or claim real-world farmer adoption statistics. Discrepancies must **never** be framed as proof of fraud.

---

## 1. Google Agent Skills Identification & Usage

| Skill Area | Purpose in PantaSaakshi | Target Phase(s) |
| :--- | :--- | :--- |
| **Gemini API / SDK Best Practices** | Multimodal `response_schema` extraction, audio/image ingestion, model evaluation, error handling (`429`/`503`/timeout) | Phases 1, 3, 4 |
| **Cloud Run Deployment** | `Dockerfile` optimization, `$PORT` binding, scale-to-zero/min-instances config, Secret Manager injection | Phase 6 |
| **Web / Frontend Accessibility & Responsive UI** | Mobile-first React/Tailwind patterns, accessible touch targets, clean layout verification | Phases 2, 5 |

---

## 2. MVP vs. Stretch Goals

### Mandatory MVP (Must Ship Before Dec 29, 2026, 11:59 PM IST)
* Scalable multilingual architecture supporting 23 Indian languages, with **Telugu as the default** and instant switching among 12 Tier 1 languages.
* Centralized language registry (`/api/languages`) and automatic question-language detection (scripts, transliterated Roman text, code-mixed speech).
* Large accessible microphone button, recognizable agricultural crop photographs, and complete crop dropdown.
* Receipt photo upload, audio file upload, and guided **6-step manual entry** with an optional full form toggle.
* Backend FastAPI service with **Gemini 4 Hydrogen** structured JSON extraction, strict uncertain-field flagging, and farmer confirmation screen.
* **Python `Decimal` calculation engine** passing the `₹23,320` / `₹820` regression test across all languages.
* Non-blocking large-discrepancy warnings.
* Versioned official **MSP JSON dataset** (crop, variety, marketing season, source URL) clearly distinguished from market price and payment discrepancy.
* Floating conversational chatbot with **automatic question-language detection** (Telugu, English, Hindi, Tamil, etc., independent of UI language).
* **Gemini 3.8 Flash-Lite TTS (`Kore` voice)** with automatic spoken responses for voice questions, on-demand audio for typed questions, audio replay, in-memory audio caching, bounded audio-only retry tokens, and graceful `429`/`503`/timeout handling.
* Secure media validation and privacy-conscious temporary in-memory processing.
* Containerized `Dockerfile` deployed to **Google Cloud Run** with **Secret Manager**.
* Automated regression tests (`pytest` + frontend smoke checks) and controlled load test report.

### Stretch Goals (Only After MVP Is Deployed & Verified)
* Client-side receipt image auto-crop / contrast enhancement preview.
* Printable / shareable visual payment summary card (image download in regional languages).
* Extended mandi slang glossary for additional Telangana, Andhra, and northern mandi districts.
* Offline-first PWA shell for the deterministic manual calculator.

---

## 3. Phased Engineering Timeline (~36 Hours)

| Phase | Focus Area | Est. Time | Target Completion (IST) |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Setup, Tier 3 Auth & Repo Scaffold | 2 hrs | Dec 28, 2:00 PM |
| **Phase 1** | Multilingual Benchmarking, Gemini Model Selection & TTS Verification | 3 hrs | Dec 28, 5:00 PM |
| **Phase 2** | Deterministic Financial Engine & MSP Dataset | 3 hrs | Dec 28, 8:00 PM |
| **Phase 3** | FastAPI Backend, Multimodal Extraction & Security | 5 hrs | Dec 29, 1:00 AM |
| **Phase 4** | Multilingual Conversational Chatbot & Reliable Audio Pipeline | 4 hrs | Dec 29, 5:00 AM |
| **Phase 5** | Mobile-First Multilingual React Frontend & HITL UX | 8 hrs | Dec 29, 1:00 PM |
| **Phase 6** | Docker, Cloud Run, Secret Manager & Testing | 5 hrs | Dec 29, 6:00 PM |
| **Phase 7** | Controlled Load Testing, Polish & Submission | 4 hrs | Dec 29, 10:00 PM |
| **Buffer** | Final QA & Early Submission Safety Margin | ~2 hrs | Dec 29, 11:59 PM |

---

## Phase 0: Workspace Setup, Account Verification & Scaffold (Completed ✅)
- Initialized clean monorepo with strict `.gitignore` preventing secret or media leakage.
- Verified Tier 3 frictionless hackathon configuration.
- Scaffolded FastAPI backend, React + Vite + Tailwind CSS frontend, and verified local builds.

---

## Phase 1: Gemini Model Evaluation & Multilingual Integration Benchmarking

1. **Objective:** Evaluate **Gemini Helium**, **Gemini 4 Hydrogen**, and **Gemini 4 Neon** across extraction accuracy, structured output reliability, latency, and token efficiency. Confirm **Gemini 3.8 Flash-Lite TTS (`Kore` voice)**. Establish multilingual registry and detection.
2. **Tasks:**
   * Build centralized Indian Language Registry (22 Eighth Schedule + English = 23 languages) with 12 Tier 1 priority languages and documented Tier 2 fallbacks.
   * Implement independent question language detection (Unicode script inspection + transliterated Roman keywords).
   * Evaluate Gemini Helium, Gemini 4 Hydrogen, and Gemini 4 Neon in `docs/model-benchmark.md`.
   * Formulate 8-test benchmark suite covering Telugu numerical accuracy (10 vs 100, 100 vs 1000), mixed units, missing financial values, unclear receipts, conversational help, audio generation, and multilingual extraction.
   * Verify all guardrails in mocked tests. Present live API plan and pause for user approval.
3. **Technologies & Skills:** Google GenAI SDK, Gemini 4 Hydrogen, Gemini Helium, Gemini 4 Neon, Gemini 3.8 Flash-Lite TTS (`Kore`), Gemini API Agent Skill.
4. **Expected Deliverables:** `docs/model-benchmark.md`, `backend/app/core/languages.py`, `backend/app/services/language_detector.py`, `tests/test_languages.py`, `tests/test_benchmark_suite.py`.
5. **Acceptance Criteria:** 100% mocked test pass; zero mathematical calculation inside LLM; exact call count presented (< 10 calls, < 2,500 tokens).
6. **Dependencies:** Phase 0 complete.
7. **Estimated Implementation Time:** 3 hours.

---

## Phase 2: Deterministic Financial Engine & Official MSP Dataset

1. **Objective:** Build the zero-error Python `Decimal` calculation engine, unit normalization module, and versioned official MSP dataset.
2. **Tasks:**
   * Create `data/msp_rates.json` with version metadata (`version`, `last_verified`, `marketing_season`, `crop_id`, `english_name`, `telugu_name`, `hindi_name`, `variety`, `msp_inr_per_quintal`, `source_url`) sourced from official MoA&FW/PIB/CACP releases.
   * Implement `backend/app/calculator.py` using `decimal.Decimal` (`ROUND_HALF_UP`, `0.01` precision):
     * Unit normalization (`kg`, `quintal`, `metric_ton`, `bag` requiring explicit `kg_per_bag`).
     * `net_weight = gross_weight - weight_deduction`.
     * `expected_payment = (net_weight * agreed_unit_price) - additional_monetary_charges`.
     * `payment_difference = expected_payment - received_payment`.
     * MSP comparison (strictly labeled as *Official MSP Benchmark*, distinct from *Market Price* and *Payment Discrepancy*).
   * Implement non-blocking large-discrepancy warnings (e.g., if deduction or shortfall exceeds configurable threshold, flag warning without blocking user).
   * Add Pydantic schemas enforcing validation (reject negative weights, missing bag weights, non-finite numbers).
3. **Technologies & Skills:** Python `decimal`, Pydantic v2, `pytest`.
4. **Expected Deliverables:** `calculator.py`, `schemas.py`, `msp_rates.json`, and `tests/test_calculator.py`.
5. **Acceptance Criteria:** 100% pass rate on all unit normalization and arithmetic tests; zero `float` usage anywhere in financial paths.
6. **Test Cases:**
   * **Mandatory Regression:** `10 qtl` gross, `20 kg` deduction, `₹2,400/qtl`, `₹200` charges, `₹22,500` received → Net `9.80 qtl`, Expected `₹23,320.00`, Shortfall `₹820.00`.
   * Overpayment scenario (negative difference shown clearly as *Excess Received*).
   * `bag` unit without `kg_per_bag` returns structured validation prompt (never guessed).
7. **Dependencies:** Phase 1 complete.
8. **Estimated Implementation Time:** 3 hours.

---

## Phase 3: FastAPI Backend, Multimodal Extraction & Security

1. **Objective:** Expose secure, validated REST endpoints for receipt/audio extraction, calculation, and MSP lookup with strict temporary in-memory media handling.
2. **Tasks:**
   * Implement `/api/extract/receipt` (image upload) and `/api/extract/audio` (audio upload/recording) using the selected Gemini model with strict `response_schema`.
   * Enforce system prompt rule: *"Never calculate totals, never invent missing values, mark uncertain fields explicitly."*
   * Implement media validation middleware: MIME allowlist (`jpeg`, `png`, `webp`, `mp3`, `wav`, `ogg`, `webm`, `m4a`), max file size cap (e.g., 10 MB), zero permanent disk persistence (in-memory processing only).
   * Implement `/api/calculate` (deterministic `Decimal` verification) and `/api/msp` (filterable by crop/variety).
   * Add structured logging excluding PII, raw audio, and receipt images.
3. **Technologies & Skills:** FastAPI, Python-Multipart, Pydantic, Google GenAI SDK, Gemini API Skill.
4. **Expected Deliverables:** Complete FastAPI backend with OpenAPI docs (`/docs`) and integration tests.
5. **Acceptance Criteria:** Invalid MIME types or oversized files rejected with HTTP `400`/`413`; uncertain fields returned cleanly with confidence flags.
6. **Test Cases:** Upload valid receipt image → JSON with `missing_or_ambiguous_fields`; upload `.exe` disguised as `.jpg` → rejected; upload audio with missing bag weight → flagged for farmer confirmation.
7. **Dependencies:** Phases 1 and 2 complete.
8. **Estimated Implementation Time:** 5 hours.

---

## Phase 4: Grounded Conversational Chatbot & Multilingual Audio Pipeline

1. **Objective:** Build the language-detecting farmer assistant and resilient **Gemini 3.8 Flash-Lite TTS (`Kore`)** pipeline with caching and graceful error recovery.
2. **Tasks:**
   * Implement `/api/chat` grounded strictly in the active transaction payload + `msp_rates.json`.
   * Auto-detect question language independently of UI language toggle (Telugu, Hindi, Tamil, English, transliterated).
   * Guardrails: Distinguish MSP vs. market price vs. payment discrepancy; never assert that a discrepancy proves fraud.
   * Implement `/api/tts` using **Gemini 3.8 Flash-Lite TTS (`Kore` voice)**:
     * **In-memory LRU/TTL audio cache** keyed by `(text_hash, language, voice)`.
     * **Bounded audio-only retry tokens** (max 2 retries with exponential backoff) so TTS failures never fail the underlying text response.
     * Graceful handling of HTTP `429`, `503`, and upstream timeouts with friendly Indic fallback notices.
3. **Technologies & Skills:** FastAPI, Gemini 4 Hydrogen, Gemini 3.8 Flash-Lite TTS (`Kore`), Python `asyncio` / caching.
4. **Expected Deliverables:** `/api/chat`, `/api/tts`, and unit tests for caching, retry bounds, and error fallbacks.
5. **Acceptance Criteria:** Voice questions trigger automatic spoken playback; typed questions offer on-demand audio button; repeated phrase hits cache (0 extra TTS calls); `429`/`503` returns structured fallback without crashing UI.
6. **Dependencies:** Phases 1, 2, and 3 complete.
7. **Estimated Implementation Time:** 4 hours.

---

## Phase 5: Mobile-First Multilingual React Frontend & Farmer UX

1. **Objective:** Build an accessible, visual, mobile-first and desktop-responsive web application tailored for farmers with limited literacy across India.
2. **Tasks:**
   * **Header & Language Switch:** Telugu-first default with full dropdown for 12 Tier 1 languages, full-browser responsive layout.
   * **Multimodal Input Hub:**
     * Large accessible microphone button with live recording state.
     * Receipt photo upload/camera capture button + preview.
     * Audio file upload button (for WhatsApp voice notes / call recordings).
   * **Guided 6-Step Manual Entry + Optional Full Form Toggle:**
     1. Crop selection (large recognizable crop photos + complete searchable dropdown).
     2. Gross weight & unit selector (`kg`, `quintal`, `metric_ton`, `bag` with weight prompt).
     3. Weight deduction (optional, default `0`).
     4. Agreed unit price.
     5. Additional monetary charges (optional, e.g., *hamali*, transport).
     6. Actual received payment.
   * **Uncertain Field Resolution & Farmer Confirmation Screen:** Highlight `low`-confidence or missing extracted fields for one-tap editing before showing final verdict.
   * **Results & Discrepancy View:** Clear breakdown (Net Weight, Expected Payment, Received Payment, Difference), official MSP benchmark badge (clearly separated from market price), non-blocking large-discrepancy warning, and **Replay Audio** button.
   * **Floating Conversational Chatbot:** Accessible drawer/widget supporting both voice and typed queries with automatic spoken reply for voice questions and on-demand audio button for typed answers.
3. **Technologies & Skills:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons, MediaRecorder API.
4. **Expected Deliverables:** Complete interactive frontend connected to live FastAPI endpoints.
5. **Acceptance Criteria:** Works seamlessly at `360px` mobile width and `1440px` desktop width; touch targets ≥ 44px; full Indic language labels; no horizontal scroll overflow.
6. **Dependencies:** Phases 3 and 4 API contracts ready.
7. **Estimated Implementation Time:** 8 hours.

---

## Phase 6: Containerization, Cloud Run Deployment & Secret Manager

1. **Objective:** Package PantaSaakshi into a production-ready Docker container and deploy to **Google Cloud Run** using **Secret Manager**.
2. **Tasks:**
   * Multi-stage `Dockerfile`: build Vite frontend static bundle → serve via FastAPI `StaticFiles` alongside `/api/*` endpoints (single container, zero CORS complexity).
   * Bind `uvicorn` to `0.0.0.0:$PORT` (default `8080`).
   * Store `GEMINI_API_KEY` in **Google Cloud Secret Manager** and inject via `--set-secrets` at deploy time.
   * Configure least-privilege Cloud Run service account, memory/CPU limits, `--timeout=60`, and clean `--concurrency`.
   * Run automated regression test suite against the live Cloud Run URL.
3. **Technologies & Skills:** Docker, Google Cloud Run, Google Secret Manager, Cloud Run Deployment Skill.
4. **Expected Deliverables:** Live HTTPS Cloud Run URL serving both UI and API securely.
5. **Acceptance Criteria:** Zero secrets in image layers or frontend JS; `/health` returns `200 OK`; live regression test (`₹23,320` / `₹820`) passes on Cloud Run.
6. **Dependencies:** Phases 3, 4, and 5 complete.
7. **Estimated Implementation Time:** 5 hours.

---

## Phase 7: Controlled Load Testing, Final Polish & Submission Prep

1. **Objective:** Validate stability under controlled concurrent requests, polish visual details, and prepare accurate hackathon submission materials.
2. **Tasks:**
   * Run a small controlled load test (e.g., 5–15 concurrent virtual users hitting `/health`, `/api/calculate`, `/api/msp`, `/api/languages`) and record observed latency/error rate honestly.
   * Verify graceful `429`/`503`/timeout UI feedback.
   * Record a crisp demo video (2–3 min) showcasing: Telugu voice input, receipt upload, `₹23,320` / `₹820` calculation, MSP distinction, floating chatbot with `Kore` voice, and live Cloud Run URL.
   * Finalize `README.md` (setup, architecture, model benchmark summary, disclaimers, honest limitations).
3. **Technologies & Skills:** `httpx` async load script, Chrome DevTools.
4. **Expected Deliverables:** Load test summary, demo video, finalized README, submitted hackathon entry.
5. **Acceptance Criteria:** Zero unhandled exceptions during controlled load test; all submission checklist items completed.
6. **Dependencies:** Phase 6 complete.
7. **Estimated Implementation Time:** 4 hours (+ ~2 hr buffer before 11:59 PM IST).
