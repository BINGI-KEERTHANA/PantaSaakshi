# PantaSaakshi (పంటసాక్షి) — Phased Engineering Implementation Plan

**Event:** Gemini 4 Sprints Hyderabad  
**Start Time:** Monday, December 28, 2026, 11:55 AM IST  
**Submission Deadline:** Tuesday, December 29, 2026, 11:59 PM IST (~36 hours total)  
**Target Environment:** Tier 3 Frictionless Hackathon Account (no personal billing, zero exposed API keys)  
**Stack:** React + TypeScript + Vite + Tailwind CSS | Python + FastAPI + Pydantic + `Decimal` | Google Cloud Run + Secret Manager  

---

## 0. Architectural Guardrails & Non-Negotiable Constraints

### AI Configuration
* **Primary Multimodal Candidate:** **Gemini 4 Hydrogen** evaluated for receipt OCR extraction, Telugu/English voice understanding, and conversational farmer assistance.
* **Controlled Model Benchmarking:** Before locking the production model, run a fixed benchmark across available Gemini models in the assigned Tier 3 hackathon account measuring:
  1. Field-level extraction accuracy (crop, gross weight, weight deduction, rate, charges, received amount) on printed and handwritten slips.
  2. Telugu + code-mixed *Telugish* audio comprehension accuracy.
  3. End-to-end latency (p50 / p95).
* **Text-to-Speech (TTS):** **Gemini 3.8 Flash-Lite TTS** configured with the **`Kore`** voice for calm, friendly, and clearly paced Telugu and English responses.
* **Account & Secret Safety:** Use **only** the assigned Tier 3 frictionless hackathon account. Never enable personal billing. Never hardcode or expose API keys in frontend bundles, Git commits, or logs. Store secrets exclusively in **Google Cloud Secret Manager** for Cloud Run deployment.

### Deterministic Financial Accuracy (Python `Decimal`)
The LLM **must never** compute authoritative totals or invent missing values. All calculations execute exclusively in Python using `decimal.Decimal` with `ROUND_HALF_UP`:

$$\text{Net Weight} = \text{Gross Weight} - \text{Weight Deduction}$$

$$\text{Expected Payment} = (\text{Net Weight} \times \text{Agreed Unit Price}) - \text{Additional Monetary Charges}$$

$$\text{Payment Difference} = \text{Expected Payment} - \text{Received Payment}$$

* **Mandatory Regression Baseline:**
  * Gross weight: `10 quintals` (`1000 kg`)
  * Weight deduction: `20 kg` (`0.20 quintals`)
  * Net weight: `9.80 quintals` (`980 kg`)
  * Agreed unit price: `₹2,400 / quintal`
  * Additional monetary charges: `₹200`
  * Received payment: `₹22,500`
  * **Expected Payment:** `9.80 × 2400 − 200 = ₹23,320.00`
  * **Payment Difference (Shortfall):** `23320.00 − 22500.00 = ₹820.00`

### Scope Boundary & Hackathon Rules
* All code written for PantaSaakshi during this sprint is built fresh for Gemini 4 Sprints Hyderabad in compliance with event rules regarding existing prototypes and previous work.
* **No unverified claims:** Documentation and UI copy must not invent concurrent-user capacity numbers or claim real-world farmer adoption statistics. Discrepancies must **never** be framed as proof of fraud.

---

## 1. Google Agent Skills Identification & Usage

