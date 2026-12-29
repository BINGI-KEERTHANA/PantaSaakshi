import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  UploadCloud, 
  RefreshCw, 
  ArrowRight, 
  AlertCircle, 
  Loader2, 
  Sparkles,
  Maximize2,
  X,
  RotateCcw
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { api } from '../services/api';
import { MultimodalExtractionResponse, ExtractedTransactionFields, ClarificationQuestion } from '../types/api';
import receiptScanImg from '../assets/receipt-scan.webp';
import { BackToHomeButton } from './BackToHomeButton';

interface ReceiptWorkflowProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  onSuccess: (
    fields: ExtractedTransactionFields, 
    ocrText?: string | null, 
    questions?: ClarificationQuestion[]
  ) => void;
  onCancel?: () => void;
  onBackToHome?: () => void;
}

export const ReceiptWorkflow: React.FC<ReceiptWorkflowProps> = ({
  t: _t,
  uiLanguage = 'te',
  onSuccess,
  onCancel,
  onBackToHome,
}) => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extractedResult, setExtractedResult] = useState<MultimodalExtractionResponse | null>(null);

  // Live Camera Stream State
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isZoomOpen, setIsZoomOpen] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const getLoc = (teStr: string, enStr: string, hiStr?: string) => {
    if (uiLanguage === 'hi') return hiStr || enStr;
    if (uiLanguage === 'en') return enStr;
    return teStr;
  };

  // Callback ref for the video element to guarantee stream attachment as soon as the DOM element mounts
  const setVideoRef = (el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current) {
      el.srcObject = streamRef.current;
      el.muted = true;
      el.onloadedmetadata = () => {
        el.play().catch((err) => {
          console.warn('Video play onloadedmetadata error:', err);
        });
      };
      el.play().catch(() => {});
    }
  };

  // Component unmount cleanup for camera stream
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Cleanup object URLs when preview changes or on unmount
  useEffect(() => {
    return () => {
      if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  // Ensure stream is attached and playing whenever isCameraActive becomes true
  useEffect(() => {
    if (isCameraActive && videoRef.current && streamRef.current) {
      const video = videoRef.current;
      video.srcObject = streamRef.current;
      video.muted = true;
      video.onloadedmetadata = () => {
        video.play().catch((err) => {
          console.warn('Video play error on metadata load:', err);
        });
      };
      video.play().catch(() => {});
    }
  }, [isCameraActive]);

  // Start live webcam or mobile back camera
  const startLiveCamera = async () => {
    setErrorMsg(null);
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920, min: 640 },
            height: { ideal: 1080, min: 480 },
          },
        });
      } catch {
        // Fallback to general video constraint if high-res / environment constraint is unsupported
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }

      streamRef.current = stream;
      setIsCameraActive(true);

      // If videoRef is already mounted, attach immediately as well
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      console.warn('getUserMedia error, falling back to file input:', err);
      // Fallback to native capture input
      cameraInputRef.current?.click();
    }
  };

  // Stop live camera stream
  const stopLiveCamera = () => {
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  // Capture still frame from live stream to File
  const capturePhotoFromStream = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], 'receipt_camera_capture.jpg', { type: 'image/jpeg' });
          stopLiveCamera();
          handleFile(file);
        }
      },
      'image/jpeg',
      0.92
    );
  };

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
        getLoc(
          'రశీదు స్కాన్ విఫలమైంది. దయచేసి స్పష్టమైన ఫోటో తీయండి లేదా వివరాలను మాన్యువల్‌గా నమోదు చేయండి.',
          'Receipt extraction failed. Please retake photo or enter details manually.',
          'रसीद स्कैन विफल रहा। कृपया स्पष्ट फोटो लें या विवरण मैन्युअल रूप से दर्ज करें।'
        )
      );
    }
  };

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-6 max-w-4xl mx-auto">
      {/* Title & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            <Camera className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {getLoc('రశీదు ఫోటో స్కాన్', 'Scan Mandi Receipt', 'रसीद फोटो स्कैन')}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {getLoc(
                'చేతిరాత లేదా ప్రింటెడ్ మండి రశీదు ఫోటో తీసి వివరాలు గుర్తించండి',
                'Take a photo or upload an image of your handwritten or printed mandi receipt',
                'हस्तलिखित या मुद्रित मंडी रसीद की फोटो लेकर विवरण पहचानें'
              )}
            </p>
          </div>
        </div>

        {/* Standardized Upper-Right Back to Home Button */}
        {(onBackToHome || onCancel) && (
          <div className="w-full sm:w-auto flex justify-end">
            <BackToHomeButton
              onBackToHome={onBackToHome || onCancel!}
              uiLanguage={uiLanguage}
              hasUnsavedChanges={isCameraActive || imageFile !== null || (imagePreviewUrl !== null && imagePreviewUrl !== receiptScanImg)}
              warningMessage={
                uiLanguage === 'te'
                  ? 'ఎంచుకున్న రశీదు ఫోటో తొలగించబడుతుంది. మీరు ఖచ్చితంగా హోమ్‌కి తిరిగి వెళ్లాలనుకుంటున్నారా?'
                  : uiLanguage === 'hi'
                  ? 'आपकी चयनित रसीद फोटो हटा दी जाएगी। क्या आप होम पर वापस जाना चाहते हैं?'
                  : 'Your selected receipt image will be discarded. Are you sure you want to go back to Home?'
              }
              onBeforeNavigate={stopLiveCamera}
            />
          </div>
        )}
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="bg-red-50 border-2 border-red-300 text-red-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm font-bold">{errorMsg}</div>
        </div>
      )}

      {/* Live Camera View (WebCam / Mobile rear camera via getUserMedia) */}
      {isCameraActive && (
        <div className="space-y-4">
          <div className="relative aspect-[16/9] max-h-96 w-full overflow-hidden rounded-2xl bg-black border-2 border-parrot shadow-lg flex items-center justify-center">
            <video
              ref={setVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain"
            />
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={capturePhotoFromStream}
              className="touch-target px-6 py-3.5 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base sm:text-lg flex items-center gap-2.5 shadow-md border-2 border-parrot transition-all active:scale-95"
            >
              <Camera className="w-6 h-6 text-parrot" />
              <span>{getLoc('ఫోటో తీయండి', 'Capture Photo', 'फोटो खींचें')}</span>
            </button>

            <button
              onClick={stopLiveCamera}
              className="touch-target px-5 py-3 rounded-2xl bg-white hover:bg-gray-100 text-contrast font-bold text-sm sm:text-base flex items-center gap-2 border border-gray-300"
            >
              <RotateCcw className="w-5 h-5 text-contrast-muted" />
              <span>{getLoc('రద్దు చేయండి', 'Cancel Camera', 'रद्द करें')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Image Upload / Camera Selection Area */}
      {!imagePreviewUrl && !isCameraActive && (
        <div className="space-y-6">
          <div className="aspect-[16/9] max-h-72 w-full overflow-hidden rounded-2xl bg-cream-surface border-2 border-dashed border-parrot/60 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 bg-action-light border-2 border-parrot rounded-full flex items-center justify-center text-action shadow-sm">
              <Camera className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-contrast">
                {getLoc('రశీదు ఫోటో తీయండి లేదా అప్‌లోడ్ చేయండి', 'Take a Photo or Upload Receipt', 'रसीद की फोटो लें या अपलोड करें')}
              </h3>
              <p className="text-xs sm:text-sm text-contrast-muted mt-1 max-w-md">
                {getLoc(
                  'రశీదు స్పష్టంగా, కాంతిలో, బరువులు మరియు ధర అంకెలు కనిపించేలా చూడండి.',
                  'Ensure numbers, gross weight, deductions, and rates are clearly visible.',
                  'सुनिश्चित करें कि वजन, कटौती और दर स्पष्ट रूप से दिखाई दे रहे हैं।'
                )}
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
              onClick={startLiveCamera}
              className="touch-target py-4 px-6 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base sm:text-lg flex items-center justify-center gap-3 shadow-md border-2 border-parrot transition-all active:scale-95"
            >
              <Camera className="w-6 h-6 text-parrot" />
              <span>{getLoc('కెమెరాతో ఫోటో తీయండి', 'Take Photo with Camera', 'कैमरे से फोटो लें')}</span>
            </button>

            <button
              onClick={() => galleryInputRef.current?.click()}
              className="touch-target py-4 px-6 rounded-2xl bg-white hover:bg-action-light text-contrast font-black text-base sm:text-lg flex items-center justify-center gap-3 shadow-sm border-2 border-parrot transition-all"
            >
              <UploadCloud className="w-6 h-6 text-action" />
              <span>{getLoc('గ్యాలరీ నుండి ఎంచుకోండి', 'Choose from Gallery', 'गैलरी से चुनें')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Image Preview with Replace Photo, Zoom Lightbox & AI Extract */}
      {imagePreviewUrl && (
        <div className="space-y-6">
          <div className="relative aspect-[16/9] max-h-80 w-full overflow-hidden rounded-2xl bg-cream-surface border-2 border-parrot shadow-sm group">
            <img 
              src={imagePreviewUrl} 
              alt={getLoc('రశీదు ప్రివ్యూ', 'Receipt Preview', 'रसीद पूर्वावलोकन')}
              onClick={() => setIsZoomOpen(true)}
              className="w-full h-full object-contain cursor-zoom-in"
            />
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsZoomOpen(true)}
                className="px-3 py-2 rounded-xl bg-white/95 text-contrast font-bold text-xs sm:text-sm shadow-md border border-parrot flex items-center gap-1.5 hover:bg-white"
                title={getLoc('పెద్దదిగా చూడండి', 'Enlarge Photo', 'बड़ा करके देखें')}
              >
                <Maximize2 className="w-4 h-4 text-action" />
                <span>{getLoc('జూమ్', 'Zoom', 'ज़ूम')}</span>
              </button>
              <button
                type="button"
                onClick={handleReplacePhoto}
                className="px-3 py-2 rounded-xl bg-white/95 text-contrast font-bold text-xs sm:text-sm shadow-md border border-parrot flex items-center gap-1.5 hover:bg-white"
              >
                <RefreshCw className="w-4 h-4 text-action" />
                <span>{getLoc('మరొక ఫోటో', 'Replace', 'बदलें')}</span>
              </button>
            </div>
          </div>

          {/* Receipt Preview Enlargement Modal (Lightbox Zoom) */}
          {isZoomOpen && (
            <div
              className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs"
              onClick={() => setIsZoomOpen(false)}
            >
              <div
                className="relative max-w-4xl max-h-[90vh] w-full bg-white rounded-3xl p-4 overflow-hidden border-2 border-parrot shadow-2xl flex flex-col items-center"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-full flex items-center justify-between pb-3 border-b border-gray-200">
                  <span className="font-extrabold text-sm sm:text-base text-contrast">
                    {getLoc('రశీదు ప్రివ్యూ (పెద్దదిగా)', 'Receipt Full Preview', 'रसीद पूर्ण पूर्वावलोकन')}
                  </span>
                  <button
                    onClick={() => setIsZoomOpen(false)}
                    className="p-1.5 rounded-full hover:bg-gray-100 text-contrast"
                    aria-label="Close Zoom"
                  >
                    <X className="w-6 h-6 text-contrast" />
                  </button>
                </div>
                <div className="w-full max-h-[75vh] overflow-auto flex items-center justify-center p-2">
                  <img
                    src={imagePreviewUrl}
                    alt={getLoc('రశీదు ప్రివ్యూ (పెద్దదిగా)', 'Enlarged Receipt', 'रसीद पूर्ण पूर्वावलोकन')}
                    className="max-h-[72vh] w-auto object-contain rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="bg-action-light border-2 border-parrot rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <span className="font-extrabold text-contrast block text-sm sm:text-base">
                {getLoc('రశీదు సిద్ధంగా ఉంది', 'Receipt Photo Ready', 'रसीद तैयार है')}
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
                  <span>{getLoc('జెమిని AI గుర్తిస్తోంది...', 'Scanning with Gemini...', 'जेमिनी AI पहचान रहा है...')}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 text-parrot" />
                  <span>{getLoc('వివరాలు గుర్తించండి', 'Extract Details', 'विवरण पहचानें')}</span>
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
              {getLoc('స్కాన్ పూర్తయింది', 'Scan Completed', 'स्कैन पूरा हुआ')}
            </span>
            <span className="text-xs font-bold text-contrast-muted">
              {getLoc('విశ్వసనీయత:', 'Confidence:', 'विश्वसनीयता:')} {extractedResult.overall_confidence}
            </span>
          </div>

          {/* Missing fields alert */}
          {extractedResult.missing_fields.length > 0 && (
            <div className="bg-amber-50 border-2 border-amber-300 text-amber-900 p-4 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm">
                <span className="font-extrabold block">
                  {getLoc('రశీదులో కనబడని వివరాలు:', 'Missing Information on Receipt:', 'रसीद में अनुपलब्ध विवरण:')}
                </span>
                <p>
                  {extractedResult.missing_fields.join(', ')}
                </p>
                <p className="text-xs text-amber-800 font-medium">
                  {getLoc(
                    'ఇవి సున్నాగా పరిగణించబడవు. దయచేసి తదుపరి సమీక్షలో నిర్ధారించండి.',
                    'These are never assumed as zero. Please confirm or provide them in review.',
                    'इन्हें शून्य नहीं माना जाएगा। कृपया समीक्षा में इनकी पुष्टि करें।'
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Clarification questions */}
          {extractedResult.clarification_questions.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-black text-contrast block">
                {getLoc('స్పష్టత ప్రశ్నలు:', 'Clarification Questions:', 'स्पष्टीकरण प्रश्न:')}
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
