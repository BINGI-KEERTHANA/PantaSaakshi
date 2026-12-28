export type LanguageTier = 'tier_1_initial' | 'tier_2_planned';

export interface LanguageSpec {
  code: string;
  bcp47: string;
  englishName: string;
  nativeName: string;
  script: string;
  tier: LanguageTier;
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
