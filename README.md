# PantaSaakshi (పంటసాక్షి) — AI Crop Payment Witness

**Event:** Google Gemini 4 Sprints Hyderabad  
**Domain:** AgriTech / Post-Sale Financial Transparency / Multimodal Voice AI  
**Target Region:** Telangana & Andhra Pradesh (Telugu-First, English-Supported)  
**Status:** Phase 0 (Project Foundation) Completed & Verified  

---

## 🌾 Overview

**PantaSaakshi (పంటసాక్షి — "Crop Witness")** is a multimodal post-sale payment verification platform designed for Indian smallholder farmers. When selling produce at regulated mandis (APMCs) or to village-level aggregators, transactions frequently involve verbal agreements, handwritten slips (*kacha parchi*), arbitrary deductions (*karda/dhalta/hamali*), and delayed bank transfers.

PantaSaakshi combines:
1. **Gemini Multimodal Understanding:** Ingesting Telugu/English voice notes, WhatsApp audio, and handwritten receipt photos.
2. **Deterministic Python `Decimal` Arithmetic:** Zero floating-point rounding errors (`ROUND_HALF_UP` to ₹0.01).
3. **Official MSP Benchmarks:** Comparing transaction rates against Government of India Minimum Support Prices.
4. **Telugu-First Accessibility:** Designed for low-literacy mobile users with large touch targets (≥ 44px) and voice feedback.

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

---

## 📊 Phase 0 Verification Summary

| Component | Target | Status | Verification Evidence |
| :--- | :--- | :--- | :--- |
| **Backend Health** | `GET /health` | ✅ Verified | Returns `status: "ok"`, `deterministic_engine: "Python Decimal..."`, masks secrets |
| **Decimal Engine** | Regression Baseline | ✅ Verified | 10 qtl, 20 kg ded, ₹2400/qtl, ₹200 chg, ₹22500 rec $\rightarrow$ ₹23,320 exp, ₹820 shortfall |
| **Guardrail: Zeroing** | No Silent Defaults | ✅ Verified | `None` values for deductions or charges raise explicit validation errors |
| **Guardrail: Confirmation** | Farmer Gate | ✅ Verified | Unconfirmed state flagged as provisional; confirmation status preserved |
| **Bag Unit Guardrail** | Explicit Bag Weight | ✅ Verified | Bag unit without `kg_per_bag` rejected; never guessed |
| **Frontend Localization**| Telugu Default | ✅ Verified | Default `te` locale with instant switch to `en`, stored in localStorage |
| **Frontend Build** | TypeScript & Vite | ✅ Verified | `tsc -b && vite build` completed in 1.29s with 0 errors |
| **Secret Protection** | Zero Exposed Keys | ✅ Verified | `.env` ignored; `.env.example` sanitized; health endpoint discloses no keys |

---

## 📜 License & Disclaimers

PantaSaakshi is built for **Google Gemini 4 Sprints Hyderabad**.  
*Disclaimer:* PantaSaakshi is an informational verification tool designed to assist farmers. It does not provide legal adjudication or binding arbitration certificates.