From the official **Google Cloud / Google Agent Skills** ecosystem recommended for Gemini sprints, the following verified skill categories map directly to our implementation phases (verify exact repo slugs inside the organizer's provided skills repo link before installation):

> **Note:** To avoid inventing unverified skill names, install skills directly from the organizer-recommended Google Agent Skills repository using its standard CLI (`npx skills add` or the organizer's provided install command) after listing available skills in the repo. Below are the exact functional areas to pull and the phases where they apply:

| Skill Area | Purpose in PantaSaakshi | Target Phase(s) |
| :--- | :--- | :--- |
| **Gemini API / SDK Best Practices** | Multimodal `response_schema` extraction, audio/image ingestion, model evaluation, error handling (`429`/`503`/timeout) | Phases 1, 3, 4 |
| **Cloud Run Deployment** | `Dockerfile` optimization, `$PORT` binding, scale-to-zero/min-instances config, Secret Manager injection | Phase 6 |
| **Web / Frontend Accessibility & Responsive UI** | Mobile-first React/Tailwind patterns, accessible touch targets, clean layout verification | Phases 2, 5 |

**Standard Installation Workflow:**
1. Clone or inspect the organizer-provided Google Agent Skills repository to list exact skill names.
2. Install only the needed skills into the project workspace before starting Phase 1.
3. Reference installed `SKILL.md` guidelines during Gemini integration and Cloud Run deployment.

---

## 2. MVP vs. Stretch Goals

### Mandatory MVP (Must Ship Before Dec 29, 2026, 11:59 PM IST)
* Telugu-first responsive UI with instant English language switching (desktop & mobile full-browser layout).
* Large microphone button, recognizable agricultural crop photographs, complete crop dropdown, and large touch-friendly action buttons.
* Receipt photo upload, audio file upload, and guided **6-step manual entry** with an optional full form toggle.
* Backend FastAPI service with **Gemini 4 Hydrogen** (or benchmark winner) structured JSON extraction, strict uncertain-field flagging, and farmer confirmation screen.
* **Python `Decimal` calculation engine** passing the `₹23,320` / `₹820` regression test and unit normalization (`kg`, `quintal`, `metric_ton`, `bag` with explicit weight).
* Non-blocking large-discrepancy warnings.
* Versioned official **MSP JSON dataset** (crop, variety, marketing season, source URL) clearly distinguished from market price and payment discrepancy.
* Floating conversational chatbot with **automatic question-language detection** (Telugu, English, and transliterated Telugu independent of UI language).
* **Gemini 3.8 Flash-Lite TTS (`Kore` voice)** with automatic spoken responses for voice questions, on-demand audio for typed questions, audio replay, in-memory audio caching, bounded audio-only retry tokens, and graceful `429`/`503`/timeout handling.
* Secure media validation and privacy-conscious temporary in-memory processing.
* Containerized `Dockerfile` deployed to **Google Cloud Run** with **Secret Manager**.
* Automated regression tests (`pytest` + frontend smoke checks) and controlled load test report.

### Stretch Goals (Only After MVP Is Deployed & Verified)
* Client-side receipt image auto-crop / contrast enhancement preview.
* Printable / shareable visual payment summary card (image download in Telugu/English).
* Extended mandi slang glossary for additional Telangana districts.
* Offline-first PWA shell for the deterministic manual calculator.

---

## 3. Phased Engineering Timeline (~36 Hours)

| Phase | Focus Area | Est. Time | Target Completion (IST) |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Setup, Tier 3 Auth & Repo Scaffold | 2 hrs | Dec 28, 2:00 PM |
| **Phase 1** | Gemini Model Benchmark & Audio TTS Verification | 3 hrs | Dec 28, 5:00 PM |
| **Phase 2** | Deterministic Financial Engine & MSP Dataset | 3 hrs | Dec 28, 8:00 PM |
| **Phase 3** | FastAPI Backend, Multimodal Extraction & Security | 5 hrs | Dec 29, 1:00 AM |
| **Phase 4** | Conversational Chatbot & Reliable Audio Pipeline | 4 hrs | Dec 29, 5:00 AM |
| **Phase 5** | Telugu-First Responsive React Frontend & HITL UX | 8 hrs | Dec 29, 1:00 PM |
| **Phase 6** | Docker, Cloud Run, Secret Manager & Testing | 5 hrs | Dec 29, 6:00 PM |
| **Phase 7** | Controlled Load Testing, Polish & Submission | 4 hrs | Dec 29, 10:00 PM |
| **Buffer** | Final QA & Early Submission Safety Margin | ~2 hrs | Dec 29, 11:59 PM |

---

## Phase 0: Workspace Setup, Account Verification & Scaffold

1. **Objective:** Establish a clean, version-controlled monorepo wired to the assigned Tier 3 hackathon account with zero exposed secrets and installed Google Agent Skills.
2. **Tasks:**
   * Initialize Git repository (`frontend/`, `backend/`, `data/`, `tests/`, `docs/`).
   * Verify Tier 3 frictionless hackathon account access and confirm personal billing is disabled.
   * Create `.env.example` (never commit `.env`); configure `.gitignore` for secrets, virtualenvs, `node_modules`, and temp media.
   * Install verified Google Agent Skills from the organizer's repository.
   * Scaffold FastAPI (`backend/app/main.py`) and Vite + React + TypeScript + Tailwind CSS (`frontend/`).
3. **Technologies & Skills:** Git, Python 3.11+, Node.js 20+, Vite, React, TypeScript, Tailwind CSS, FastAPI, Google Agent Skills.
4. **Expected Deliverables:** Clean runnable skeleton (`GET /health` returns `200 OK`; frontend renders responsive bilingual shell).
5. **Acceptance Criteria:** Both frontend and backend start locally with zero errors; secret scan shows zero API keys in tracked files.
6. **Test Cases:** Verify `/health` response; verify `.gitignore` blocks `.env` and sample receipt images.
7. **Dependencies:** Assigned Tier 3 hackathon credentials.
8. **Estimated Implementation Time:** 2 hours.

---

## Phase 1: Gemini Model Evaluation & TTS (`Kore`) Verification

1. **Objective:** Select the optimal Gemini model for extraction/chat via controlled testing and confirm **Gemini 3.8 Flash-Lite TTS (`Kore` voice)** works reliably in Telugu and English.
2. **Tasks:**
   * Assemble a small synthetic test pack (no private farmer PII):
     * 3 printed/handwritten-style mock receipts (English + Telugu + mixed numerals).
     * 3 short audio clips (Telugu, English, transliterated/code-mixed *Telugish*).
   * Run controlled benchmark comparing **Gemini 4 Hydrogen** against other available Gemini models on the Tier 3 account for JSON extraction accuracy and latency (p50/p95).
   * Document model choice and rationale in `docs/model_benchmark.md`.
   * Run smoke test of **Gemini 3.8 Flash-Lite TTS** with `voice="Kore"` on Telugu and English sample payment summaries; verify clarity, pacing, and tone.
3. **Technologies & Skills:** Google GenAI SDK, Gemini 4 Hydrogen, Gemini 3.8 Flash-Lite TTS (`Kore`), Gemini API Agent Skill.
4. **Expected Deliverables:** `docs/model_benchmark.md` + reusable benchmark script.
5. **Acceptance Criteria:** Selected model achieves accurate field extraction with strict JSON schema and predictable latency; `Kore` voice outputs intelligible, calm Telugu and English audio.
6. **Test Cases:** Receipt with `10 quintals`, `20 kg` deduction, `₹2,400/qtl`, `₹200` charges, `₹22,500` received extracts exact numbers without doing math; TTS returns playable audio bytes.
7. **Dependencies:** Phase 0 complete.
8. **Estimated Implementation Time:** 3 hours.

---

## Phase 2: Deterministic Financial Engine & Official MSP Dataset

1. **Objective:** Build the zero-error Python `Decimal` calculation engine, unit normalization module, and versioned official MSP dataset.
2. **Tasks:**
   * Create `data/msp_rates.json` with version metadata (`version`, `last_verified`, `marketing_season`, `crop_id`, `english_name`, `telugu_name`, `variety`, `msp_inr_per_quintal`, `source_url`) sourced from official MoA&FW/PIB/CACP releases.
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
   * Exact rounding edge case (`0.1` + `0.2` quintal math).
7. **Dependencies:** Phase 0 complete.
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

## Phase 4: Grounded Conversational Chatbot & Reliable Audio Pipeline

1. **Objective:** Build the language-detecting farmer assistant and resilient **Gemini 3.8 Flash-Lite TTS (`Kore`)** pipeline with caching and graceful error recovery.
2. **Tasks:**
   * Implement `/api/chat` grounded strictly in the active transaction payload + `msp_rates.json`.
   * Auto-detect question language (**Telugu**, **English**, or **transliterated Telugu** such as *"naku entha ravali"*) independently of UI language toggle.
   * Guardrails: Distinguish MSP vs. market price vs. payment discrepancy; never assert that a discrepancy proves fraud.
   * Implement `/api/tts` using **Gemini 3.8 Flash-Lite TTS (`Kore` voice)**:
     * **In-memory LRU/TTL audio cache** keyed by `(text_hash, language, voice)`.
     * **Bounded audio-only retry tokens** (e.g., max 2 retries with exponential backoff) so TTS failures never fail the underlying text response.
     * Graceful handling of HTTP `429`, `503`, and upstream timeouts with friendly Telugu/English fallback notices.
3. **Technologies & Skills:** FastAPI, Gemini 4 Hydrogen, Gemini 3.8 Flash-Lite TTS (`Kore`), Python `asyncio` / caching.
4. **Expected Deliverables:** `/api/chat`, `/api/tts`, and unit tests for caching, retry bounds, and error fallbacks.
5. **Acceptance Criteria:** Voice questions trigger automatic spoken playback; typed questions offer on-demand audio button; repeated phrase hits cache (0 extra TTS calls); `429`/`503` returns structured fallback without crashing UI.
6. **Test Cases:** Ask transliterated Telugu question while UI is in English → responds in Telugu; simulate `429` from TTS → text answer renders immediately with retry button.
7. **Dependencies:** Phases 1, 2, and 3 complete.
8. **Estimated Implementation Time:** 4 hours.

---

## Phase 5: Telugu-First Responsive React Frontend & Farmer UX

1. **Objective:** Build an accessible, visual, mobile-first and desktop-responsive web application tailored for farmers with limited literacy.
2. **Tasks:**
   * **Header & Language Switch:** Telugu-first default (`తెలుగు` / `English` instant toggle), full-browser responsive layout.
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
3. **Technologies & Skills:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons, MediaRecorder API, Responsive Accessibility Skill.
4. **Expected Deliverables:** Complete interactive frontend connected to live FastAPI endpoints.
5. **Acceptance Criteria:** Works seamlessly at `360px` mobile width and `1440px` desktop width; touch targets ≥ 44px; full Telugu/English labels; no horizontal scroll overflow.
6. **Test Cases:** Complete 6-step manual regression entry (`10 qtl`, `20 kg`, `₹2,400`, `₹200`, `₹22,500`) → displays `₹23,320` expected & `₹820` shortfall; switch UI to English and back to Telugu; ask voice question in floating chatbot → auto-plays `Kore` audio.
7. **Dependencies:** Phases 3 and 4 API contracts ready.
8. **Estimated Implementation Time:** 8 hours.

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
6. **Test Cases:** Fresh incognito browser load on mobile and desktop viewports; upload sample receipt on live URL; confirm Cloud Logging captures latency without PII.
7. **Dependencies:** Phases 3, 4, and 5 complete.
8. **Estimated Implementation Time:** 5 hours.

---

## Phase 7: Controlled Load Testing, Final Polish & Submission Prep

1. **Objective:** Validate stability under controlled concurrent requests, polish visual details, and prepare accurate hackathon submission materials.
2. **Tasks:**
   * Run a small controlled load test (e.g., 5–15 concurrent virtual users hitting `/health`, `/api/calculate`, `/api/msp`) and record observed latency/error rate honestly (no extrapolated capacity claims).
   * Verify graceful `429`/`503`/timeout UI feedback.
   * Record a crisp demo video (2–3 min) showcasing: Telugu voice input, receipt upload, `₹23,320` / `₹820` calculation, MSP distinction, floating chatbot with `Kore` voice, and live Cloud Run URL.
   * Finalize `README.md` (setup, architecture, model benchmark summary, disclaimers, honest limitations).
3. **Technologies & Skills:** `locust` or `httpx` async load script, Chrome DevTools.
4. **Expected Deliverables:** Load test summary, polished demo video, finalized README, submitted hackathon entry.
5. **Acceptance Criteria:** Zero unhandled exceptions during controlled load test; all submission checklist items ticked prior to deadline.
6. **Test Cases:** Full end-to-end dry run of demo script on live Cloud Run URL.
7. **Dependencies:** Phase 6 complete.
8. **Estimated Implementation Time:** 4 hours (+ ~2 hr buffer before 11:59 PM IST).

---

## 4. Final Deployment Checklist

- [ ] Tier 3 frictionless hackathon account confirmed; personal billing **disabled**.
- [ ] `GEMINI_API_KEY` stored in **Google Cloud Secret Manager** and injected via `--set-secrets`.
- [ ] No `.env`, API keys, or test credentials in Git history or Docker image layers.
- [ ] Multi-stage `Dockerfile` builds cleanly and serves frontend + FastAPI on `$PORT`.
- [ ] Media validation enforces MIME allowlist and size limit; temp files processed in memory only.
- [ ] `pytest` regression suite passes (including `10 qtl`, `20 kg`, `₹2,400`, `₹200`, `₹22,500` → `₹23,320` expected / `₹820` shortfall).
- [ ] Official `msp_rates.json` includes crop, variety, marketing season, and source URL.
- [ ] Controlled load test executed; observed metrics recorded honestly without unverified capacity claims.
- [ ] Live HTTPS Cloud Run URL verified on both mobile and desktop viewports.

---

## 5. Final Hackathon Submission Checklist (Due Dec 29, 2026, 11:59 PM IST)

- [ ] Live **Cloud Run URL** accessible publicly without login walls.
- [ ] Public/accessible **Git repository** containing `research.md`, `plan.md`, `README.md`, backend, frontend, `Dockerfile`, and `tests/`.
- [ ] **Model Benchmark Summary** documenting Gemini 4 Hydrogen evaluation and **Gemini 3.8 Flash-Lite TTS (`Kore`)** selection.
- [ ] **Demo Video** clearly showing Telugu-first UX, multimodal extraction, HITL confirmation, deterministic `Decimal` math, MSP separation, and floating voice chatbot.
- [ ] **Compliance Statement:** Confirming original hackathon work, privacy-conscious temporary processing, no fabricated farmer adoption statistics, and clear disclaimer that discrepancies do not prove fraud.
- [ ] Submitted **well before 11:59 PM IST** (target: 10:30 PM IST) to avoid last-minute portal congestion.