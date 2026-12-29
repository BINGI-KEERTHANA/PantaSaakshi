# PantaSaakshi (పంటసాక్షి) — AI Crop Payment Witness

**Event:** Google Gemini 4 Sprints Hyderabad
**Domain:** AgriTech / Post-Sale Financial Transparency / Multimodal Voice AI
**Target Region:** Pan-India (Telugu-First Default, Fully Localized in Telugu, English & Hindi, 23 Scheduled Languages Registered)
**Status:** Phase 8B (Final Localization, Simplified Language Selector, Tare Deduction Guardrails & E2E Verification) Completed & Verified

---

## 🌾 Overview & Problem Statement

### The Real-World Challenge for Indian Smallholder Farmers
Across India, over 140 million small and marginal farmers bring their produce to regulated APMC mandis, local *rythu bazars*, or village aggregators. During post-sale settlement, farmers routinely face systemic financial leakage due to:
- **Hidden Weighing Deductions (*Karda* / *Dhalta*):** Arbitrary weight cuts (e.g., deducting 20 kg per 10 quintals for moisture or bag weight without clear justification).
- **Trader Commission & Unofficial Cuts (*Hamali* / *Palla*):** Loading and handling fees deducted from the farmer's gross payment even when rules require the buyer to bear them.
- **Minimum Support Price (MSP) Ignorance:** Farmers frequently sell produce below the statutory MSP set by the Government of India simply because they lack real-time access to verified rates for their crop grade.
- **Delayed & Confusing Cash Settlements:** Hand-scribbled slips (*kacha parchi*), verbal rate agreements in local dialects, and partial bank transfers make it difficult for farmers to verify whether they received the correct payment or suffered an unauthorized shortfall.

### PantaSaakshi's Solution
**PantaSaakshi (పంటసాక్షి — "Crop Witness")** serves as an incorruptible, multimodal post-sale payment verification witness built on **Google Gemini 4**. Farmers simply record a voice note in their native tongue or photograph their handwritten receipt. PantaSaakshi parses the transaction, deterministically computes expected payments using **Python `Decimal` arithmetic**, verifies the rate against the **official 2026–27 Government of India MSP dataset**, highlights any shortfall, and speaks the results back in a natural Telugu voice powered by **Gemini 3.8 Flash Lite TTS with Kore voice**.

---

## 🧭 End-to-End Farmer Workflows

1. **🎙️ Multimodal Voice Recording Workflow:**
   - Tap the large microphone card to record transaction details in natural spoken Telugu, Hindi, or English.
   - Real-time frequency waveform (`useAudioVisualizer.ts`) powered by the Web Audio API.
   - Ingests audio through `POST /api/voice/extract` using `gemini-4-hydrogen`.
   - Transcribes spoken numbers, local crop names (e.g., వరి / *vari*), weights, deductions, and amounts.
   - Flags missing or ambiguous units and presents an editable verification form.

2. **📸 Handwritten Receipt Photo Workflow:**
   - Take or upload a photo of the handwritten trader slip (*kacha parchi*).
   - Ingests images through `POST /api/receipts/extract` using `gemini-4-hydrogen`.
   - Extracts handwritten numbers, weighbridge tare, and rate notations.
   - Safeguards against unreadable slips: never guesses or replaces missing values with zero.

3. **📝 Guided 6-Step Manual Wizard:**
   - Designed for low-literacy farmers with large touch targets ($\ge 44$px) and high-contrast outdoor visibility.
   - Step 1: Crop Selection with approved photographic cards (Paddy, Maize, Cotton, Groundnut) or complete 34-crop MSP catalog.
   - Step 2: Gross Weight input with quintal/kg conversion.
   - Step 3: Weighing Deduction with explicit unit selector pills (`kg`, `quintal`, `bags`).
   - Step 4: Agreed Price per Quintal, Bag, or Kg.
   - Step 5: Handling & Loading Charges (*Hamali*).
   - Step 6: Received Payment.

