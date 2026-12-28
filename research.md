# PantaSaakshi (పంటసాక్షి) — Product Research & Technical Architecture Report

**Event:** Gemini 4 Sprints Hyderabad  
**Date:** December 28, 2026  
**Submission Deadline:** December 29, 2026, 11:59 PM IST (~36 hours remaining)  
**Domain:** AgriTech / Post-Sale Financial Transparency / Multimodal Voice AI  
**Target Region:** Telangana & Andhra Pradesh (Telugu-first, English-supported)

---

## Executive Summary

**PantaSaakshi (పంటసాక్షి — "Crop Witness")** addresses a critical trust and literacy gap in Indian agricultural marketing: post-sale payment verification. When smallholder farmers sell produce at local *mandis* (Agricultural Produce Market Committees - APMCs) or to village-level aggregators, transactions frequently involve verbal agreements, handwritten slips (*kacha parchi*), weight deductions (*karda/dhalta*), and delayed bank transfers (NEFT/RTGS/UPI). 

By combining **Gemini 4 multimodal understanding**, **deterministic Python `Decimal` arithmetic**, **official Government of India MSP benchmarks**, and **natural Telugu/English voice interaction**, PantaSaakshi empowers farmers with limited literacy to independently verify whether their received or promised payment matches fair mathematical and regulatory expectations—*before* or *after* money hits their bank account.

> **Research Integrity Note:** Where official government or Google documentation is cited, it is marked as `[Verified Fact]`. Operational hypotheses regarding farmer behavior or hackathon-specific implementation choices are marked as `[Assumption / Design Hypothesis]`.

---

## 1. Real-World Problem & Agricultural Transaction Processes in India

### How Post-Sale Transactions Work
In Telangana and across India, agricultural produce is sold through three primary channels:
1. **Regulated APMC Mandis / Market Yards:** Produce is auctioned through commission agents (*adhatiyas*). Under the e-NAM (National Agriculture Market) framework, electronic weighing and online payment are mandated, though many physical markets still rely on hybrid paper-plus-digital workflows `[Verified Fact: https://enam.gov.in/]`.
2. **Government Procurement Centers (e.g., IKP / PACS in Telangana):** Primarily for Paddy (MSP operations) coordinated by the Telangana State Civil Supplies Corporation. Payments are routed via DBT (Direct Benefit Transfer) to Aadhaar-linked bank accounts `[Verified Fact: https://civilsupplies.telangana.gov.in/]`.
3. **Direct Farm-Gate / Private Traders:** Village aggregators purchase cotton, chili, pulses, and maize directly from farmers. These transactions are overwhelmingly informal, relying on verbal weight/rate quotes or handwritten slips on blank paper.

### Common Pain Points Leading to Payment Discrepancies
* **Opaque Deductions:** Moisture cuts, gunny bag tare weight, *hamali* (loading/unloading labor), weighing fees, and commission agent percentages are often subtracted verbally without itemized receipts `[Assumption / Domain Pattern]`.
* **Unit Confusion:** Rates are quoted per **quintal** (100 kg), while weights may be logged in **bags** (e.g., 40 kg, 50 kg, 65 kg, or 75 kg depending on the crop), **kilograms**, or local units like *putti* / *basta*.
* **Delayed Bank Settlements:** Farmers receive SMS alerts days later with a single lump-sum figure, making it hard to mentally reconcile `Quantity × Rate - Deductions` with the final credit amount.

---

## 2. Target Users & Digital Accessibility Challenges

### Primary Persona
* **Small & Marginal Farmers (Telangana / AP):** Owning less than 2 hectares of land (representing >85% of operational holdings nationally `[Verified Fact: Agriculture Census, https://agcensus.dacnet.nic.in/]`).
* **Device Profile:** Entry-level to mid-range Android smartphones, variable 3G/4G rural connectivity, heavy usage of WhatsApp voice notes and YouTube.
* **Literacy Profile:** Functional spoken fluency in Telugu (including regional dialects like Telangana Telugu, Rayalaseema, and Coastal Andhra); limited comfort with English text, complex tables, or multi-step form inputs.

