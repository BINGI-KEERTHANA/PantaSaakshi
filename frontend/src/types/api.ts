export type WeightUnit = 'quintal' | 'kg' | 'bag' | 'metric_ton';

export type FieldConfidence = 'high' | 'medium' | 'low' | 'missing';

export interface ExtractedFieldDetail {
  confidence: FieldConfidence;
  needs_confirmation: boolean;
  raw_text?: string | null;
  reason?: string | null;
}

export interface ExtractedTransactionFields {
  crop_name?: string | null;
  gross_weight?: string | number | null;
  gross_weight_unit?: WeightUnit;
  kg_per_bag?: string | number | null;
  weight_deduction?: string | number | null;
  weight_deduction_unit?: WeightUnit;
  agreed_rate?: string | number | null;
  rate_unit?: WeightUnit;
  additional_charges?: string | number | null;
  received_payment?: string | number | null;
  transaction_date?: string | null;
}

export interface ClarificationQuestion {
  field: string;
  question_telugu: string;
  question_english: string;
  options?: string[] | null;
  default_suggestion?: string | null;
}

export interface MultimodalExtractionResponse {
  success: boolean;
  source_type: 'receipt_image' | 'voice_audio';
  detected_language: string;
  detected_language_name: string;
  verbatim_transcript?: string | null;
  raw_ocr_text?: string | null;
  extracted_fields: ExtractedTransactionFields;
  field_confidences: Record<string, ExtractedFieldDetail>;
  overall_confidence: FieldConfidence;
  missing_fields: string[];
  uncertain_fields: string[];
  clarification_questions: ClarificationQuestion[];
  is_ready_for_farmer_confirmation: boolean;
  discrepancy_warning?: string | null;
  farmer_notes_telugu?: string | null;
  farmer_notes_english?: string | null;
  processing_time_seconds: number;
  model_used: string;
  token_usage?: { prompt_tokens?: number; candidate_tokens?: number; total_tokens?: number } | null;
  editable_review_payload?: Record<string, any>;
}

export interface TransactionValidationRequest {
  crop_name?: string | null;
  gross_weight?: string | number | null;
  gross_weight_unit?: WeightUnit;
  kg_per_bag?: string | number | null;
  weight_deduction?: string | number | null;
  weight_deduction_unit?: WeightUnit;
  agreed_rate?: string | number | null;
  rate_unit?: WeightUnit;
  additional_charges?: string | number | null;
  received_payment?: string | number | null;
  confirmed_by_farmer?: boolean;
  transaction_date?: string | null;
}

export interface TransactionValidationResponse {
  is_valid_for_calculation: boolean;
  confirmed_by_farmer: boolean;
  missing_fields: string[];
  validation_errors: string[];
  warnings: string[];
  normalized_preview?: Record<string, any> | null;
}

export interface CalculationStepBreakdown {
  step_1_gross_weight: string;
  step_2_weight_deduction: string;
  step_3_net_weight: string;
  step_4_agreed_rate: string;
  step_5_gross_payable: string;
  step_6_additional_charges: string;
  step_7_net_expected_payment: string;
  step_8_payment_reconciliation?: string | null;
}

export interface CalculationRequest {
  crop_name: string;
  gross_weight: string | number;
  gross_weight_unit?: WeightUnit;
  kg_per_bag?: string | number | null;
  weight_deduction?: string | number | null;
  weight_deduction_unit?: WeightUnit;
  agreed_rate: string | number;
  rate_unit?: WeightUnit;
  additional_charges?: string | number | null;
  received_payment?: string | number | null;
  confirmed_by_farmer: boolean;
  transaction_date?: string | null;
}

export interface CalculationResponse {
  crop_name: string;
  confirmed_by_farmer: boolean;
  gross_weight_quintals: string | number;
  gross_weight_kg: string | number;
  weight_deduction_quintals: string | number;
  weight_deduction_kg: string | number;
  net_weight_quintals: string | number;
  net_weight_kg: string | number;
  agreed_rate_per_quintal: string | number;
  gross_amount_inr: string | number;
  additional_charges_inr: string | number;
  expected_payment_inr: string | number;
  received_payment_inr?: string | number | null;
  payment_difference_inr?: string | number | null;
  is_shortfall: boolean;
  is_surplus: boolean;
  is_exact_match: boolean;
  verdict_telugu: string;
  verdict_english: string;
  verdict_hindi?: string | null;
  steps?: CalculationStepBreakdown | null;
  disclaimer: string;
}

export interface SeasonalMSPDetail {
  status: 'CURRENTLY_APPLICABLE' | 'ANNOUNCED_FUTURE' | 'HISTORICAL' | string;
  effective_start: string;
  effective_end: string;
  msp_inr_per_quintal: string | number;
  source_url: string;
  pib_release_id: string;
  publication_date?: string | null;
}

export interface MSPCropDetail {
  crop_id: string;
  canonical_name_en: string;
  canonical_name_te: string;
  variety?: string | null;
  commodity_group: string;
  has_msp: boolean;
  seasons: Record<string, SeasonalMSPDetail>;
  aliases?: Record<string, string[]>;
  notes?: string | null;
}

export interface MSPCatalogueResponse {
  dataset_version: string;
  last_verified_date: string;
  authority: string;
  total_crops: number;
  crops: MSPCropDetail[];
}

export interface MSPComparisonRequest {
  crop_name_or_id: string;
  net_weight_quintals: string | number;
  agreed_rate_per_quintal: string | number;
  variety?: string | null;
  transaction_date?: string | null;
  confirmed_season?: string | null;
}

export interface MSPComparisonResponse {
  crop_id: string;
  crop_name_en: string;
  crop_name_te: string;
  variety?: string | null;
  has_official_msp: boolean;
  resolved_season?: string | null;
  season_status?: 'CURRENTLY_APPLICABLE' | 'ANNOUNCED_FUTURE' | 'HISTORICAL' | string | null;
  msp_benchmark_rate_per_quintal?: string | number | null;
  agreed_rate_per_quintal: string | number;
  rate_difference_per_quintal?: string | number | null;
  is_above_msp?: boolean | null;
  is_at_msp?: boolean | null;
  is_below_msp?: boolean | null;
  gross_msp_benchmark_value_inr?: string | number | null;
  gross_agreed_value_inr: string | number;
  value_difference_inr?: string | number | null;
  explanation_telugu: string;
  explanation_english: string;
  explanation_hindi?: string | null;
  source_url?: string | null;
  pib_release_id?: string | null;
  publication_date?: string | null;
  statutory_disclaimer: string;
}

export interface AudioRetrievalResponse {
  audio_token: string;
  audio_base64: string;
  audio_mime_type: string;
  voice_used: string;
  cached: boolean;
}

export interface AssistantResponse {
  answer_text: string;
  transcribed_question?: string | null;
  detected_language: string;
  language_name: string;
  session_id: string;
  is_financial_calculation: boolean;
  is_msp_query: boolean;
  calculation_summary?: Record<string, any> | null;
  msp_benchmark?: Record<string, any> | null;
  clarification_needed: boolean;
  requires_farmer_confirmation: boolean;
  audio_available: boolean;
  audio_token?: string | null;
  audio_base64?: string | null;
  audio_mime_type?: string | null;
  tts_voice_used?: string | null;
  audio_error?: string | null;
}