4. **⚠️ Farmer Confirmation Guardrail:**
   - Strict architectural rule: calculations are never treated as final until the farmer explicitly confirms the extracted values.
   - Prevents unverified AI hallucinations or ambiguous acoustic misinterpretations from becoming binding financial numbers.

5. **💰 Deterministic Payment Result & MSP Comparison:**
   - Net weight calculated as $\text{Gross} - \text{Tare Deduction}$.
   - Expected Payment calculated as $(\text{Net Weight} \times \text{Agreed Rate}) - \text{Authorized Charges}$.
   - Shortfall computed as $\text{Expected Payment} - \text{Received Payment}$.
   - Automatic comparison with the official 2026–27 MSP benchmark (e.g., Paddy Common ₹2,441/qtl vs ₹2,400 agreed rate $\rightarrow$ ₹41/qtl below MSP).

6. **🤖 Floating Conversational Farmer Assistant:**
   - Approachable smiling paddy-sprout mascot docked across all application pages.
   - Supports natural typed and spoken questions with bounded temporary multi-turn conversation memory.
   - Grounded strictly in official MSP data v2026.12.1 and Python Decimal math.
   - Natural spoken answers generated via dedicated `gemini-3.8-flash-lite-tts` with Kore voice.
   - Audio controls: cached replay token, pause/stop, and on-demand audio generation.


---

## 🛡️ Core Architectural Guardrails

1. **No Silent Zero Replacement:**
   If a financial value, tare deduction, or charge is missing, unreadable, or ambiguous, the system **never** silently replaces it with `0`. The system explicitly flags it and requests farmer clarification.
2. **Farmer Confirmation Required:**
   No financial calculation is treated as authoritative until the farmer reviews and confirms the extracted values. Unconfirmed transactions are strictly marked as provisional.
3. **Zero Floating-Point Math:**
   All monetary and weight calculations execute in Python using `decimal.Decimal` with explicit quantization. Passes the mandatory regression baseline:
   - 10 quintals gross, 20 kg deduction, ₹2,400/qtl agreed rate, ₹200 hamali, ₹22,500 received $\rightarrow$ Net 9.80 quintals, Expected ₹23,320.00, Shortfall ₹820.00.
4. **Backend-Only Confidential Keys:**
   Gemini API keys are never bundled in frontend JavaScript or exposed via public endpoints. Keys are managed exclusively on the backend and injected via Google Cloud Secret Manager in production.
5. **Privacy-Preserving Media Handling:**
   Receipt photos and voice recordings are processed in memory and never persisted permanently to disk without consent.

---

## 🏗️ Project Architecture

```
PantaSaakshi/
├── backend/                  # FastAPI + Pydantic backend service
│   ├── app/
│   │   ├── core/             # Configuration & environment management (Pydantic BaseSettings)
│   │   │   ├── config.py
│   │   ├── schemas/          # Strict Pydantic models (Decimal validation & guardrails)
│   │   │   ├── health.py
│   │   │   └── financial.py
│   │   ├── services/         # Deterministic calculation engine & unit normalizers
│   │   │   └── calculator.py
│   │   └── main.py           # FastAPI entrypoint, CORS, and health endpoints
│   └── requirements.txt      # Backend Python dependencies
├── frontend/                 # React + TypeScript + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/       # Accessible, farmer-friendly UI components
│   │   │   ├── Header.tsx    # Bilingual header with Telugu default & quick toggle
│   │   │   ├── FarmerNotice.tsx # Confirmation guardrail interactive indicator
│   │   │   ├── HealthCard.tsx   # Live backend connectivity monitor
│   │   │   └── PhaseZeroOverview.tsx # Foundation principles & regression baseline visual
│   │   ├── locales/          # Localization dictionaries (Telugu default, English toggle)
│   │   │   ├── te.ts         # Telugu (Default)
│   │   │   ├── en.ts         # English
│   │   │   └── index.ts      # useLocalization hook
│   │   ├── types/            # TypeScript interfaces for financial & locale data
│   │   │   ├── financial.ts
│   │   │   └── localization.ts
│   │   ├── App.tsx           # Main application view
│   │   ├── index.css         # Tailwind directives & high-contrast outdoor styles
│   │   └── main.tsx          # React DOM entrypoint
│   ├── package.json
│   ├── tailwind.config.js    # Custom agri color palette & touch target specs
│   └── vite.config.ts        # Vite configuration with backend API proxy
├── data/                     # Versioned official MSP datasets (Phases 2+)
├── docs/                     # Architectural reports and model benchmark documentation
├── tests/                    # Pytest test suite
│   ├── test_health.py        # System health and secret isolation tests
│   └── test_calculator.py    # Deterministic Decimal calculation & guardrail tests
├── .env.example              # Sanitized environment configuration template
├── .gitignore                # Comprehensive secret, build, and media exclusions
├── .dockerignore             # Docker build exclusions
├── pytest.ini                # Pytest configuration
├── research.md               # Product research and domain findings
├── plan.md                   # Phased engineering roadmap (~36-hour sprint)
└── progress.md               # Implementation progress tracking
```

