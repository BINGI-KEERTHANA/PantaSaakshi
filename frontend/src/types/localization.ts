export type Language = 'te' | 'en' | 'hi' | string;

export interface TranslationDictionary {
  appName: string;
  tagline: string;
  languageSelect: string;
  telugu: string;
  english: string;
  backendStatus: string;
  connected: string;
  disconnected: string;
  checking: string;
  healthEndpoint: string;
  phaseZeroBadge: string;
  phaseZeroTitle: string;
  phaseZeroSubtitle: string;
  
  // Navigation
  navHome: string;
  navReceipt: string;
  navManual: string;
  navMsp: string;

  // Hero Section (Voice & Audio Hub)
  heroVoiceTitle: string;
  heroVoiceSubtitle: string;
  heroVoiceButton: string;
  heroVoiceRecordingState: string;
  heroChooseRecordingTitle: string;
  heroChooseRecordingSubtitle: string;
  heroChooseRecordingButton: string;

  // Feature Cards
  cardReceiptTitle: string;
  cardReceiptSubtitle: string;
  cardReceiptAction: string;
  cardManualTitle: string;
  cardManualSubtitle: string;
  cardManualAction: string;
  cardMspTitle: string;
  cardMspSubtitle: string;
  cardMspAction: string;

  // Guardrails & Architectural Principles
  principlesTitle: string;
  principle1Title: string;
  principle1Desc: string;
  principle2Title: string;
  principle2Desc: string;
  principle3Title: string;
  principle3Desc: string;
  principle4Title: string;
  principle4Desc: string;

  // Confirmation Guardrail
  confirmationNoticeTitle: string;
  confirmationNoticeBody: string;
  unconfirmedStateBadge: string;
  confirmedStateBadge: string;

  // Regression Demo Preview
  regressionTitle: string;
  regressionDesc: string;
  grossWeight: string;
  weightDeduction: string;
  netWeight: string;
  ratePerQuintal: string;
  additionalCharges: string;
  receivedPayment: string;
  expectedPayment: string;
  differenceAmount: string;
  statusShortfall: string;

  // UI Actions
  startVerification: string;
  speakPrompt: string;
  uploadReceipt: string;
  uploadAudio: string;
  manualEntry: string;
  readyForPhase1: string;

  // Footer
  footerRights: string;
  footerNote: string;

  // Header and Navigation Badges
  headerBadge: string;
  tier1Header: string;
  tier2Header: string;
  tier3Header: string;

  // Homepage Sections & Badges
  homeOtherOptions: string;
  homeOtherOptionsSubtitle: string;
  badgeVoice: string;
  badgeReceipt: string;
  badgeManual: string;
  badgeMsp: string;

  // Audio Recording & Upload Hub
  audioPreviewTitle: string;
  audioFilename: string;
  audioDuration: string;
  audioFileSize: string;
  extractTransactionButton: string;
  replaceAudioButton: string;
  backToHomeButton: string;
  cancelButton: string;
  listenToRecording: string;
  recordingReady: string;
  startRecordingPrompt: string;
}
