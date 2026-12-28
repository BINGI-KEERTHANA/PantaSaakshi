import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  UploadCloud, 
  RefreshCw, 
  ArrowRight, 
  AlertCircle, 
  Loader2, 
  Sparkles
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { api } from '../services/api';
import { MultimodalExtractionResponse, ExtractedTransactionFields, ClarificationQuestion } from '../types/api';
import receiptScanImg from '../assets/receipt-scan.webp';

interface ReceiptWorkflowProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  onSuccess: (
    fields: ExtractedTransactionFields, 
    ocrText?: string | null, 
    questions?: ClarificationQuestion[]
  ) => void;
  onCancel?: () => void;
}

export const ReceiptWorkflow: React.FC<ReceiptWorkflowProps> = ({
  t: _t,
  uiLanguage = 'te',
  onSuccess,
  onCancel,
}) => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extractedResult, setExtractedResult] = useState<MultimodalExtractionResponse | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl && imagePreviewUrl !== receiptScanImg) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const handleFile = (file: File) => {
    setErrorMsg(null);
    setExtractedResult(null);
    setImageFile(file);
    if (imagePreviewUrl && imagePreviewUrl !== receiptScanImg) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleGalleryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleReplacePhoto = () => {
    setImageFile(null);
    if (imagePreviewUrl && imagePreviewUrl !== receiptScanImg) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
    setExtractedResult(null);
    setErrorMsg(null);
  };

  const handleExtract = async () => {
    if (!imageFile) return;
    setIsExtracting(true);
    setErrorMsg(null);

    try {
      const response = await api.extractReceipt(imageFile, uiLanguage);
      setExtractedResult(response);
      setIsExtracting(false);

      // Notify parent to transition to Transaction Review
      onSuccess(
        response.extracted_fields,
        response.raw_ocr_text,
        response.clarification_questions
      );
    } catch (err: any) {
      console.error('Receipt extraction error:', err);
      setIsExtracting(false);
      setErrorMsg(
        err.message || 
        (uiLanguage === 'te' 
          ? 'రశీదు స్కాన్ విఫలమైంది. దయచేసి స్పష్టమైన ఫోటో తీయండి లేదా వివరాలను మాన్యువల్‌గా నమోదు చేయండి.' 
          : 'Receipt extraction failed. Please retake photo or enter details manually.')
      );
    }
  };

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-6 max-w-4xl mx-auto">
      {/* Title & Header */}
      <div className="flex items-center justify-between border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            <Camera className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {uiLanguage === 'te' ? 'రశీదు ఫోటో స్కాన్ (Receipt Scan)' : 'Scan Mandi Receipt'}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {uiLanguage === 'te' 
                ? 'చేతిరాత లేదా ప్రింటెడ్ మండి రశీదు ఫోటో తీసి వివరాలు గుర్తించండి' 
                : 'Take a photo or upload an image of your handwritten or printed mandi receipt'}
            </p>
          </div>
        </div>

        {onCancel && (
          <button
            onClick={onCancel}
            className="text-xs sm:text-sm font-bold text-contrast-muted hover:text-contrast px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-100"
          >
            {uiLanguage === 'te' ? 'రద్దు చేయండి' : 'Cancel'}
          </button>
        )}
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="bg-red-50 border-2 border-red-300 text-red-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm font-bold">{errorMsg}</div>
        </div>
      )}

      {/* Image Upload / Camera Selection Area */}
      {!imagePreviewUrl ? (
        <div className="space-y-6">
          <div className="aspect-[16/9] max-h-72 w-full overflow-hidden rounded-2xl bg-cream-surface border-2 border-dashed border-parrot/60 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 bg-action-light border-2 border-parrot rounded-full flex items-center justify-center text-action shadow-sm">
              <Camera className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-contrast">
                {uiLanguage === 'te' ? 'రశీదు ఫోటో తీయండి లేదా అప్‌లోడ్ చేయండి' : 'Take a Photo or Upload Receipt'}
              </h3>
              <p className="text-xs sm:text-sm text-contrast-muted mt-1 max-w-md">
                {uiLanguage === 'te'
                  ? 'రశీదు స్పష్టంగా, కాంతిలో, బరువులు మరియు ధర అంకెలు కనిపించేలా చూడండి.'
                  : 'Ensure numbers, gross weight, deductions, and rates are clearly visible.'}
              </p>
            </div>
          </div>

          {/* Hidden inputs */}
          <input
            type="file"
            ref={cameraInputRef}
            onChange={handleCameraChange}
            accept="image/*"
            capture="environment"
            className="hidden"
          />
          <input
            type="file"
            ref={galleryInputRef}
            onChange={handleGalleryChange}
            accept="image/*,.jpg,.jpeg,.png,.webp"
            className="hidden"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={() => cameraInputRef.current?.click()}
              className="touch-target py-4 px-6 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base sm:text-lg flex items-center justify-center gap-3 shadow-md border-2 border-parrot transition-all active:scale-95"
            >
              <Camera className="w-6 h-6 text-parrot" />
              <span>{uiLanguage === 'te' ? 'కెమెరాతో ఫోటో తీయండి (Take Photo)' : 'Take Photo with Camera'}</span>
            </button>

            <button
              onClick={() => galleryInputRef.current?.click()}
              className="touch-target py-4 px-6 rounded-2xl bg-white hover:bg-action-light text-contrast font-black text-base sm:text-lg flex items-center justify-center gap-3 shadow-sm border-2 border-parrot transition-all"
            >
              <UploadCloud className="w-6 h-6 text-action" />
              <span>{uiLanguage === 'te' ? 'గ్యాలరీ నుండి ఎంచుకోండి (Choose Photo)' : 'Choose from Gallery'}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Image Preview with Replace Photo & AI Extract */
        <div className="space-y-6">
          <div className="relative aspect-[16/9] max-h-80 w-full overflow-hidden rounded-2xl bg-cream-surface border-2 border-parrot shadow-sm">
            <img 
              src={imagePreviewUrl} 
              alt="Receipt Preview" 
              className="w-full h-full object-contain"
            />
            <div className="absolute top-3 right-3">
              <button
                onClick={handleReplacePhoto}
                className="px-3.5 py-2 rounded-xl bg-white/95 text-contrast font-bold text-xs sm:text-sm shadow-md border border-parrot flex items-center gap-2 hover:bg-white"
              >
                <RefreshCw className="w-4 h-4 text-action" />
                <span>{uiLanguage === 'te' ? 'మరొక ఫోటో తీయండి (Replace Photo)' : 'Replace Photo'}</span>
              </button>
            </div>
          </div>

          <div className="bg-action-light border-2 border-parrot rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <span className="font-extrabold text-contrast block text-sm sm:text-base">
                {uiLanguage === 'te' ? 'రశీదు సిద్ధంగా ఉంది' : 'Receipt Photo Ready'}
              </span>
              <span className="text-xs text-contrast-muted">
                {imageFile?.name || 'receipt_photo.jpg'} • {imageFile ? `${(imageFile.size / 1024).toFixed(1)} KB` : ''}
              </span>
            </div>

            <button
              onClick={handleExtract}
              disabled={isExtracting}
              className="touch-target w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base flex items-center justify-center gap-2 border-2 border-parrot shadow-md transition-all disabled:opacity-60"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-parrot" />
                  <span>{uiLanguage === 'te' ? 'జెమిని AI గుర్తిస్తోంది...' : 'Scanning with Gemini...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 text-parrot" />
                  <span>{uiLanguage === 'te' ? 'వివరాలు గుర్తించండి (Extract)' : 'Extract Details'}</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Flagged Missing/Uncertain Information Notice */}
      {extractedResult && (
        <div className="space-y-4 border-2 border-parrot rounded-2xl p-5 bg-white">
          <div className="flex items-center justify-between border-b border-parrot/20 pb-2">
            <span className="text-xs font-black px-2.5 py-1 rounded-full bg-action-light text-action border border-parrot">
              {uiLanguage === 'te' ? 'స్కాన్ పూర్తయింది' : 'Scan Completed'}
            </span>
            <span className="text-xs font-bold text-contrast-muted">
              విశ్వసనీయత: {extractedResult.overall_confidence}
            </span>
          </div>

          {/* Missing fields alert */}
          {extractedResult.missing_fields.length > 0 && (
            <div className="bg-amber-50 border-2 border-amber-300 text-amber-900 p-4 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm">
                <span className="font-extrabold block">
                  {uiLanguage === 'te' ? 'రశీదులో కనబడని వివరాలు (Missing Fields):' : 'Missing Information on Receipt:'}
                </span>
                <p>
                  {extractedResult.missing_fields.join(', ')}
                </p>
                <p className="text-xs text-amber-800 font-medium">
                  {uiLanguage === 'te' 
                    ? 'ఇవి సున్నాగా పరిగణించబడవు. దయచేసి తదుపరి సమీక్షలో నిర్ధారించండి.' 
                    : 'These are never assumed as zero. Please confirm or provide them in review.'}
                </p>
              </div>
            </div>
          )}

          {/* Clarification questions */}
          {extractedResult.clarification_questions.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-black text-contrast block">
                {uiLanguage === 'te' ? 'స్పష్టత ప్రశ్నలు:' : 'Clarification Questions:'}
              </span>
              {extractedResult.clarification_questions.map((q, idx) => (
                <div key={idx} className="bg-cream-surface p-3 rounded-lg border border-parrot/40 text-xs sm:text-sm font-medium text-contrast">
                  <span className="font-bold text-action mr-1">{idx + 1}.</span>
                  {uiLanguage === 'te' ? q.question_telugu : q.question_english}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