### Accessibility & UX Requirements
* **Voice-First, Zero-Typing Default:** Farmers must be able to speak naturally (e.g., *"I sold 18 bags of cotton, each 45 kilos, at 7,100 rupees per quintal"* in Telugu).
* **Photographic Crop Recognition / Selection:** Large visual cards of Telangana's major crops (Paddy/వరి, Cotton/పత్తి, Red Chili/మిర్చి, Maize/మొక్కజొన్న, Red Gram/కందులు, Turmeric/పసుపు) paired with audio labels.
* **Traffic-Light Financial Feedback:** Clear visual status (Green = Matches/Above MSP, Amber = Minor Variance / Below MSP, Red = Significant Discrepancy) backed by a spoken Telugu explanation.
* **Low Cognitive Load:** No accounting jargon; present numbers as **Expected Amount**, **Actual Received**, and **Difference**.

---

## 3. Existing Agricultural Applications & Competitive Differentiation

| Platform / App | Primary Focus | Gap Addressed by PantaSaakshi |
| :--- | :--- | :--- |
| **e-NAM** (`https://enam.gov.in/`) | Online trading, mandi prices, assaying | Requires mandi-level digital onboarding; does not verify informal private trader slips or verbal deals. |
| **Kisan Suvidha** (`https://kisansuvidha.gov.in/`) | Weather, advisories, market prices | Informational dashboard; lacks personalized receipt auditing or voice-based arithmetic verification. |
| **Agmarknet** (`https://agmarknet.gov.in/`) | Daily mandi price portal | Desktop/table-heavy interface inaccessible to low-literacy mobile users. |
| **Agri-Fintech Apps (DeHaat, AgroStar)** | Input retail, advisory, direct procurement | Closed ecosystems tied to their own commerce; not an independent, neutral "witness" for farmers. |

**PantaSaakshi's Unique Differentiation:**
1. **Channel-Agnostic Verification:** Works for *any* sale—verbal, handwritten *kacha parchi*, printed e-NAM bill, or uploaded WhatsApp audio note.
2. **Deterministic Math + AI Extraction:** AI reads and understands; Python `Decimal` computes. Zero LLM arithmetic errors.
3. **Neutral MSP & Discrepancy Auditing:** Acts strictly as the farmer's digital auditor without selling inputs or taking brokerage.

---

## 4. Practical Usefulness for Farmers Without Receipts

Many farm-gate and small-trader transactions happen with **no paper receipt at all**. PantaSaakshi handles this through three complementary zero-paper modes:
1. **Post-Negotiation Voice Memo:** The farmer (or a family member) speaks the agreed terms right after the weighing is done (*"Weight was 12 quintals 40 kilos, rate is 2,300, hamali is 500"*).
2. **Ambient / Call Audio Upload:** Farmers who record phone calls or receive WhatsApp voice notes from middlemen can upload the audio file (`.mp3`, `.wav`, `.ogg`, `.m4a`) directly for automated term extraction.
3. **Guided Visual Entry:** Tap the crop photo $\rightarrow$ tap/speak bag count $\rightarrow$ tap/speak rate per quintal. This turns a verbal promise into a timestamped digital record before the produce leaves the farm.

---

## 5. Multimodal Gemini 4 Models & Suitability for Extraction

Google's Gemini multimodal architecture (`https://ai.google.dev/gemini-api/docs`) natively processes **text, images, audio, and video** within a unified token space.

### Architectural Recommendation (Speed vs. Accuracy)
* **Primary Extraction Engine (`Gemini 4 Flash` tier):** Best suited for hackathon latency budgets and real-time voice/image extraction. Low time-to-first-token (TTFT), strong handwriting OCR (including Indic scripts like Telugu and mixed English numerals), and native audio ingestion.
* **Complex Fallback / Reasoning (if needed for severely degraded handwritten slips):** A higher-capacity Gemini 4 reasoning tier can be invoked conditionally when extraction confidence scores drop below threshold `[Assumption / Architectural Pattern]`.
* **Native Audio Understanding:** Passing raw audio directly to Gemini 4 eliminates the error compounding that occurs in traditional two-stage `ASR -> Text -> LLM` pipelines—critical for code-mixed **Telugish** (e.g., *"Paddy iravai quintals rate rendu vela moodu vandalu"*).

---

## 6. Telugu Speech Understanding & High-Quality Text-to-Speech (TTS)

### Speech-to-Text (Input)
* **Option A (Primary): Gemini 4 Native Audio Input.** Handles Telugu dialects, rural background noise, and code-switching (Telugu + English numbers/units like *quintal*, *bag*, *kg*, *UPI*) in a single API call.
* **Option B (Fallback / Streaming): Google Cloud Speech-to-Text (`te-IN`).** Provides dedicated Indic language models and streaming recognition (`https://cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages`).

