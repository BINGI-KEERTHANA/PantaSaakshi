import { TranslationDictionary } from '../types/localization';

export const en: TranslationDictionary = {
  appName: 'PantaSaakshi (పంటసాక్షి)',
  tagline: "Farmer's Agricultural Sales Witness — Deterministic Paisa-to-Paisa Transparency",
  languageSelect: 'Change Language',
  telugu: 'Telugu (Default)',
  english: 'English',
  backendStatus: 'Backend Server Health',
  connected: 'Connected (Healthy)',
  disconnected: 'Disconnected (Offline)',
  checking: 'Checking...',
  healthEndpoint: 'Health Endpoint',
  phaseZeroBadge: 'Phase 0: Foundation Setup',
  phaseZeroTitle: 'PantaSaakshi Project Foundation Initialized',
  phaseZeroSubtitle: 'Built from scratch for Google Gemini 4 Sprints Hyderabad.',

  // Navigation (strictly 4 destinations)
  navHome: 'Home',
  navReceipt: 'Receipt Photo',
  navManual: 'Manual Entry',
  navMsp: 'Official MSP Rate',

  // Hero Section
  heroVoiceTitle: 'Speak Your Crop Sale Details',
  heroVoiceSubtitle: 'Simply speak your lot weight, agreed rate, deduction tare, and cash received in your own native words.',
  heroVoiceButton: 'Record Voice Note (Tap to Speak)',
  heroVoiceRecordingState: 'Listening... Please speak now',
  heroChooseRecordingTitle: 'Choose Recording',
  heroChooseRecordingSubtitle: 'Upload pre-recorded audio from phone or WhatsApp voice notes (WAV, MP3, M4A, OGG).',
  heroChooseRecordingButton: 'Choose Audio File',

  // Three Core Feature Cards
  cardReceiptTitle: 'Receipt Photo (Scan Receipt)',
  cardReceiptSubtitle: 'Photograph your handwritten or printed mandi receipt. Extracts weights, prices, and deductions accurately.',
  cardReceiptAction: 'Scan Receipt',

  cardManualTitle: 'Enter Details (Step-by-Step)',
  cardManualSubtitle: 'Enter your gross weight, quintal rate, tare deduction, and mandi charges step-by-step.',
  cardManualAction: 'Enter Details',

  cardMspTitle: 'Official MSP Rate (Check Benchmark)',
  cardMspSubtitle: 'Compare your private mandi sale price against Government of India Minimum Support Price (MSP) benchmarks.',
  cardMspAction: 'Check Official MSP',

  // Principles & Guardrails
  principlesTitle: 'Core Architectural Guardrails',
  principle1Title: 'No Silent Zero Replacement',
  principle1Desc: 'If a deduction or number is omitted from receipt or speech, the system never silently replaces it with zero. It always requests explicit farmer confirmation.',
  principle2Title: 'Farmer Confirmation Required',
  principle2Desc: 'No final financial transaction is verified until the farmer explicitly reviews and confirms all extracted figures.',
  principle3Title: 'Deterministic Decimal Math',
  principle3Desc: 'Float arithmetic is strictly prohibited; all calculations use Python Decimal (ROUND_HALF_UP) with exact paisa accuracy.',
  principle4Title: 'Backend-Only Confidential Keys',
  principle4Desc: 'API keys are stored strictly in backend environment and Google Cloud Secret Manager, never exposed in client bundles.',

  confirmationNoticeTitle: 'Farmer Confirmation Guardrail Active',
  confirmationNoticeBody: 'Calculations remain pending until all values are verified. Verified calculations are strictly locked after farmer confirmation.',
  unconfirmedStateBadge: 'Awaiting Confirmation (Unconfirmed)',
  confirmedStateBadge: 'Confirmed by Farmer (Confirmed)',

  regressionTitle: 'Mandatory Regression Baseline (Phase 0)',
  regressionDesc: '10 quintals gross, 20 kg tare, ₹2,400 agreed rate, ₹200 hamali charges, ₹22,500 received payment:',
  grossWeight: 'Gross Weight',
  weightDeduction: 'Weight Deduction',
  netWeight: 'Net Weight',
  ratePerQuintal: 'Agreed Rate',
  additionalCharges: 'Additional Charges',
  receivedPayment: 'Received Payment',
  expectedPayment: 'Expected Payment',
  differenceAmount: 'Discrepancy Amount',
  statusShortfall: 'Shortfall Owed to Farmer',

  startVerification: 'Begin Verification',
  speakPrompt: 'Speak Details (Voice)',
  uploadReceipt: 'Take Receipt Photo',
  uploadAudio: 'Upload Audio Note',
  manualEntry: 'Direct Manual Entry',
  readyForPhase1: 'Phase 0 Verified — Ready for Phase 1',

  // Footer
  footerRights: '© 2026 PantaSaakshi (పంటసాక్షి) — Google Gemini 4 Sprints Hyderabad',
  footerNote: 'Empowering Indian farmers with deterministic Decimal calculations and verified digital witness evidence.',
};
