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
  Volume2
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { api } from '../services/api';
import { MultimodalExtractionResponse, ExtractedTransactionFields, ClarificationQuestion } from '../types/api';
import { useAudioVisualizer } from '../hooks/useAudioVisualizer';

interface VoiceWorkflowProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  onSuccess: (
    fields: ExtractedTransactionFields, 
    transcript?: string | null, 
    questions?: ClarificationQuestion[]
  ) => void;
  onCancel?: () => void;
}

export const VoiceWorkflow: React.FC<VoiceWorkflowProps> = ({
  t: _t,
  uiLanguage = 'te',
  onSuccess,
  onCancel,
}) => {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extractedResult, setExtractedResult] = useState<MultimodalExtractionResponse | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { audioLevels, startVisualization, stopVisualization } = useAudioVisualizer(16);

  // Clean up audio URL and timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  // Format seconds to mm:ss
  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Start browser MediaRecorder
  const startRecording = async () => {
    setErrorMsg(null);
    setAudioBlob(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setExtractedResult(null);
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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

      recorder.onstop = () => {
        stopVisualization();
        const type = recorder.mimeType || 'audio/wav';
        const blob = new Blob(audioChunksRef.current, { type });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start(100);
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn('MediaRecorder error or permission denied:', err);
      setErrorMsg(
        uiLanguage === 'te'
          ? 'మైక్రోఫోన్ అనుమతి లభించలేదు. దయచేసి ఆడియో ఫైల్ అప్‌లోడ్ ఎంచుకోండి.'
          : 'Microphone permission not granted. Please upload an audio recording file instead.'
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
  };

  // Cancel current recording
  const cancelRecording = () => {
    stopVisualization();
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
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
      setAudioBlob(file);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
    }
  };

  // Run AI extraction
  const handleExtract = async () => {
    if (!audioBlob) return;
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
      setErrorMsg(
        err.message || 
        (uiLanguage === 'te' 
          ? 'వాయిస్ ఎక్స్‌ట్రాక్షన్ విఫలమైంది. దయచేసి వివరాలను మాన్యువల్‌గా నమోదు చేయండి.' 
          : 'Voice extraction failed. Please enter details manually.')
      );
    }
  };

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-6 max-w-4xl mx-auto">
      {/* Title & Header */}
      <div className="flex items-center justify-between border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            <Volume2 className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {uiLanguage === 'te' ? 'వాయిస్ రికార్డింగ్ & గుర్తింపు' : 'Voice Recording & Extraction'}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {uiLanguage === 'te' 
                ? 'మీ పంట అమ్మకం వివరాలు మాట్లాడండి లేదా ఆడియో ఫైల్ ఎంచుకోండి' 
                : 'Speak your sale details or upload an audio voice note'}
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

      {/* Recording Area */}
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
        <p className="text-xs sm:text-sm font-bold text-contrast-muted">
          {isRecording
            ? (uiLanguage === 'te' ? 'వినబడుతోంది... పంట, బరువు, క్వింటాలు ధర, తరుగు చెప్పండి' : 'Listening... Speak crop, gross weight, rate, and tare deduction')
            : audioBlob
            ? (uiLanguage === 'te' ? 'ఆడియో సిద్ధంగా ఉంది. సరిచూసి ఎక్స్‌ట్రాక్ట్ చేయండి' : 'Audio captured. Review or submit for extraction')
            : (uiLanguage === 'te' ? 'రికార్డ్ చేయడానికి మైక్రోఫోన్ బటన్ నొక్కండి' : 'Click microphone button to record')}
        </p>

        {/* Mic / Stop Controls */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          {!isRecording ? (
            <button
              onClick={startRecording}
              className="touch-target px-6 py-3.5 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base sm:text-lg flex items-center gap-2.5 shadow-md border-2 border-parrot transition-all active:scale-95"
            >
              <Mic className="w-6 h-6 text-parrot" />
              <span>{uiLanguage === 'te' ? 'మాట్లాడండి (Start Recording)' : 'Start Recording'}</span>
            </button>
          ) : (
            <button
              onClick={stopRecording}
              className="touch-target px-6 py-3.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-base sm:text-lg flex items-center gap-2.5 shadow-md border-2 border-red-400 transition-all active:scale-95 animate-pulse"
            >
              <Square className="w-6 h-6 text-white" />
              <span>{uiLanguage === 'te' ? 'రికార్డింగ్ ఆపండి (Stop)' : 'Stop Recording'}</span>
            </button>
          )}

          {isRecording && (
            <button
              onClick={cancelRecording}
              className="touch-target px-4 py-3 rounded-2xl bg-white hover:bg-gray-100 text-contrast font-bold text-sm sm:text-base flex items-center gap-1.5 border border-gray-300"
            >
              <RotateCcw className="w-5 h-5 text-contrast-muted" />
              <span>{uiLanguage === 'te' ? 'రద్దు' : 'Cancel'}</span>
            </button>
          )}

          {/* Upload File Button */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="touch-target px-4 py-3 rounded-2xl bg-white hover:bg-action-light text-contrast font-bold text-sm sm:text-base flex items-center gap-2 border-2 border-parrot/60 shadow-sm"
          >
            <UploadCloud className="w-5 h-5 text-action" />
            <span>{uiLanguage === 'te' ? 'ఫైల్ ఎంచుకోండి (Upload File)' : 'Upload Audio File'}</span>
          </button>
        </div>
      </div>

      {/* Playback preview & AI Extract Action */}
      {audioBlob && audioUrl && (
        <div className="bg-action-light border-2 border-parrot rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={togglePlayAudio}
                className="w-12 h-12 rounded-full bg-action text-white flex items-center justify-center shadow-md hover:bg-action-hover transition-all"
                aria-label={isPlaying ? 'Pause Audio' : 'Play Audio'}
              >
                {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
              </button>
              <div>
                <span className="font-extrabold text-contrast block text-sm sm:text-base">
                  {uiLanguage === 'te' ? 'రికార్డింగ్ వినండి' : 'Listen to Recording'}
                </span>
                <span className="text-xs text-contrast-muted font-medium">
                  {audioBlob.size > 0 ? `${(audioBlob.size / 1024).toFixed(1)} KB` : ''}
                </span>
              </div>
            </div>

            <audio
              ref={audioElementRef}
              src={audioUrl}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />

            {/* AI Extraction Button */}
            <button
              onClick={handleExtract}
              disabled={isExtracting}
              className="touch-target w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base flex items-center justify-center gap-2 border-2 border-parrot shadow-md transition-all disabled:opacity-60"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-parrot" />
                  <span>{uiLanguage === 'te' ? 'వివరాలను గుర్తిస్తోంది...' : 'Extracting with Gemini...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 text-parrot" />
                  <span>{uiLanguage === 'te' ? 'వివరాలు గుర్తించండి (Extract)' : 'Extract Transaction'}</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Transcript & Extracted Summary if available */}
      {extractedResult && (
        <div className="border-2 border-parrot rounded-2xl p-5 bg-white space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black px-2.5 py-1 rounded-full bg-action-light text-action border border-parrot">
              భాష: {extractedResult.detected_language_name}
            </span>
            <span className="text-xs font-bold text-contrast-muted">
              మోడల్: {extractedResult.model_used}
            </span>
          </div>

          {extractedResult.verbatim_transcript && (
            <div className="bg-cream-surface p-3 rounded-xl border border-parrot/30 text-sm font-medium text-contrast">
              <span className="font-extrabold text-action block text-xs mb-1">
                {uiLanguage === 'te' ? 'ఖచ్చితమైన మాటలు (Verbatim Transcript):' : 'Verbatim Transcript:'}
              </span>
              "{extractedResult.verbatim_transcript}"
            </div>
          )}
        </div>
      )}
    </div>
  );
};
