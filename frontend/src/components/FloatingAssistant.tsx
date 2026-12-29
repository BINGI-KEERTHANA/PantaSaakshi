import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Mic, 
  Square, 
  X, 
  Minus, 
  Volume2, 
  VolumeX, 
  Loader2, 
  Sparkles, 
  Scale, 
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { api } from '../services/api';
import { AssistantResponse } from '../types/api';
import { useAudioVisualizer } from '../hooks/useAudioVisualizer';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  isVoiceInput?: boolean;
  isTranscribing?: boolean;
  transcriptionError?: boolean;
  audioToken?: string | null;
  audioBase64?: string | null;
  audioMimeType?: string | null;
  detectedLanguage?: string;
  languageName?: string;
  isFinancial?: boolean;
  isMsp?: boolean;
  calculationSummary?: Record<string, any> | null;
  mspBenchmark?: Record<string, any> | null;
  clarificationNeeded?: boolean;
  audioLoading?: boolean;
  audioError?: string | null;
}

interface FloatingAssistantProps {
  uiLanguage?: string;
}

export const FloatingAssistant: React.FC<FloatingAssistantProps> = ({
  uiLanguage = 'te',
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);

  // Voice recording inside assistant
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<any>(null);

  // Real Web Audio visualizer
  const { audioLevels, startVisualization, stopVisualization } = useAudioVisualizer(12);

  // Audio playback state
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll on new message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Clean up recording and audio on unmount
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      stopVisualization();
      if (audioElementRef.current) {
        audioElementRef.current.pause();
      }
    };
  }, [stopVisualization]);

  // Format seconds mm:ss
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Helper for 3-language UI localization
  const getLoc = (teStr: string, enStr: string, hiStr?: string) => {
    if (uiLanguage === 'hi') return hiStr || enStr;
    if (uiLanguage === 'en') return enStr;
    return teStr;
  };

  // Safe Markdown parser for bold (**bold**), italic (*italic*), and lists (- / * / •) without dangerouslySetInnerHTML
  const renderSafeMarkdown = (content: string): React.ReactNode => {
    if (!content) return null;

    const parseInline = (str: string): React.ReactNode[] => {
      const parts: React.ReactNode[] = [];
      let remaining = str;
      let keyIdx = 0;

      while (remaining.length > 0) {
        // Check for **bold**
        const boldMatch = remaining.match(/^(.*?)\*\*(.+?)\*\*(.*)$/);
        if (boldMatch) {
          if (boldMatch[1]) {
            parts.push(...parseInline(boldMatch[1]));
          }
          parts.push(
            <strong key={`b-${keyIdx++}`} className="font-extrabold">
              {boldMatch[2]}
            </strong>
          );
          remaining = boldMatch[3];
          continue;
        }

        // Check for *italic*
        const italicMatch = remaining.match(/^(.*?)\*(.+?)\*(.*)$/);
        if (italicMatch) {
          if (italicMatch[1]) {
            parts.push(italicMatch[1]);
          }
          parts.push(
            <em key={`it-${keyIdx++}`} className="italic">
              {italicMatch[2]}
            </em>
          );
          remaining = italicMatch[3];
          continue;
        }

        parts.push(remaining);
        break;
      }

      return parts;
    };

    const lines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let currentList: React.ReactNode[] = [];
    let inList = false;

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      // Check for list item: starts with "- ", "* ", "• "
      if (/^[-*•]\s+/.test(trimmed)) {
        inList = true;
        const itemText = trimmed.replace(/^[-*•]\s+/, '');
        currentList.push(
          <li key={`li-${idx}`} className="ml-3 list-disc">
            {parseInline(itemText)}
          </li>
        );
        return;
      }

      // If we were in a list and this line is not a list item
      if (inList) {
        elements.push(
          <ul key={`ul-${idx}`} className="space-y-1 my-1">
            {currentList}
          </ul>
        );
        currentList = [];
        inList = false;
      }

      if (trimmed === '') {
        elements.push(<div key={`empty-${idx}`} className="h-1.5" />);
      } else {
        elements.push(
          <p key={`p-${idx}`} className="leading-relaxed">
            {parseInline(line)}
          </p>
        );
      }
    });

    if (inList && currentList.length > 0) {
      elements.push(
        <ul key="ul-last" className="space-y-1 my-1">
          {currentList}
        </ul>
      );
    }

    return <div className="space-y-1">{elements}</div>;
  };

  // Start Voice Recording
  const handleStartRecording = async () => {
    try {
      // Actively stop any previous stream tracks to prevent hardware lock
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }

      audioChunksRef.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      startVisualization(stream);

      // Listen for stream or track termination from browser
      stream.getTracks().forEach((track) => {
        track.onended = () => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
          }
        };
      });

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm' 
        : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
        ? 'audio/ogg;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/ogg') 
        ? 'audio/ogg' 
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onerror = (e) => {
        console.warn('Assistant MediaRecorder error:', e);
      };

      // 250ms timeslice chunking avoids micro-chunk buffer pressure
      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      const startTime = Date.now();
      recordingTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        setRecordingSeconds(elapsed);
        // Automatic stop guard at 60 seconds (backend maximum)
        if (elapsed >= 60) {
          handleStopAndSubmitRecording();
        }
      }, 1000);
    } catch (err) {
      console.warn('Microphone error:', err);
      const micErrMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        text: getLoc(
          'మైక్రోఫోన్ అనుమతి లభించలేదు. దయచేసి బ్రౌజర్ అనుమతులను తనిఖీ చేయండి లేదా ప్రశ్నను టైప్ చేయండి.',
          'Microphone permission not granted. Please check browser permissions or type your question.',
          'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र अनुमतियों की जाँच करें या अपना प्रश्न टाइप करें।'
        ),
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, micErrMsg]);
    }
  };

  // Stop Recording and Submit
  const handleStopAndSubmitRecording = () => {
    if (!mediaRecorderRef.current || !isRecording) return;

    stopVisualization();
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    const durationSeconds = recordingSeconds;

    // Release microphone tracks immediately
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    mediaRecorderRef.current.onstop = async () => {
      const type = mediaRecorderRef.current?.mimeType || 'audio/webm';
      const blob = new Blob(audioChunksRef.current, { type });
      setIsRecording(false);
      setRecordingSeconds(0);

      // Validate minimum duration (at least 1.5s and non-empty payload)
      if (durationSeconds < 1.5 || blob.size === 0) {
        const shortAudioMsg: ChatMessage = {
          id: Date.now().toString(),
          role: 'assistant',
          text: getLoc(
            'ఆడియో చాలా తక్కువగా ఉంది (కనీసం 2 సెకన్లు మాట్లాడండి). దయచేసి మైక్ నొక్కి మళ్ళీ మాట్లాడండి.',
            'Audio too short (please speak for at least 2 seconds). Please tap the mic and try again.',
            'ऑडियो बहुत छोटा है (कृपया कम से कम 2 सेकंड बोलें)। कृपया माइक दबाकर पुनः बोलें।'
          ),
          timestamp: new Date(),
          transcriptionError: true,
        };
        setMessages((prev) => [...prev, shortAudioMsg]);
        return;
      }

      // Add user message in transcribing state
      const userMsgId = Date.now().toString();
      const userMsg: ChatMessage = {
        id: userMsgId,
        role: 'user',
        text: getLoc('🎤 మాటలను గుర్తిస్తోంది...', '🎤 Transcribing speech...', '🎤 आवाज़ पहचानी जा रही है...'),
        timestamp: new Date(),
        isVoiceInput: true,
        isTranscribing: true,
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);

      try {
        const resp: AssistantResponse = await api.askAssistantVoice(blob, sessionId, uiLanguage);
        if (resp.session_id) setSessionId(resp.session_id);

        const transcribedText = resp.transcribed_question?.trim();

        // Update user message with the verbatim transcribed speech
        setMessages((prev) =>
          prev.map((m) =>
            m.id === userMsgId
              ? {
                  ...m,
                  text: transcribedText || getLoc('🎤 [వాయిస్ సందేశం]', '🎤 [Voice Note]', '🎤 [वॉयस संदेश]'),
                  isTranscribing: false,
                }
              : m
          )
        );

        const assistantMsg: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          text: resp.answer_text,
          timestamp: new Date(),
          audioToken: resp.audio_token,
          audioBase64: resp.audio_base64,
          audioMimeType: resp.audio_mime_type,
          detectedLanguage: resp.detected_language,
          languageName: resp.language_name,
          isFinancial: resp.is_financial_calculation,
          isMsp: resp.is_msp_query,
          calculationSummary: resp.calculation_summary,
          mspBenchmark: resp.msp_benchmark,
          clarificationNeeded: resp.clarification_needed,
        };

        setMessages((prev) => [...prev, assistantMsg]);
        setIsLoading(false);

        // Auto-play speech for voice question if audio is available
        if (resp.audio_base64 && resp.audio_mime_type) {
          playAudioPayload(assistantMsg.id, resp.audio_base64, resp.audio_mime_type);
        }
      } catch (err: any) {
        setIsLoading(false);

        // Update user message to reflect transcription failure
        setMessages((prev) =>
          prev.map((m) =>
            m.id === userMsgId
              ? {
                  ...m,
                  text: getLoc('🎤 మాటలు స్పష్టంగా వినబడలేదు', '🎤 Speech not recognized', '🎤 आवाज़ स्पष्ट नहीं थी'),
                  isTranscribing: false,
                  transcriptionError: true,
                }
              : m
          )
        );

        const errMsg: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          text: getLoc(
            'క్షమించండి, మీ వాయిస్ స్పష్టంగా నమోదు కాలేదు. దయచేసి మైక్ దగ్గరగా మాట్లాడి మళ్ళీ ప్రయత్నించండి లేదా ప్రశ్నను టైప్ చేయండి.',
            'Sorry, speech was not clearly recognized. Please speak closer to the mic and try again, or type your question.',
            'क्षमा करें, आपकी आवाज़ स्पष्ट रूप से पहचानी नहीं गई। कृपया माइक के पास बोलकर पुनः प्रयास करें या प्रश्न टाइप करें।'
          ),
          timestamp: new Date(),
          transcriptionError: true,
        };
        setMessages((prev) => [...prev, errMsg]);
      }
    };

    if (mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  // Cancel Recording
  const handleCancelRecording = () => {
    stopVisualization();
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setRecordingSeconds(0);
    audioChunksRef.current = [];
  };

  // Submit Typed Question
  const handleSendText = async (questionText?: string) => {
    const textToSend = questionText || inputText.trim();
    if (!textToSend || isLoading) return;

    setInputText('');
    setHasInteracted(true);

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const resp: AssistantResponse = await api.askAssistantText(
        textToSend,
        sessionId,
        uiLanguage,
        false // on-demand TTS for typed questions
      );
      if (resp.session_id) setSessionId(resp.session_id);

      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: resp.answer_text,
        timestamp: new Date(),
        audioToken: resp.audio_token,
        audioBase64: resp.audio_base64,
        audioMimeType: resp.audio_mime_type,
        detectedLanguage: resp.detected_language,
        languageName: resp.language_name,
        isFinancial: resp.is_financial_calculation,
        isMsp: resp.is_msp_query,
        calculationSummary: resp.calculation_summary,
        mspBenchmark: resp.msp_benchmark,
        clarificationNeeded: resp.clarification_needed,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setIsLoading(false);
    } catch (err: any) {
      setIsLoading(false);
      const errMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: err.message || getLoc('ప్రశ్న విశ్లేషణ విఫలమైంది. దయచేసి మళ్ళీ ప్రయత్నించండి.', 'Analysis failed. Please try again.', 'विश्लेषण विफल रहा। कृपया पुनः प्रयास करें।'),
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errMsg]);
    }
  };

  // Play audio payload helper
  const playAudioPayload = (msgId: string, base64: string, mimeType: string) => {
    try {
      const byteCharacters = atob(base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: mimeType });
      const url = URL.createObjectURL(blob);

      if (audioElementRef.current) {
        audioElementRef.current.src = url;
        audioElementRef.current.play();
        setPlayingMessageId(msgId);
        audioElementRef.current.onended = () => {
          setPlayingMessageId(null);
          URL.revokeObjectURL(url);
        };
      }
    } catch (e) {
      console.warn('Audio play error:', e);
      setPlayingMessageId(null);
    }
  };

  // Request or replay audio for message
  const handleToggleAudio = async (msg: ChatMessage) => {
    if (playingMessageId === msg.id) {
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current.currentTime = 0;
      }
      setPlayingMessageId(null);
      return;
    }

    // 1. If we already have base64 audio, play immediately (Cached Replay)
    if (msg.audioBase64 && msg.audioMimeType) {
      playAudioPayload(msg.id, msg.audioBase64, msg.audioMimeType);
      return;
    }

    // 2. If we have an audioToken, fetch cached audio without regenerating answer
    if (msg.audioToken) {
      setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, audioLoading: true, audioError: null } : m));
      try {
        const audioResp = await api.getAssistantAudio(msg.audioToken);
        setMessages((prev) => prev.map((m) => m.id === msg.id ? { 
          ...m, 
          audioLoading: false, 
          audioBase64: audioResp.audio_base64,
          audioMimeType: audioResp.audio_mime_type 
        } : m));
        playAudioPayload(msg.id, audioResp.audio_base64, audioResp.audio_mime_type);
      } catch (err: any) {
        console.warn('Audio token retrieval failed, falling back to text-to-speech request:', err);
        // Fallback: request speech synthesis directly for this answer text in the farmer's active language
        try {
          const ttsLang = uiLanguage || msg.detectedLanguage || 'te';
          const ttsResp = await api.requestSpeechForText(msg.text, ttsLang);
          if (ttsResp.audio_base64 && ttsResp.audio_mime_type) {
            setMessages((prev) => prev.map((m) => m.id === msg.id ? { 
              ...m, 
              audioLoading: false, 
              audioBase64: ttsResp.audio_base64,
              audioMimeType: ttsResp.audio_mime_type 
            } : m));
            playAudioPayload(msg.id, ttsResp.audio_base64, ttsResp.audio_mime_type);
          } else {
            throw new Error('TTS did not return audio');
          }
        } catch {
          setMessages((prev) => prev.map((m) => m.id === msg.id ? { 
            ...m, 
            audioLoading: false, 
            audioError: getLoc('ఆడియో అందుబాటులో లేదు', 'Audio unavailable', 'ऑडियो उपलब्ध नहीं है')
          } : m));
        }
      }
      return;
    }

    // 3. If no audio token yet, request speech for this text in the farmer's active language
    setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, audioLoading: true, audioError: null } : m));
    try {
      const ttsLang = uiLanguage || msg.detectedLanguage || 'te';
      const ttsResp = await api.requestSpeechForText(msg.text, ttsLang);
      if (ttsResp.audio_base64 && ttsResp.audio_mime_type) {
        setMessages((prev) => prev.map((m) => m.id === msg.id ? { 
          ...m, 
          audioLoading: false, 
          audioBase64: ttsResp.audio_base64,
          audioMimeType: ttsResp.audio_mime_type,
          audioToken: ttsResp.audio_token 
        } : m));
        playAudioPayload(msg.id, ttsResp.audio_base64, ttsResp.audio_mime_type);
      } else {
        throw new Error('No audio returned');
      }
    } catch {
      setMessages((prev) => prev.map((m) => m.id === msg.id ? { 
        ...m, 
        audioLoading: false, 
        audioError: getLoc('ఆడియో అందుబాటులో లేదు', 'Audio unavailable', 'ऑडियो उपलब्ध नहीं है')
      } : m));
    }
  };

  // Reset conversation
  const handleNewChat = () => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
    }
    setPlayingMessageId(null);
    setMessages([]);
    setSessionId(undefined);
    setInputText('');
    handleCancelRecording();
  };

  // Suggested Questions
  const suggestedQuestions = [
    {
      label: getLoc('🌾 వరి సాధారణ రకం MSP ఎంత?', '🌾 Paddy Common MSP?', '🌾 धान (सामान्य) MSP कितना है?'),
      query: getLoc(
        'వరి సాధారణ రకం 2026-27 కనీస మద్దతు ధర ఎంత?',
        'What is the MSP rate for Common Paddy KMS 2026-27?',
        'धान सामान्य किस्म का 2026-27 न्यूनतम समर्थन मूल्य (MSP) कितना है?'
      ),
    },
    {
      label: getLoc('⚖️ 10 క్వింటాళ్లు, 20 కేజీల తరుగు', '⚖️ 10 qtl, 20kg tare deduction', '⚖️ 10 क्विंटल, 20 किलो कटौती'),
      query: getLoc(
        '10 క్వింటాళ్ల బరువు, 20 కేజీల తరుగు, ₹2400 ధరకు రైతుకు ఎంత రావాలి?',
        '10 quintals gross weight with 20 kg deduction at ₹2400 rate, what is the expected payment?',
        '10 क्विंटल कुल वजन, 20 किलो कटौती, ₹2400 दर पर किसान को कितना मिलना चाहिए?'
      ),
    },
    {
      label: getLoc('💰 హమాలీ చార్జీల నిబంధనలు', '💰 Hamali charge rules', '💰 हमाली शुल्क के नियम'),
      query: getLoc(
        'మండిలో హమాలీ, తూకం చార్జీలు రైతు చెల్లించాలా?',
        'Who bears hamali and weighing charges in the mandi?',
        'मंडी में हमाली और तौल शुल्क किसे देना होता है?'
      ),
    },
  ];

  return (
    <>
      <audio ref={audioElementRef} className="hidden" />

      {/* Floating Mascot Launch Button (Smiling Paddy Sprout) */}
      {!isOpen && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center gap-2.5 sm:gap-3 pointer-events-none">
          {/* Helpful callout badge on first load */}
          {!hasInteracted && (
            <div className="pointer-events-auto hidden sm:flex items-center gap-2 bg-white border-2 border-parrot py-1.5 px-3.5 rounded-full shadow-lg text-xs font-black text-contrast animate-bounce">
              <Sparkles className="w-3.5 h-3.5 text-action" />
              <span>{getLoc('రైతు మిత్రుడు AI', 'Ask Farmer AI', 'किसान मित्र AI')}</span>
            </div>
          )}

          <button
            onClick={() => {
              setIsOpen(true);
              setHasInteracted(true);
            }}
            className="pointer-events-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-action to-[#8BC34A] text-white flex items-center justify-center shadow-2xl border-4 border-white hover:scale-105 active:scale-95 transition-all group focus:outline-none focus:ring-4 focus:ring-parrot"
            aria-label={getLoc('రైతు సహాయకుడు', 'Open Farmer Assistant', 'किसान सहायक खोलें')}
          >
            {/* Friendly Smiling Paddy Sprout SVG Mascot */}
            <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Sprout Stem */}
              <path d="M32 58 C32 45, 32 34, 32 28" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" />
              
              {/* Left Leaf */}
              <path d="M32 38 C22 34, 12 24, 14 12 C26 12, 30 24, 32 32" fill="#91C83E" stroke="#FFFFFF" strokeWidth="2.5" />
              
              {/* Right Leaf */}
              <path d="M32 34 C42 30, 52 20, 50 8 C38 8, 34 20, 32 28" fill="#A4DE02" stroke="#FFFFFF" strokeWidth="2.5" />
              
              {/* Friendly Round Sprout Head */}
              <circle cx="32" cy="30" r="14" fill="#FFE082" stroke="#FFFFFF" strokeWidth="2.5" />
              
              {/* Happy Eyes */}
              <circle cx="27" cy="28" r="2.2" fill="#1C2E12" />
              <circle cx="37" cy="28" r="2.2" fill="#1C2E12" />
              <circle cx="28" cy="27" r="0.8" fill="#FFFFFF" />
              <circle cx="38" cy="27" r="0.8" fill="#FFFFFF" />
              
              {/* Big Warm Smile */}
              <path d="M26 33 Q32 39 38 33" stroke="#1C2E12" strokeWidth="2" strokeLinecap="round" fill="none" />
              
              {/* Rosy Cheeks */}
              <circle cx="24" cy="32" r="2" fill="#FF8A80" opacity="0.8" />
              <circle cx="40" cy="32" r="2" fill="#FF8A80" opacity="0.8" />
            </svg>
          </button>
        </div>
      )}

      {/* Docked / Full-screen Chat Panel */}
      {isOpen && (
        <div className="fixed inset-0 sm:inset-auto sm:bottom-24 sm:right-6 w-full h-full sm:w-[420px] sm:max-h-[620px] sm:h-[85vh] sm:rounded-3xl border-0 sm:border-2 border-parrot shadow-2xl bg-white flex flex-col z-50 overflow-hidden">
          
          {/* Header */}
          <div className="bg-action text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-parrot/40 flex-shrink-0 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/15 border-2 border-parrot flex items-center justify-center p-1">
                {/* Mini Mascot */}
                <svg viewBox="0 0 64 64" className="w-8 h-8" fill="none">
                  <path d="M32 54 C32 42, 32 34, 32 28" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
                  <path d="M32 38 C22 34, 14 24, 16 12 C26 12, 30 24, 32 32" fill="#91C83E" stroke="#FFFFFF" strokeWidth="2" />
                  <path d="M32 34 C42 30, 50 20, 48 8 C38 8, 34 20, 32 28" fill="#A4DE02" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="32" cy="30" r="12" fill="#FFE082" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="28" cy="28" r="1.8" fill="#1C2E12" />
                  <circle cx="36" cy="28" r="1.8" fill="#1C2E12" />
                  <path d="M27 32 Q32 37 37 32" stroke="#1C2E12" strokeWidth="1.8" strokeLinecap="round" fill="none" />
                </svg>
              </div>
              <div>
                <h3 className="font-black text-base text-white leading-tight flex items-center gap-1.5">
                  <span>{getLoc('రైతు మిత్రుడు AI', 'PantaSaakshi AI', 'किसान मित्र AI')}</span>
                </h3>
                <p className="text-[11px] text-action-light font-medium">
                  {getLoc('అధికారిక MSP & లెక్కల సహాయం', 'Grounded MSP & Calculation Guard', 'आधिकारिक MSP और गणना सहायता')}
                </p>
              </div>
            </div>

            {/* Top Action Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleNewChat}
                className="p-1.5 rounded-lg text-white hover:bg-white/10 transition-colors"
                title={getLoc('కొత్త సంభాషణ', 'New Chat', 'नई बातचीत')}
                aria-label={getLoc('కొత్త సంభాషణ', 'New Chat', 'नई बातचीत')}
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-white hover:bg-white/10 transition-colors hidden sm:block"
                title={getLoc('మినిమైజ్', 'Minimize', 'छोटा करें')}
                aria-label={getLoc('మినిమైజ్', 'Minimize', 'छोटा करें')}
              >
                <Minus className="w-5 h-5" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-white hover:bg-white/10 transition-colors"
                title={getLoc('మూసివేయి', 'Close', 'बंद करें')}
                aria-label={getLoc('మూసివేయి', 'Close', 'बंद करें')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-cream-surface">
            
            {/* Welcome message if empty */}
            {messages.length === 0 && (
              <div className="p-4 rounded-2xl bg-white border-2 border-parrot/40 space-y-3 shadow-sm">
                <div className="flex items-center gap-2.5 text-action font-black text-sm">
                  <Sparkles className="w-5 h-5 text-parrot" />
                  <span>
                    {getLoc('నమస్కారం రైతు సోదరా!', 'Welcome Farmer Friend!', 'नमस्ते किसान भाई!')}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-contrast font-medium leading-relaxed">
                  {getLoc(
                    'మీ పంట మద్దతు ధర (MSP), మండి తరుగు లెక్కలు, లేదా హమాలీ చార్జీల గురించి తెలుగులో అడగండి. మాట్లాడటానికి మైక్రోఫోన్ నొక్కండి.',
                    'Ask about Official MSP rates, tare deductions, or mandi charges in any language. Tap the mic to speak.',
                    'अपनी फसल के समर्थन मूल्य (MSP), मंडी कटौती या हमाली शुल्क के बारे में पूछें। बोलने के लिए माइक दबाएं।'
                  )}
                </p>

                {/* Suggested Questions */}
                <div className="pt-2 space-y-2">
                  <span className="text-[11px] font-black text-contrast-muted block">
                    {getLoc('తరచుగా అడిగే ప్రశ్నలు:', 'Suggested Questions:', 'सुझाए गए प्रश्न:')}
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {suggestedQuestions.map((q, i) => (
                      <button
                        key={i}
                        onClick={() => handleSendText(q.query)}
                        className="text-left text-xs font-bold px-3 py-2 rounded-xl bg-action-light hover:bg-parrot/20 text-contrast border border-parrot/40 transition-colors"
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Message Bubbles */}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl p-3.5 space-y-2 shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-action text-white rounded-br-xs'
                      : 'bg-white text-contrast border-2 border-parrot/50 rounded-bl-xs'
                  }`}
                >
                  {/* Assistant metadata tag */}
                  {msg.role === 'assistant' && (
                    <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-black text-action">
                        {msg.isMsp && <Scale className="w-3.5 h-3.5 text-parrot" />}
                        <span>{msg.languageName || 'తెలుగు (Telugu)'}</span>
                      </div>
                      
                      {/* Natural voice toggle / replay button */}
                      <button
                        onClick={() => handleToggleAudio(msg)}
                        disabled={msg.audioLoading}
                        className="p-1 rounded-md hover:bg-action-light text-action transition-colors flex items-center gap-1 text-[11px] font-bold"
                        title={playingMessageId === msg.id ? getLoc('ఆపండి', 'Stop', 'रोकें') : getLoc('వినండి', 'Listen', 'सुनें')}
                      >
                        {msg.audioLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : playingMessageId === msg.id ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5 text-red-600" />
                            <span className="text-red-600">{getLoc('ఆపండి', 'Stop', 'रोकें')}</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-action" />
                            <span>{msg.audioBase64 ? getLoc('మరలా వినండి', 'Replay', 'फिर से सुनें') : getLoc('వినండి', 'Listen', 'सुनें')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Main Message Text (Rendered with Safe Markdown for bold & lists) */}
                  <div className="text-xs sm:text-sm font-medium leading-relaxed">
                    {msg.isTranscribing ? (
                      <div className="flex items-center gap-2 text-white/90">
                        <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                        <span>{msg.text}</span>
                      </div>
                    ) : (
                      renderSafeMarkdown(msg.text)
                    )}
                  </div>

                  {/* Transcription Retry Button */}
                  {msg.transcriptionError && (
                    <div className="pt-1">
                      <button
                        onClick={handleStartRecording}
                        className="text-xs font-bold px-3 py-1.5 rounded-xl bg-action-light hover:bg-parrot/20 text-action flex items-center gap-1.5 transition-colors border border-parrot shadow-sm"
                      >
                        <Mic className="w-3.5 h-3.5 text-action" />
                        <span>{getLoc('మళ్ళీ మాట్లాడండి', 'Try Speaking Again', 'फिर से बोलें')}</span>
                      </button>
                    </div>
                  )}

                  {/* Audio Error if any */}
                  {msg.audioError && (
                    <p className="text-[10px] text-red-600 font-bold">{msg.audioError}</p>
                  )}

                  {/* Financial calculation breakdown if grounded */}
                  {msg.calculationSummary && (
                    <div className="bg-action-light/60 p-2.5 rounded-xl border border-parrot text-[11px] space-y-1 font-mono text-contrast">
                      <div className="font-bold flex items-center gap-1 text-action">
                        <Scale className="w-3 h-3" />
                        <span>{getLoc('నికర లెక్కింపు:', 'Net Calculation:', 'शुद्ध गणना:')}</span>
                      </div>
                      {Object.entries(msg.calculationSummary).map(([k, v]) => (
                        <div key={k} className="flex justify-between">
                          <span>{k}:</span>
                          <span className="font-black">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Clarification Alert */}
                  {msg.clarificationNeeded && (
                    <div className="bg-amber-50 border border-amber-300 text-amber-800 p-2 rounded-xl text-[11px] font-bold flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                      <span>{getLoc('స్పష్టత అవసరం', 'Clarification Required', 'स्पष्टीकरण आवश्यक')}</span>
                    </div>
                  )}
                </div>

                {/* Timestamp */}
                <span className="text-[9px] text-contrast-subtle px-1 mt-0.5">
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-center gap-2 text-action p-2 text-xs font-bold">
                <Loader2 className="w-4 h-4 animate-spin text-parrot" />
                <span>{getLoc('రైతు మిత్రుడు ఆలోచిస్తున్నాడు...', 'Farmer Assistant is thinking...', 'किसान मित्र सोच रहा है...')}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Voice Recording Active Bar */}
          {isRecording && (
            <div className="p-3.5 bg-red-50 border-t-2 border-red-300 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-red-600 animate-ping" />
                <span className="text-xs font-black text-red-800 font-mono">
                  {formatTime(recordingSeconds)}
                </span>
                
                {/* Audio levels frequency bars */}
                <div className="flex items-center gap-1 h-6">
                  {audioLevels.map((h, i) => (
                    <div
                      key={i}
                      className="w-1 bg-red-600 rounded-full transition-all duration-75"
                      style={{ height: `${Math.max(4, h / 2)}px` }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCancelRecording}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white text-contrast text-xs font-bold hover:bg-gray-100"
                >
                  {getLoc('రద్దు', 'Cancel', 'रद्द करें')}
                </button>
                <button
                  onClick={handleStopAndSubmitRecording}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-black hover:bg-red-700 flex items-center gap-1"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>{getLoc('పంపండి', 'Send', 'भेजें')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Input Form Bar */}
          {!isRecording && (
            <div className="p-3 bg-white border-t-2 border-parrot/30 flex items-center gap-2 flex-shrink-0">
              <button
                onClick={handleStartRecording}
                className="w-11 h-11 rounded-2xl bg-action-light text-action hover:bg-action hover:text-white border-2 border-parrot flex items-center justify-center transition-all flex-shrink-0"
                title={getLoc('మాట్లాడండి', 'Speak', 'बोलें')}
                aria-label={getLoc('వాయిస్ ప్రశ్న రికార్డ్ చేయండి', 'Record voice question', 'वॉयस प्रश्न रिकॉर्ड करें')}
              >
                <Mic className="w-5 h-5" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSendText();
                  }
                }}
                placeholder={getLoc('మీ ప్రశ్నను ఇక్కడ అడగండి...', 'Ask your question here...', 'अपना प्रश्न यहाँ पूछें...')}
                className="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-parrot/60 focus:border-action outline-none text-xs sm:text-sm font-bold text-contrast placeholder:text-contrast-subtle"
              />

              <button
                onClick={() => handleSendText()}
                disabled={!inputText.trim() || isLoading}
                className="w-11 h-11 rounded-2xl bg-action hover:bg-action-hover disabled:opacity-40 text-white flex items-center justify-center transition-all flex-shrink-0"
                aria-label={getLoc('సందేశం పంపండి', 'Send message', 'संदेश भेजें')}
              >
                <Send className="w-4 h-4 ml-0.5" />
              </button>
            </div>
          )}

        </div>
      )}
    </>
  );
};