### Text-to-Speech (Output)
* **Google Cloud Text-to-Speech (`te-IN`):** Supports natural neural voices (`te-IN-Standard-A/B`, `te-IN-Wavenet-A/B`, and newer Neural2/Chirp HD voices where regionally available) `[Verified Fact: https://cloud.google.com/text-to-speech/docs/voices]`.
* **Fallback:** Browser Web Speech API (`speechSynthesis` with `te-IN` locale) as a zero-cost client-side fallback when offline or if cloud quota is throttled.
* **UX Tip for Telugu TTS:** Numbers and currency read aloud should be formatted cleanly in plain Telugu text (e.g., avoiding raw symbols like `₹` or `/qtl` when constructing the TTS script so the voice reads *"రెండు వేల మూడు వందల రూపాయలు"* naturally).

---

## 7. Structured JSON Extraction, Grounding & Hallucination Prevention

Financial applications **must never allow an LLM to guess missing numbers**.

### Mitigation Strategy
1. **Strict Structured Outputs (JSON Schema):** Use Gemini API's `response_schema` parameter (`https://ai.google.dev/gemini-api/docs/structured-output`) to force deterministic JSON payloads containing:
   * `crop_name` (mapped to canonical enum/MSP key)
   * `quantity_value` & `quantity_unit` (`kg`, `quintal`, `bag`, `ton`)
   * `unit_weight_kg` (nullable if `bag` weight is unspecified)
   * `rate_per_unit` & `rate_unit`
   * `deductions[]` (itemized: `label`, `amount`, `deduction_type`)
   * `actual_received_amount` (nullable)
   * `confidence_score` (per field: `high`, `medium`, `low`)
   * `missing_or_ambiguous_fields[]`
2. **Human-in-the-Loop (HITL) Confirmation Gate:** Before any calculation is finalized, PantaSaakshi reads back the extracted values (visually and via Telugu TTS) and asks the farmer to confirm or tap to edit any `low` confidence or `missing` field.
3. **Strict Prohibition on Math in Prompt:** System instructions explicitly forbid the model from computing totals, subtotals, or MSP gaps. All math is offloaded to Python.

---

## 8. Accurate Financial Calculations & Measurement Unit Normalization

Binary floating-point arithmetic (`float` in Python/JavaScript) introduces rounding errors (e.g., `0.1 + 0.2 = 0.30000000000000004`). For financial verification, **Python's `decimal.Decimal`** with explicit `ROUND_HALF_UP` quantization (`0.01` INR) is mandatory `[Verified Fact: https://docs.python.org/3/library/decimal.html]`.

### Canonical Unit Normalization (to Kilograms & Quintals)
| Input Unit | Normalization Rule |
| :--- | :--- |
| `kg` (kilogram) | `value` $\times 1\text{ kg}$ (`value / 100` quintals) |
| `quintal` | `value` $\times 100\text{ kg}$ (`value` quintals) |
| `metric_ton` / `tonne` | `value` $\times 1000\text{ kg}$ (`value` $\times 10$ quintals) |
| `bag` / *basta* | **Requires explicit `kg_per_bag`** from receipt, voice, or HITL prompt (never blindly assumed, as cotton/paddy/chili bags vary from 40 kg to 75 kg). |

### Core Deterministic Equations
$$\text{Total Weight (kg)} = \text{Quantity} \times \text{Unit-to-kg Factor}$$

$$\text{Gross Amount (INR)} = \left(\frac{\text{Total Weight (kg)}}{100}\right) \times \text{Rate per Quintal (INR)}$$

$$\text{Net Expected Amount (INR)} = \text{Gross Amount} - \sum_{i} \text{Deductions}_i$$

$$\text{Payment Discrepancy (INR)} = \text{Actual Received} - \text{Net Expected Amount}$$

$$\text{MSP Benchmark Value (INR)} = \left(\frac{\text{Total Weight (kg)}}{100}\right) \times \text{Official MSP per Quintal}$$

---

## 9. Official Government of India MSP Datasets & Source Reliability

The **Commission for Agricultural Costs and Prices (CACP)** recommends MSPs, which are approved by the Cabinet Committee on Economic Affairs (CCEA) and published by the **Ministry of Agriculture & Farmers Welfare (MoA&FW)** `[Verified Fact: https://cacp.dacnet.nic.in/ | https://pib.gov.in/]`.