---

## 🚀 Quickstart & Verification

### Prerequisites
- Python 3.11+ (Python 3.13 tested)
- Node.js 20+ (Node v24 tested) & npm

### 1. Backend Setup & Test Execution
```bash
# Activate virtual environment
source .venv/bin/activate

# Run backend unit and regression tests
pytest tests/ -v
```

### 2. Frontend Type Checking & Production Build
```bash
cd frontend

# Verify TypeScript compilation and production bundle build
npm run build
```

### 3. Local Development Servers
```bash
# Terminal 1: Backend FastAPI (port 8080)
source .venv/bin/activate
uvicorn backend.app.main:app --host 0.0.0.0 --port 8080 --reload

# Terminal 2: Frontend Vite (port 5173)
cd frontend
npm run dev
```

Visit `http://localhost:5173` to view the Telugu-first PantaSaakshi interface.

### 4. Production Container Build & Local Execution
PantaSaakshi packages React and FastAPI into a single production container using a multi-stage Dockerfile:
- **Stage 1 (Frontend Builder):** `node:22-alpine` compiles Vite + React into `/app/frontend/dist`.
- **Stage 2 (Runtime):** `python:3.13-slim` runs FastAPI + Uvicorn under non-root user `appuser` (UID 10001), serving both API endpoints and the static SPA.

```bash
# Build production image locally
podman build -t pantasaakshi:latest .
# or: docker build -t pantasaakshi:latest .

# Run container locally with health checks and Cloud Run PORT contract
podman run -d --rm -p 8080:8080 -e PORT=8080 -e GEMINI_API_KEY="your-gemini-key" --name pantasaakshi pantasaakshi:latest

# Verify health check
curl http://localhost:8080/health
# Response: {"status":"ok","app":"PantaSaakshi","version":"0.2.0","environment":"production",...}
```

---

## ☁️ Google Cloud Run Deployment Guide (Read-Only Verified)

PantaSaakshi is architected specifically for serverless deployment on **Google Cloud Run** using **Secret Manager** to manage upstream Gemini credentials securely without baking keys into container images or environment strings.

### Prerequisite Checklist (Read-Only Audit Findings)
- **Active GCP Project:** `gen-lang-client-0624377258`
- **Active Identity:** `keerthanabingi08@gmail.com`
- **Required GCP APIs:**
  - `run.googleapis.com` (Cloud Run Admin API)
  - `artifactregistry.googleapis.com` (Artifact Registry API)
  - `secretmanager.googleapis.com` (Secret Manager API)

### Deployment Steps (When Authorized)

