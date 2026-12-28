export type Language = 'te' | 'en';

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
}
