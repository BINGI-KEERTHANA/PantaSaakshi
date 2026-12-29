import { TranslationDictionary } from '../types/localization';

export const en: TranslationDictionary = {
  appName: 'PantaSaakshi',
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
  cardReceiptTitle: 'Receipt Photo',
  cardReceiptSubtitle: 'Photograph your handwritten or printed mandi receipt. Extracts weights, prices, and deductions accurately.',
  cardReceiptAction: 'Scan Receipt',

  cardManualTitle: 'Enter Details',
  cardManualSubtitle: 'Enter your gross weight, quintal rate, tare deduction, and mandi charges step-by-step.',
  cardManualAction: 'Enter Details',

  cardMspTitle: 'Official MSP Rate',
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
  footerRights: '© 2026 PantaSaakshi — Fair Mandi Verification & Transparent Agricultural Trade',
  footerNote: 'Empowering Indian farmers with verified digital witness evidence and deterministic Decimal calculations.',

  // Header and Navigation Badges
  headerBadge: "Farmer's Guardian",
  tier1Header: 'Primary Languages (Fully Tested)',
  tier2Header: 'South Indian Languages (Regional Fallback)',
  tier3Header: 'Other Official Languages (8th Schedule)',

  // Homepage Sections & Badges
  homeOtherOptions: 'Other Convenient Options',
  homeOtherOptionsSubtitle: 'Choose your preferred verification method — receipt photo, step-by-step manual entry, or MSP reference rates',
  badgeVoice: 'Voice Calculation',
  badgeReceipt: 'Receipt Scan',
  badgeManual: 'Guided Entry',
  badgeMsp: 'Official MSP Rates',

  // Audio Recording & Upload Hub
  audioPreviewTitle: 'Selected Audio Recording Preview',
  audioFilename: 'File Name',
  audioDuration: 'Audio Duration',
  audioFileSize: 'File Size',
  extractTransactionButton: 'Extract Transaction Details',
  replaceAudioButton: 'Replace Audio File',
  backToHomeButton: 'Back to Home',
  cancelButton: 'Cancel',
  listenToRecording: 'Listen to Recording',
  recordingReady: 'Recording Ready',
  startRecordingPrompt: 'Speak aloud to record your transaction details',
};