```bash
# 1. Enable required Google Cloud services
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com

# 2. Store Gemini API key in Google Cloud Secret Manager (Never committed to repo)
echo -n "YOUR_GEMINI_API_KEY" | gcloud secrets create gemini-api-key \
    --data-file=- \
    --replication-policy="automatic"

# 3. Create Artifact Registry Docker repository
gcloud artifacts repositories create pantasaakshi-repo \
    --repository-format=docker \
    --location=asia-south1 \
    --description="PantaSaakshi production container images"

# 4. Build and push container image using Cloud Build
gcloud builds submit --tag asia-south1-docker.pkg.dev/gen-lang-client-0624377258/pantasaakshi-repo/pantasaakshi:latest .

# 5. Deploy to Cloud Run with Secret Manager binding and non-root execution
gcloud run deploy pantasaakshi \
    --image=asia-south1-docker.pkg.dev/gen-lang-client-0624377258/pantasaakshi-repo/pantasaakshi:latest \
    --region=asia-south1 \
    --platform=managed \
    --port=8080 \
    --memory=1Gi \
    --cpu=1 \
    --min-instances=0 \
    --max-instances=10 \
    --allow-unauthenticated \
    --set-secrets=GEMINI_API_KEY=gemini-api-key:latest \
    --set-env-vars=APP_ENV=production,PORT=8080

# 6. Verify deployed service health (replace with your Cloud Run service URL)
# curl https://<SERVICE_NAME>-<HASH>-<REGION>.a.run.app/health

```


---

## 🌐 Multilingual Accessibility & Simplified Language Selector (Phase 8B)

PantaSaakshi registers all 22 official languages of the Eighth Schedule plus English (23 languages total) in `backend/app/core/languages.py`. In **Phase 8B**, the farmer-facing UI was streamlined for maximum accessibility and zero cognitive overhead:

1. **Clean 3-Language UI Selector:**
   - The user-facing dropdown displays strictly three clean, fully localized options:
     - **తెలుగు (Telugu)** — Default
     - **English**
     - **हिन्दी (Hindi)**
   - Distracting tier headers ("Tier 1", "Tier 2", "Tier 3") and developer status badges ("Tested", "Default") were completely removed from the dropdown while retaining accessible ARIA listbox roles (`role="listbox"`, `role="option"`, `aria-selected`).
   - The full 23-language registry is preserved internally for API contracts, automated script-based question language detection, and future expansion.

2. **100% End-to-End Localization:**
   - **Header, Navigation & Footer:** Navigation destinations, status badges, branding, and copyright notices fully translated across Telugu, English, and Hindi.
   - **Voice Recording & Audio Upload:** Preview cards, recording timer, waveforms, file metadata badges, and extraction buttons.
   - **Receipt Scanning:** Camera/gallery controls, scanning guidelines, OCR progress loaders, and missing-field alerts.
   - **Guided Manual Wizard:** Step titles, progress bars, crop cards, unit selector pills (`quintal`, `kg`, `bag`, `metric_ton`), quick-fill buttons, and placeholders.
   - **Transaction Review & Confirmation:** Extracted field labels, clarification question cards, confidence chips, and farmer confirmation gate.
   - **Financial Result & Calculation Breakdown:** Summary cards, calculation step-by-step accordion, and spoken voice controls.
   - **MSP Benchmark Comparison:** Mandi rate comparison, 34-crop MSP catalog, varieties, marketing seasons, and official deficit calculations.
   - **Floating Conversational Assistant:** Welcome greeting, suggested question pills, microphone permission errors, recording controls, and audio playback buttons.

3. **Mid-Workflow Language Switching with Zero API Waste:**
   - Farmers can switch between Telugu, English, and Hindi at any point during active voice review, receipt inspection, manual wizard entry, or chatbot conversation.
   - React state preserves entered values, selected units, active step, and conversation history without reloading the page or making redundant upstream Gemini API calls.

