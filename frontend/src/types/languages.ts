export type LanguageTier = 'tier_1_initial' | 'tier_2_planned';
export type CapabilityStatus = 'tested' | 'implemented' | 'registered_only';

export interface LanguageSpec {
  code: string;
  bcp47: string;
  englishName: string;
  nativeName: string;
  script: string;
  tier: LanguageTier;
  capabilityStatus: CapabilityStatus;
  uiSupported: boolean;
  voiceInputSupported: boolean;
  ttsSupported: boolean;
  fallbackCode: string;
  notes: string;
}

export interface DetectedLanguage {
  detectedCode: string;
  englishName: string;
  nativeName: string;
  confidence: 'high' | 'medium' | 'fallback';
  detectionMethod: string;
  isTransliterated: boolean;
}