### Source Hierarchy
1. **Tier 1 (Primary):** Official Press Information Bureau (PIB) releases for Kharif and Rabi Marketing Seasons (`https://pib.gov.in/`) and the Directorate of Economics & Statistics (DES) portal (`https://desagri.gov.in/`).
2. **Tier 2 (Market Reference):** Agmarknet (`https://agmarknet.gov.in/`) and Open Government Data Platform India (`https://data.gov.in/`) for district/mandi modal prices.

### Architectural Recommendation for the Hackathon
Embed a **verified, versioned static JSON dataset** (`msp_rates.json`) inside the application backend, tagged with:
* `marketing_season` (e.g., Kharif 2025–26 / Rabi 2026–27)
* `crop_id`, `english_name`, `telugu_name`, `variety` (e.g., Paddy Common vs. Grade A)
* `msp_inr_per_quintal`
* `source_url` & `last_verified_date`

*Why static + versioned?* Live government portals occasionally experience timeouts, CAPTCHAs, or format changes. Bundling verified official figures guarantees 100% uptime and zero hallucinated MSP rates during live demos and real-world rural usage.

---

## 10. Data Privacy, Security & API Credential Protection

* **India's Digital Personal Data Protection (DPDP) Act, 2023:** Requires clear, informed consent in plain language before collecting personal data (voice recordings, receipt images, financial transaction records) and mandates data minimization `[Verified Fact: https://www.meity.gov.in/]`.
* **No Permanent Storage by Default (Stateless Auditing):** For the MVP, uploaded receipt images and voice notes are processed in-memory to extract structured JSON and immediately discarded unless the user explicitly opts to save their history locally.
* **API Key & Credential Protection:**
  * Zero API keys in frontend JavaScript/HTML.
  * Store `GEMINI_API_KEY` and Cloud credentials in **Google Cloud Secret Manager** (`https://cloud.google.com/secret-manager/docs`) injected as environment variables into Cloud Run at runtime.
  * Apply least-privilege IAM service accounts for Cloud Run revisions.
* **Input Validation & File Safety:** Restrict upload MIME types (`image/jpeg`, `image/png`, `image/webp`, `audio/mpeg`, `audio/wav`, `audio/ogg`, `audio/webm`) and enforce strict file size caps (e.g., 10 MB) to prevent DoS/memory exhaustion.

---

## 11. Google Agent Skills Relevant to Development & Cloud Run Deployment

For rapid, reliable development and deployment on **Google Cloud Run** (`https://cloud.google.com/run/docs`), the following engineering capabilities are most relevant:
* **Containerized FastAPI / Python Deployment:** Using a lightweight `python:3.11-slim` Dockerfile with `uvicorn` bound to `$PORT` (default `8080`).
* **Cloud Run Scale-to-Zero & Concurrency:** Configuring `--min-instances=0` (or `1` during demo hours to avoid cold starts) and appropriate concurrency (`--concurrency=80`).
* **Secret Manager Integration:** Mounting Gemini API keys securely via `--set-secrets`.
* **Cloud Logging & Structured Tracing:** Logging extraction latency, token usage, and validation errors (strictly excluding PII/raw audio).
* **Developer Velocity:** Leveraging structured JSON schema definitions and automated unit tests (`pytest`) for the `Decimal` calculation engine prior to deploying via `gcloud run deploy`.

---

## 12. API Quotas, Scalability, Concurrency & Cost Optimization

* **Token & Cost Control:**
  * Resize receipt images client-side (e.g., max 1280px longest edge, JPEG quality 80%) before uploading to cut bandwidth on rural 3G/4G networks and reduce Gemini vision token costs.
  * Limit audio recording snippets in the UI (e.g., 60 seconds max per transaction input).
* **Caching:** Cache static Telugu TTS audio phrases (welcome greetings, crop names, confirmation prompts) so repeated UI prompts incur **zero API calls**.
* **Rate Limiting & Graceful Degradation:** Implement per-IP rate limits in the backend and clear Telugu/English retry messages if upstream Gemini API quotas return HTTP `429 Too Many Requests`.
* **Cloud Run Cost Profile:** Serverless scale-to-zero ensures near-zero idle cost during non-peak periods (off-harvest seasons).

---