4. **Tare Deduction & Financial Clarification Guardrails:**
   - **Tare Deduction $\ge$ Gross Weight Gate:** Both the frontend wizard (Step 3) and backend calculation engine (`calculator.py`) reject tare deductions that equal or exceed gross weight with clear localized error banners, preventing invalid negative or zero net weights.
   - **Zero Arbitrary Charge Assumptions:** Incomplete receipts and voice notes never suggest an arbitrary ₹200 charge; the system requires explicit farmer input.

---

---

## 🤖 Floating Conversational Farmer Assistant (`FloatingAssistant.tsx`)

- **Smiling Paddy-Sprout Mascot:** Friendly, approachable SVG mascot docked in the bottom-right corner across all application views.
- **Responsive Layout:** Bottom-right docked panel ($420\times 620$px) on desktop and tablet viewports; seamless full-screen conversation view on mobile viewports ($\le 640$px).
- **Web Audio API Frequency Waveform:** Real-time audio frequency and amplitude visualization (`useAudioVisualizer.ts`) using `AudioContext` and `AnalyserNode` during voice recording.
- **Multimodal Gemini 4 Hydrogen Integration:** Supports typed questions and spoken voice notes with multi-turn bounded session continuity.
- **Grounded Financial Safety:** Answers cite official MSP dataset v2026.12.1 and execute financial arithmetic strictly through Python Decimal math, never mental LLM math.
- **Natural Gemini TTS Voice Controls:** Spoken Kore voice playback, cached token replay (`POST /api/assistant/audio`), pause/stop, and on-demand generation without re-prompting the model.
- **Preserved History:** Minimizing or closing the assistant preserves conversation state and session ID in memory until explicit "New Chat" is selected.

---

## 📸 Responsive UI & Verification Screenshots (`docs/screenshots/`)

### Phase 8B E2E Automated Verification Screenshots (`docs/screenshots/phase8b/`)

| Screenshot | Description | Tested Component |
| :--- | :--- | :--- |
| `docs/screenshots/phase8b/01_language_selector_dropdown.png` | Simplified 3-language selector dropdown without tier headers or badges | Language Selector |
| `docs/screenshots/phase8b/02_homepage_telugu.png` | Complete Telugu Homepage with audio upload, photo card, and manual entry | Homepage (Telugu) |
| `docs/screenshots/phase8b/03_assistant_telugu.png` | Floating Assistant with Telugu welcome, suggested questions, and input placeholder | Chatbot (Telugu) |
| `docs/screenshots/phase8b/04_homepage_english.png` | Complete English Homepage localized cleanly without untranslated technical IDs | Homepage (English) |
| `docs/screenshots/phase8b/05_assistant_english.png` | Floating Assistant in English with localized greeting and suggested queries | Chatbot (English) |
| `docs/screenshots/phase8b/06_msp_english.png` | Official MSP benchmark view in English with crop selector and compare actions | MSP Page (English) |
| `docs/screenshots/phase8b/07_msp_hindi.png` | Official MSP benchmark view in Hindi (न्यूनतम समर्थन मूल्य) | MSP Page (Hindi) |
| `docs/screenshots/phase8b/08_manual_entry_hindi.png` | 6-Step guided manual entry wizard in Hindi with crop catalog and unit pills | Manual Entry (Hindi) |
| `docs/screenshots/phase8b/09_receipt_hindi.png` | Receipt scanning interface in Hindi with Take/Choose photo controls | Receipt Scan (Hindi) |
| `docs/screenshots/phase8b/10_assistant_hindi.png` | Floating Assistant in Hindi with localized greeting, questions, and recording controls | Chatbot (Hindi) |
| `docs/screenshots/phase8b/11_deduction_guardrail_error.png` | Validation banner blocking progression when tare deduction $\ge$ gross weight | Tare Guardrail |
| `docs/screenshots/phase8b/12_state_preserved_telugu.png` | Mid-workflow language switch from Hindi to Telugu preserving Step 4 and ₹2,400 input | State Preservation |

