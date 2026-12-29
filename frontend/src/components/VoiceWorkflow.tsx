import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Play,
  Pause,
  RotateCcw,
  UploadCloud,
  ArrowRight,
  AlertCircle,
  Loader2,
  Sparkles,
  Volume2,
  FileAudio,
  CheckCircle2,
  RefreshCw,
  Clock,
  HardDrive
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { api } from '../services/api';
import { MultimodalExtractionResponse, ExtractedTransactionFields, ClarificationQuestion } from '../types/api';
import { useAudioVisualizer } from '../hooks/useAudioVisualizer';
import { BackToHomeButton } from './BackToHomeButton';

interface VoiceWorkflowProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  initialFile?: File | null;
  initialMode?: 'record' | 'upload';
  onSuccess: (
    fields: ExtractedTransactionFields,
    transcript?: string | null,
    questions?: ClarificationQuestion[]
  ) => void;
  onCancel?: () => void;
  onBackToHome?: () => void;
}

export const VoiceWorkflow: React.FC<VoiceWorkflowProps> = ({
  t,
  uiLanguage = 'te',
  initialFile = null,
  initialMode = 'record',
  onSuccess,
  onCancel,
  onBackToHome,
}) => {
  const [workflowMode, setWorkflowMode] = useState<'record' | 'upload'>(
    initialFile ? 'upload' : initialMode
  );
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(initialFile || null);
  const [audioFileName, setAudioFileName] = useState<string>(initialFile?.name || '');
  const [audioFileSize, setAudioFileSize] = useState<number>(initialFile?.size || 0);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extractedResult, setExtractedResult] = useState<MultimodalExtractionResponse | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { audioLevels, startVisualization, stopVisualization } = useAudioVisualizer(16);
  const hasAutoStartedRef = useRef<boolean>(false);

  // Auto-start recording on homepage mic click if in record mode and no file
  useEffect(() => {
    if (initialMode === 'record' && !initialFile && !hasAutoStartedRef.current) {
      hasAutoStartedRef.current = true;
      startRecording();
    }
  }, [initialMode, initialFile]);

  // Initialize from initialFile if supplied
  useEffect(() => {
    if (initialFile) {
      setWorkflowMode('upload');
      setAudioBlob(initialFile);
      setAudioFileName(initialFile.name);
      setAudioFileSize(initialFile.size);
      const url = URL.createObjectURL(initialFile);
      setAudioUrl(url);

      const probe = new Audio(url);
      probe.onloadedmetadata = () => {
        if (!isNaN(probe.duration) && isFinite(probe.duration)) {
          setAudioDuration(probe.duration);
        }
      };
    }
  }, [initialFile]);

  // Clean up timer and media stream on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Clean up audio URL when changed
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  // Clean up media resources when navigating away
  const cleanupMedia = () => {
    stopVisualization();
    if (mediaRecorderRef.current && isRecording) {
      try {
        mediaRecorderRef.current.stop();
      } catch (_) {}
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
  };

  // Format seconds to mm:ss
  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Start browser MediaRecorder
  const startRecording = async () => {
    setErrorMsg(null);
    setAudioBlob(null);
    setAudioDuration(0);
    setCurrentTime(0);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setExtractedResult(null);
    audioChunksRef.current = [];

    // Stop any existing tracks before requesting a fresh stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      startVisualization(stream);

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
        ? 'audio/ogg'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = (event) => {
        console.warn('MediaRecorder error event:', event);
      };

      // Handle unexpected track ending
      stream.getAudioTracks().forEach((track) => {
        track.onended = () => {
          console.warn('Microphone audio track ended unexpectedly');
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
          }
        };
      });

      recorder.onstop = () => {
        stopVisualization();
        const type = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type });
        setAudioBlob(blob);
        setAudioFileName(
          uiLanguage === 'te'
            ? 'రైతు నోటి మాట రికార్డింగ్'
            : (uiLanguage === 'hi' ? 'किसान आवाज़ रिकॉर्डिंग' : 'Farmer Voice Recording')
        );
        setAudioFileSize(blob.size);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }

        const probe = new Audio(url);
        probe.onloadedmetadata = () => {
          if (!isNaN(probe.duration) && isFinite(probe.duration) && probe.duration > 0) {
            setAudioDuration(probe.duration);
          }
        };
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev + 1 >= 60) {
            // Auto-stop at 60 seconds (backend maximum allowed duration)
            setTimeout(() => {
              if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                mediaRecorderRef.current.stop();
                setIsRecording(false);
              }
            }, 0);
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err: any) {
      console.warn('MediaRecorder error or permission denied:', err);
      setErrorMsg(
        uiLanguage === 'te'
          ? 'మైక్రోఫోన్ అనుమతి లభించలేదు. దయచేసి ఆడియో ఫైల్ అప్‌లోడ్ ఎంచుకోండి.'
          : (uiLanguage === 'hi'
              ? 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ऑडियो फ़ाइल अपलोड करें।'
              : 'Microphone permission not granted. Please upload an audio recording file instead.')
      );
    }
  };

  // Stop recording
  const stopRecording = () => {
    stopVisualization();
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  // Cancel current recording
  const cancelRecording = () => {
    stopVisualization();
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setAudioBlob(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setRecordingSeconds(0);
    setAudioDuration(0);
    setCurrentTime(0);
    audioChunksRef.current = [];
    setErrorMsg(null);
  };

  // Toggle playback
  const togglePlayAudio = () => {
    if (!audioElementRef.current) return;
    if (isPlaying) {
      audioElementRef.current.pause();
      setIsPlaying(false);
    } else {
      audioElementRef.current.play();
      setIsPlaying(true);
    }
  };

  // Handle local file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (file) {
      setWorkflowMode('upload');
      setAudioBlob(file);
      setAudioFileName(file.name);
      setAudioFileSize(file.size);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const url = URL.createObjectURL(file);
      setAudioUrl(url);

      const probe = new Audio(url);
      probe.onloadedmetadata = () => {
        if (!isNaN(probe.duration) && isFinite(probe.duration)) {
          setAudioDuration(probe.duration);
        }
      };
    }
  };

  // Run AI extraction
  const handleExtract = async () => {
    if (!audioBlob || isAudioTooShort) return;
    setIsExtracting(true);
    setErrorMsg(null);

    try {
      const response = await api.extractVoice(audioBlob, uiLanguage);
      setExtractedResult(response);
      setIsExtracting(false);

      // Notify parent
      onSuccess(
        response.extracted_fields,
        response.verbatim_transcript,
        response.clarification_questions
      );
    } catch (err: any) {
      console.error('Voice extraction error:', err);
      setIsExtracting(false);
      const serverMsg = err.data?.detail?.message_te && uiLanguage === 'te'
        ? err.data.detail.message_te
        : (err.data?.detail?.message_hi && uiLanguage === 'hi'
            ? err.data.detail.message_hi
            : (err.data?.detail?.message_en || err.message));
      setErrorMsg(
        serverMsg ||
        (uiLanguage === 'te'
          ? 'వాయిస్ ఎక్స్‌ట్రాక్షన్ విఫలమైంది. దయచేసి వివరాలను మాన్యువల్‌గా నమోదు చేయండి.'
          : (uiLanguage === 'hi'
              ? 'आवाज़ पहचान विफल रही। कृपया सीधे विवरण भरें।'
              : 'Voice extraction failed. Please enter details manually.'))
      );
    }
  };

  const locLang = uiLanguage === 'te' ? 'భాష:' : (uiLanguage === 'hi' ? 'भाषा:' : 'Language:');
  const locModel = uiLanguage === 'te' ? 'మోడల్:' : (uiLanguage === 'hi' ? 'मॉडल:' : 'Model:');
  const locTranscript = uiLanguage === 'te'
    ? 'ఖచ్చితమైన మాటలు:'
    : (uiLanguage === 'hi' ? 'वास्तविक शब्द:' : 'Verbatim Transcript:');
  const locExtracting = uiLanguage === 'te'
    ? 'వివరాలను గుర్తిస్తోంది...'
    : (uiLanguage === 'hi' ? 'विवरण निकाला जा रहा है...' : 'Extracting transaction details...');

  // Effective duration display (either probe metadata or recording timer)
  const displayDuration = audioDuration > 0 ? audioDuration : recordingSeconds;

  // Guardrail: Empty or too-short recordings cannot proceed to extraction
  const isAudioTooShort = Boolean(
    audioBlob &&
    !isRecording &&
    (audioBlob.size === 0 || (displayDuration > 0 && displayDuration < 2.0) || (displayDuration === 0 && recordingSeconds < 2))
  );
  const tooShortMsg = uiLanguage === 'te'
    ? 'ఆడియో చాలా తక్కువగా ఉంది (కనీసం 2-3 సెకన్లు మాట్లాడండి).'
    : uiLanguage === 'hi'
    ? 'ऑडियो बहुत छोटा है (कम से कम 2-3 सेकंड बोलें)।'
    : 'Recording is too short (minimum 2-3 seconds required).';

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-6 max-w-4xl mx-auto">

      {/* Top Header with Back to Home & Cancel Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            {workflowMode === 'upload' ? <FileAudio className="w-7 h-7" /> : <Volume2 className="w-7 h-7" />}
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {workflowMode === 'upload' ? t.audioPreviewTitle : (uiLanguage === 'te' ? 'వాయిస్ రికార్డింగ్ & గుర్తింపు' : (uiLanguage === 'hi' ? 'आवाज़ रिकॉर्डिंग व सत्यापन' : 'Voice Recording & Verification'))}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {workflowMode === 'upload'
                ? (uiLanguage === 'te' ? 'ఎంచుకున్న ఆడియో వివరాలు పరిశీలించి నేరుగా లెక్కను వెలికితీయండి' : (uiLanguage === 'hi' ? 'ऑडियो विवरण देखें और सीधे लेन-देन विवरण निकालें' : 'Review selected audio recording and extract transaction details directly'))
                : (uiLanguage === 'te' ? 'మీ పంట అమ్మకం వివరాలు మాట్లాడండి లేదా ఆడియో ఫైల్ ఎంచుకోండి' : (uiLanguage === 'hi' ? 'अपनी फसल बिक्री के विवरण बोलें या ऑडियो फ़ाइल चुनें' : 'Speak your sale details or select an audio recording'))}
            </p>
          </div>
        </div>

        {/* Standardized Upper-Right Back to Home Button */}
        {(onBackToHome || onCancel) && (
          <div className="w-full sm:w-auto flex justify-end">
            <BackToHomeButton
              onBackToHome={onBackToHome || onCancel!}
              uiLanguage={uiLanguage}
              hasUnsavedChanges={isRecording || audioBlob !== null}
              warningMessage={
                uiLanguage === 'te'
                  ? 'రికార్డింగ్ లేదా ఎంచుకున్న ఆడియో తొలగించబడుతుంది. మీరు ఖచ్చితంగా హోమ్‌కి తిరిగి వెళ్లాలనుకుంటున్నారా?'
                  : uiLanguage === 'hi'
                  ? 'आपकी रिकॉर्डिंग या चयनित ऑडियो हटा दिया जाएगा। क्या आप होम पर वापस जाना चाहते हैं?'
                  : 'Your recording or selected audio file will be discarded. Are you sure you want to go back to Home?'
              }
              onBeforeNavigate={cleanupMedia}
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

      {/* Hidden File Input for Upload & Replace */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm"
        className="hidden"
        aria-label="Upload Audio Recording"
      />

      {/* Hidden Audio Element for Playback */}
      {audioUrl && (
        <audio
          ref={audioElementRef}
          src={audioUrl}
          onEnded={() => setIsPlaying(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          className="hidden"
        />
      )}

      {/* ========================================================================= */}
      {/* 1. SELECTED RECORDING PREVIEW CARD (When file is selected from Home/Upload) */}
      {/* ========================================================================= */}
      {workflowMode === 'upload' && audioBlob && audioUrl && (
        <div className="bg-action-light border-2 border-parrot rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">

          {/* Card Header with Status Badge */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-parrot/40 pb-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-action flex-shrink-0" />
              <span className="font-black text-lg text-contrast">
                {t.recordingReady}
              </span>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-black bg-white text-action border border-parrot self-start sm:self-auto shadow-sm">
              Gemini 4 Multimodal Audio
            </span>
          </div>

          {/* Metadata Grid: Filename, Actual Duration, File Size */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

            {/* Filename */}
            <div className="p-4 rounded-2xl bg-white border border-parrot/60 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-action-light text-action flex items-center justify-center flex-shrink-0">
                <FileAudio className="w-5 h-5" />
              </div>
              <div className="overflow-hidden">
                <span className="text-xs font-bold text-contrast-muted block">
                  {t.audioFilename}
                </span>
                <span className="text-sm font-black text-contrast truncate block" title={audioFileName}>
                  {audioFileName || 'recording.wav'}
                </span>
              </div>
            </div>

            {/* Actual Duration */}
            <div className="p-4 rounded-2xl bg-white border border-parrot/60 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-action-light text-action flex items-center justify-center flex-shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-contrast-muted block">
                  {t.audioDuration}
                </span>
                <span className="text-sm font-black text-contrast font-mono">
                  {formatTime(displayDuration)}
                </span>
              </div>
            </div>

            {/* File Size */}
            <div className="p-4 rounded-2xl bg-white border border-parrot/60 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-action-light text-action flex items-center justify-center flex-shrink-0">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-contrast-muted block">
                  {t.audioFileSize}
                </span>
                <span className="text-sm font-black text-contrast font-mono">
                  {audioFileSize > 0 ? `${(audioFileSize / 1024).toFixed(1)} KB` : '—'}
                </span>
              </div>
            </div>

          </div>

          {/* Playback Control Bar */}
          <div className="p-4 rounded-2xl bg-white border-2 border-parrot flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <button
                onClick={togglePlayAudio}
                className="w-12 h-12 rounded-full bg-action text-white flex items-center justify-center shadow-md hover:bg-action-hover transition-all active:scale-95"
                aria-label={isPlaying ? 'Pause Audio' : 'Play Audio'}
              >
                {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
              </button>
              <div>
                <span className="font-black text-contrast block text-sm sm:text-base">
                  {t.listenToRecording}
                </span>
                <span className="text-xs font-mono font-bold text-contrast-muted">
                  {formatTime(currentTime)} / {formatTime(displayDuration)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (audioElementRef.current) {
                    audioElementRef.current.currentTime = 0;
                    audioElementRef.current.play();
                    setIsPlaying(true);
                  }
                }}
                className="touch-target px-3 py-2 rounded-xl bg-cream hover:bg-action-light text-contrast font-bold text-xs border border-parrot/60 flex items-center gap-1.5"
                title="Restart Playback"
              >
                <RotateCcw className="w-3.5 h-3.5 text-action" />
                <span className="hidden sm:inline">{uiLanguage === 'te' ? 'మళ్ళీ' : (uiLanguage === 'hi' ? 'पुनः' : 'Replay')}</span>
              </button>
            </div>
          </div>

          {/* Actions: Extract Transaction (Primary) + Replace Audio (Secondary) */}
          <div className="space-y-3 pt-2">
            {isAudioTooShort && (
              <div className="w-full bg-amber-50 border border-amber-300 text-amber-800 rounded-xl p-2.5 text-xs font-bold text-center">
                {tooShortMsg}
              </div>
            )}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">

            {/* Secondary: Replace Audio */}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="touch-target w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-white hover:bg-cream text-contrast font-black text-sm sm:text-base flex items-center justify-center gap-2.5 border-2 border-parrot/60 shadow-sm transition-all"
            >
              <RefreshCw className="w-5 h-5 text-action" />
              <span>{t.replaceAudioButton}</span>
            </button>

            {/* Primary: Extract Transaction Details */}
            <button
              onClick={handleExtract}
              disabled={isExtracting || isAudioTooShort}
              className="touch-target w-full sm:w-auto px-8 py-4 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base sm:text-lg flex items-center justify-center gap-3 border-2 border-parrot shadow-md transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin text-parrot" />
                  <span>{locExtracting}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-6 h-6 text-parrot" />
                  <span>{t.extractTransactionButton}</span>
                  <ArrowRight className="w-6 h-6" />
                </>
              )}
            </button>

            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. RECORDING AREA (Active when in 'record' mode or no file selected)       */}
      {/* ========================================================================= */}
      {workflowMode === 'record' && (
        <div className="bg-cream-surface border-2 border-parrot/40 rounded-2xl p-6 flex flex-col items-center justify-center space-y-5 text-center">

          {/* Visual Waveform: Web Audio API frequency bars */}
          <div className="flex items-center justify-center gap-1.5 h-14 w-full max-w-md">
            {audioLevels.map((height, i) => (
              <div
                key={i}
                className={`w-2 rounded-full transition-all duration-75 ${
                  isRecording
                    ? 'bg-action'
                    : audioBlob
                    ? 'bg-parrot'
                    : 'bg-gray-200'
                }`}
                style={{
                  height: `${isRecording ? Math.max(8, height) : audioBlob ? 16 : 8}px`,
                }}
              />
            ))}
          </div>

          {/* Timer display */}
          <div className="text-3xl font-black text-contrast tracking-wider font-mono">
            {formatTime(recordingSeconds)}
          </div>

          {/* Recording Status Message */}
          <div className="space-y-2 w-full max-w-md">
            <p className="text-xs sm:text-sm font-bold text-contrast-muted">
              {isRecording
                ? (uiLanguage === 'te' ? 'వినబడుతోంది... పంట, బరువు, క్వింటాలు ధర, తరుగు చెప్పండి' : (uiLanguage === 'hi' ? 'सुन रहे हैं... फसल, वजन, क्विंटल भाव और कटौती बोलें' : 'Listening... Speak crop, gross weight, rate, and deduction'))
                : audioBlob
                ? (uiLanguage === 'te' ? 'ఆడియో సిద్ధంగా ఉంది. సరిచూసి ఎక్స్‌ట్రాక్ట్ చేయండి' : (uiLanguage === 'hi' ? 'ऑडियो तैयार है। समीक्षा करें या विवरण निकालें' : 'Audio captured. Review and extract transaction details'))
                : t.startRecordingPrompt}
            </p>
            {isAudioTooShort && (
              <div className="bg-amber-50 border border-amber-300 text-amber-800 rounded-xl p-2.5 text-xs font-bold text-center">
                {tooShortMsg}
              </div>
            )}
          </div>

          {/* Mic / Stop / Upload Controls */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            {isRecording ? (
              <>
                <button
                  onClick={stopRecording}
                  className="touch-target px-6 py-3.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-base sm:text-lg flex items-center gap-2.5 shadow-md border-2 border-red-400 transition-all active:scale-95 animate-pulse"
                >
                  <Square className="w-6 h-6 text-white" />
                  <span>{uiLanguage === 'te' ? 'రికార్డింగ్ ఆపండి' : (uiLanguage === 'hi' ? 'रिकॉर्डिंग रोकें' : 'Stop Recording')}</span>
                </button>
                <button
                  onClick={cancelRecording}
                  className="touch-target px-4 py-3 rounded-2xl bg-white hover:bg-gray-100 text-contrast font-bold text-sm sm:text-base flex items-center gap-1.5 border border-gray-300"
                >
                  <RotateCcw className="w-5 h-5 text-contrast-muted" />
                  <span>{t.cancelButton}</span>
                </button>
              </>
            ) : audioBlob ? (
              <>
                <button
                  onClick={startRecording}
                  className="touch-target px-5 py-3 rounded-2xl bg-white hover:bg-action-light text-contrast font-black text-sm sm:text-base flex items-center gap-2 border-2 border-parrot/60 shadow-sm transition-all"
                >
                  <RotateCcw className="w-5 h-5 text-action" />
                  <span>{uiLanguage === 'te' ? 'మళ్ళీ రికార్డ్ చేయండి' : (uiLanguage === 'hi' ? 'फिर से रिकॉर्ड करें' : 'Record Again')}</span>
                </button>

                <button
                  onClick={handleExtract}
                  disabled={isExtracting || isAudioTooShort}
                  className="touch-target px-6 py-3.5 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base flex items-center gap-2 border-2 border-parrot shadow-md transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-parrot" />
                      <span>{locExtracting}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 text-parrot" />
                      <span>{t.extractTransactionButton}</span>
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="touch-target px-4 py-3 rounded-2xl bg-white hover:bg-action-light text-contrast font-bold text-sm sm:text-base flex items-center gap-2 border border-gray-300 shadow-sm"
                >
                  <UploadCloud className="w-5 h-5 text-action" />
                  <span>{t.heroChooseRecordingButton}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={startRecording}
                  className="touch-target px-6 py-3.5 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base sm:text-lg flex items-center gap-2.5 shadow-md border-2 border-parrot transition-all active:scale-95"
                >
                  <Mic className="w-6 h-6 text-parrot" />
                  <span>{uiLanguage === 'te' ? 'మాట్లాడండి' : (uiLanguage === 'hi' ? 'बोलना शुरू करें' : 'Start Recording')}</span>
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="touch-target px-4 py-3 rounded-2xl bg-white hover:bg-action-light text-contrast font-bold text-sm sm:text-base flex items-center gap-2 border-2 border-parrot/60 shadow-sm"
                >
                  <UploadCloud className="w-5 h-5 text-action" />
                  <span>{t.heroChooseRecordingButton}</span>
                </button>
              </>
            )}
          </div>

          {/* If audio was recorded in record mode, show playback bar */}
          {audioBlob && audioUrl && !isRecording && (
            <div className="w-full pt-4 border-t border-parrot/30 flex items-center justify-center gap-3">
              <button
                onClick={togglePlayAudio}
                className="w-10 h-10 rounded-full bg-action text-white flex items-center justify-center shadow hover:bg-action-hover transition-colors"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
              <span className="text-sm font-bold text-contrast">
                {t.listenToRecording} ({formatTime(displayDuration)})
              </span>
            </div>
          )}

        </div>
      )}

      {/* Transcript & Extracted Summary if available */}
      {extractedResult && (
        <div className="border-2 border-parrot rounded-2xl p-5 bg-white space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black px-2.5 py-1 rounded-full bg-action-light text-action border border-parrot">
              {locLang} {extractedResult.detected_language_name}
            </span>
            <span className="text-xs font-bold text-contrast-muted">
              {locModel} {extractedResult.model_used}
            </span>
          </div>

          {extractedResult.verbatim_transcript && (
            <div className="bg-cream-surface p-3 rounded-xl border border-parrot/30 text-sm font-medium text-contrast">
              <span className="font-extrabold text-action block text-xs mb-1">
                {locTranscript}
              </span>
              "{extractedResult.verbatim_transcript}"
            </div>
          )}
        </div>
      )}

    </div>
  );
};