## 13. Real-World Farmer Usability Testing Methodology

> *Note: No farmer testing statistics are fabricated here. Below is the proposed methodology for post-hackathon validation.*

1. **Participant Recruitment:** 10–15 smallholder farmers from peri-urban Telangana districts (e.g., Ranga Reddy, Medak, or Nalgonda) representing mixed literacy levels and smartphone familiarity.
2. **Task-Based Scenarios:**
   * *Task A:* Speak a mock cotton sale in Telugu with one verbal deduction (*hamali*).
   * *Task B:* Take a photo of a handwritten *kacha parchi* under outdoor sunlight/shadow.
   * *Task C:* Listen to the Telugu discrepancy explanation and state whether they were underpaid or overpaid.
3. **Evaluation Metrics:**
   * **Task Completion Rate** (without researcher intervention).
   * **Field Correction Effort** (how easily the farmer spots and fixes an intentional AI misread).
   * **Trust & Comprehension Score** (can the farmer explain *why* the app showed a red/amber warning?).

---

## 14. Technical Feasibility Within Hackathon Deadline (Dec 29, 2026, 11:59 PM IST)

With **~36 hours remaining**, scope discipline is critical.

### High-Priority MVP Scope (Must-Have)
1. Responsive, mobile-first Telugu/English UI with photographic crop selector.
2. Unified **Voice / Audio Upload / Receipt Photo / Guided Manual** input panel.
3. Backend FastAPI service with **Gemini 4 multimodal extraction** returning strict JSON schema.
4. **Human-in-the-Loop Confirmation** screen highlighting uncertain/missing fields.
5. **Deterministic Python `Decimal` calculator** + embedded official **MSP dataset**.
6. **Natural Telugu & English voice response** (TTS playback of the final audit).
7. Production deployment on **Google Cloud Run** with Secret Manager.

### Deferred / Stretch Scope (Nice-to-Have)
* Multi-user cloud authentication & persistent database ledger.
* Automated SMS bank statement parsing / Account Aggregator integration.
* Live daily Agmarknet mandi price scraping.

---

## 15. Risks, Limitations & Future Enhancements

| Risk / Limitation | Impact | Mitigation / Future Roadmap |
| :--- | :--- | :--- |
| **Illegible / Torn Handwritten Slips** | High | Flag `low` confidence fields and force HITL confirmation; never silently guess digits. |
| **Regional Telugu Dialects & Mandi Slang** | Medium | Expand prompt glossary with Telangana/AP terms (*karda*, *hamali*, *basta*, *putti*, *dhalta*). |
| **Poor Rural Internet Connectivity** | Medium | Client-side image compression; PWA offline caching for manual calculator and static MSP lookup. |
| **No Legal Adjudication Power** | Low/Legal | Clear disclaimer that PantaSaakshi is an *informational verification tool*, not a legal notice or binding arbitration certificate. |

### Future Enhancements
* **WhatsApp Bot Integration:** Allowing farmers to forward voice notes and receipt photos directly inside WhatsApp without installing a new app.
* **Offline-First Edge Mode:** On-device Telugu voice commands and local `Decimal` calculation fallback.
* **Cooperative / FPO Dashboards:** Aggregated, anonymized payment transparency analytics for Farmer Producer Organizations (FPOs).

---

## Authoritative Reference Links
* **Google Gemini API Documentation:** https://ai.google.dev/gemini-api/docs
* **Gemini Structured Outputs:** https://ai.google.dev/gemini-api/docs/structured-output
* **Google Cloud Run Documentation:** https://cloud.google.com/run/docs
* **Google Cloud Text-to-Speech Voices (`te-IN`):** https://cloud.google.com/text-to-speech/docs/voices
* **Google Cloud Speech-to-Text Languages:** https://cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages
* **Google Cloud Secret Manager:** https://cloud.google.com/secret-manager/docs
* **Python `decimal` Module:** https://docs.python.org/3/library/decimal.html
* **e-NAM (National Agriculture Market):** https://enam.gov.in/
* **Agmarknet Portal:** https://agmarknet.gov.in/
* **Commission for Agricultural Costs and Prices (CACP):** https://cacp.dacnet.nic.in/
* **Press Information Bureau (PIB) India:** https://pib.gov.in/
* **Directorate of Economics & Statistics (DES):** https://desagri.gov.in/
* **MeitY — DPDP Act, 2023:** https://www.meity.gov.in/