---

## 📊 Complete Project Verification Summary (Phases 0–8B)

| Component | Target | Status | Verification Evidence |
| :--- | :--- | :--- | :--- |
| **Backend Test Suite** | 81 Pytest Tests | ✅ 81/81 Passing | Unit, integration, security, media decoding, MSP audit, tare guardrails, and regression suites pass in 0.68s |
| **Frontend Production Build** | TypeScript & Vite | ✅ Clean Build | `tsc -b && vite build` completed in 1.41s with 0 errors |
| **Phase 8B E2E Verification** | Headless Browser CDP | ✅ 12/12 Verified | Automated script `scripts/verify_phase8b.py` validated all 3 languages, guardrails, and state retention |
| **Official MSP Dataset** | Version 2026.12.1 | ✅ 100% Audited | All 34 PIB Kharif, Rabi, Jute, and Copra records match official government press releases |
| **Decimal Regression Math** | Mandatory Baseline | ✅ Verified | 10 qtl gross, 20 kg tare, ₹2,400/qtl, ₹200 charges, ₹22,500 rec $\rightarrow$ ₹23,320.00 exp, ₹820.00 shortfall |
| **MSP Baseline Regression** | Paddy Common 2026–27 | ✅ Verified | ₹2,441/qtl official benchmark vs ₹2,400 agreed $\rightarrow$ ₹41/qtl below MSP (₹401.80 deficit) |
| **Tare Deduction Guardrail** | $\text{Tare} \ge \text{Gross}$ Rejection | ✅ Verified | Blocks invalid tare deductions in backend engine and frontend Step 3 with localized error message |
| **Floating Assistant** | Gemini 4 Hydrogen | ✅ Verified | Docked desktop, full-screen mobile, Web Audio API waveform, suggested pills, memory session store |
| **Dedicated Kore TTS** | Natural Voice | ✅ Verified | `gemini-3.8-flash-lite-tts` with Kore voice, cached opaque token replay, no robotic fallback |
| **Language Registry** | 3 UI / 23 Registered | ✅ Verified | Clean 3-language selector (`te`, `en`, `hi`); 23 Eighth Schedule languages preserved internally |
| **Media Security** | Pillow & Soundfile | ✅ Verified | Decodes actual image dimensions ($200\le w,h\le 4096$), audio durations ($1.0\le d\le 120.0$s), rejects disguised files |
| **Production Container** | Multi-Stage OCI | ✅ Verified | Cloud Run compatible, non-root user (UID 10001), serves React SPA & FastAPI on `$PORT` |

---

## ⚠️ Honest Limitations & Constraints

- **Gemini API Key Required:** Upstream multimodal extraction (voice audio and handwritten receipts) and natural Kore TTS speech synthesis require a valid Google Gemini API key configured on the backend.
- **Network Connectivity:** Upstream AI features require internet access to communicate with Google Gemini endpoints (`generativelanguage.googleapis.com`). In offline mode, the manual entry wizard and deterministic Python Decimal calculation engine remain fully functional locally.
- **Privacy-Preserving Ephemeral Sessions:** PantaSaakshi deliberately does not persist farmer financial records or media files in a central database to protect farmer privacy. Session history is bounded and kept temporarily in memory.
- **Informational Purpose:** PantaSaakshi is an assistive decision-support tool designed to empower farmers during sales negotiation. It does not issue legally binding arbitration judgments or replace formal APMC dispute resolution mechanisms.
- **Multilingual Scope:** While 23 languages are registered, full end-to-end UI localization and speech testing are focused on Tier 1 (`te`, `en`, `hi`). Other languages fall back gracefully to bilingual support.


---

## 📜 License & Disclaimers

PantaSaakshi is built for **Google Gemini 4 Sprints Hyderabad**.
*Disclaimer:* PantaSaakshi is an informational verification tool designed to assist farmers. It does not provide legal adjudication or binding arbitration certificates.
