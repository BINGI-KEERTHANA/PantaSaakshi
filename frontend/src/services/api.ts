import {
  TransactionValidationRequest,
  TransactionValidationResponse,
  CalculationRequest,
  CalculationResponse,
  MSPCatalogueResponse,
  MSPComparisonRequest,
  MSPComparisonResponse,
  MultimodalExtractionResponse,
  AudioRetrievalResponse,
  AssistantResponse,
} from '../types/api';

const API_BASE = '/api';

class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errorDetail = 'API request failed';
    let data: any = null;
    try {
      data = await res.json();
      if (data && data.detail) {
        if (typeof data.detail === 'string') {
          errorDetail = data.detail;
        } else if (typeof data.detail === 'object') {
          errorDetail = data.detail.message_te || data.detail.message_hi || data.detail.message_en || data.detail.error || 'API request failed';
        }
      }
    } catch {
      errorDetail = await res.text().catch(() => res.statusText);
    }
    throw new ApiError(errorDetail, res.status, data);
  }
  return res.json();
}

export const api = {
  /**
   * Pre-confirmation transaction validation.
   */
  async validateTransaction(payload: TransactionValidationRequest): Promise<TransactionValidationResponse> {
    const res = await fetch(`${API_BASE}/transactions/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<TransactionValidationResponse>(res);
  },

  /**
   * Confirmed deterministic payment verification (Python Decimal).
   */
  async verifyTransaction(payload: CalculationRequest): Promise<CalculationResponse> {
    const res = await fetch(`${API_BASE}/transactions/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<CalculationResponse>(res);
  },

  /**
   * Government of India Official MSP Benchmark Catalogue.
   */
  async getMspCatalogue(season?: string): Promise<MSPCatalogueResponse> {
    const url = season 
      ? `${API_BASE}/msp/crops?season=${encodeURIComponent(season)}` 
      : `${API_BASE}/msp/crops`;
    const res = await fetch(url);
    return handleResponse<MSPCatalogueResponse>(res);
  },

  /**
   * Compare agreed rate with Official Government of India MSP benchmark.
   */
  async compareMsp(payload: MSPComparisonRequest): Promise<MSPComparisonResponse> {
    const res = await fetch(`${API_BASE}/msp/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<MSPComparisonResponse>(res);
  },

  /**
   * Extract receipt photo using Gemini 4 Hydrogen multimodal API.
   */
  async extractReceipt(file: File | Blob, uiLanguage: string = 'te'): Promise<MultimodalExtractionResponse> {
    const formData = new FormData();
    formData.append('file', file, file instanceof File ? file.name : 'receipt.jpg');
    
    const res = await fetch(`${API_BASE}/receipts/extract?ui_language=${encodeURIComponent(uiLanguage)}`, {
      method: 'POST',
      body: formData,
    });
    return handleResponse<MultimodalExtractionResponse>(res);
  },

  /**
   * Extract farmer voice recording using Gemini 4 Hydrogen speech multimodal API.
   */
  async extractVoice(file: File | Blob, uiLanguage: string = 'te'): Promise<MultimodalExtractionResponse> {
    const formData = new FormData();
    const mime = file.type || '';
    const ext = mime.includes('ogg') ? 'ogg' : mime.includes('webm') ? 'webm' : mime.includes('wav') ? 'wav' : 'webm';
    const filename = file instanceof File ? file.name : `voice_recording.${ext}`;
    formData.append('file', file, filename);

    const res = await fetch(`${API_BASE}/voice/extract?ui_language=${encodeURIComponent(uiLanguage)}`, {
      method: 'POST',
      body: formData,
    });
    return handleResponse<MultimodalExtractionResponse>(res);
  },

  /**
   * Ask assistant a typed question (Gemini 4 Hydrogen).
   */
  async askAssistantText(
    question: string, 
    sessionId?: string, 
    uiLanguage: string = 'te', 
    generateAudio: boolean = false
  ): Promise<AssistantResponse> {
    const res = await fetch(`${API_BASE}/assistant/text-question`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        session_id: sessionId,
        ui_language: uiLanguage,
        generate_audio: generateAudio,
      }),
    });
    return handleResponse<AssistantResponse>(res);
  },

  /**
   * Ask assistant a spoken voice question (Gemini 4 Hydrogen & Kore TTS).
   */
  async askAssistantVoice(
    file: File | Blob, 
    sessionId?: string, 
    uiLanguage: string = 'te'
  ): Promise<AssistantResponse> {
    const formData = new FormData();
    formData.append('audio_file', file, file instanceof File ? file.name : 'voice_note.wav');
    if (sessionId) {
      formData.append('session_id', sessionId);
    }
    formData.append('ui_language', uiLanguage);

    const res = await fetch(`${API_BASE}/assistant/voice-question`, {
      method: 'POST',
      body: formData,
    });
    return handleResponse<AssistantResponse>(res);
  },

  /**
   * Retrieve cached or generated natural voice audio by opaque token.
   */
  async getAssistantAudio(audioToken: string): Promise<AudioRetrievalResponse> {
    const res = await fetch(`${API_BASE}/assistant/audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audio_token: audioToken }),
    });
    return handleResponse<AudioRetrievalResponse>(res);
  },

  /**
   * Request natural voice speech generation for verdict or explanation.
   */
  async requestSpeechForText(text: string, uiLanguage: string = 'te'): Promise<AssistantResponse> {
    const res = await fetch(`${API_BASE}/assistant/text-question`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: text,
        ui_language: uiLanguage,
        generate_audio: true,
      }),
    });
    return handleResponse<AssistantResponse>(res);
  },
};
