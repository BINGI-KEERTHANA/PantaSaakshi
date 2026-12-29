import React, { useState, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Scale,
  ShieldCheck,
  FileText,
  Loader2,
  Edit3
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { CalculationResponse, CalculationRequest } from '../types/api';
import { api } from '../services/api';
import { BackToHomeButton } from './BackToHomeButton';

interface PaymentResultProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  result: CalculationResponse;
  verifiedFields: CalculationRequest;
  onBackToHome: () => void;
  onEditTransaction?: () => void;
  onNewTransaction: () => void;
  onCompareMsp?: (cropName: string, netWeightQuintals: string | number, agreedRate: string | number) => void;
}

export const PaymentResult: React.FC<PaymentResultProps> = ({
  t: _t,
  uiLanguage = 'te',
  result,
  verifiedFields,
  onBackToHome,
  onEditTransaction,
  onNewTransaction,
  onCompareMsp,
}) => {
  const [showBreakdown, setShowBreakdown] = useState<boolean>(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Record<string, string>>({});

  const cacheKey = `${result.crop_name}_${result.expected_payment_inr}_${result.payment_difference_inr}_${uiLanguage}`;
  const isAudioCached = !!audioCacheRef.current[cacheKey];

  // Stop playback and reset errors on language change
  useEffect(() => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.currentTime = 0;
    }
    setIsPlayingAudio(false);
    setAudioError(null);
  }, [uiLanguage]);

  useEffect(() => {
    return () => {
      Object.values(audioCacheRef.current).forEach((url) => {
        URL.revokeObjectURL(url);
      });
      audioCacheRef.current = {};
    };
  }, []);

  const verdictText = uiLanguage === 'te'
    ? result.verdict_telugu
    : uiLanguage === 'hi'
      ? (result.verdict_hindi || result.verdict_english)
      : result.verdict_english;

  const secondaryVerdictText = uiLanguage === 'te'
    ? result.verdict_english
    : result.verdict_telugu;

  // Audio Playback / Natural Voice generation
  const handlePlayAudio = async () => {
    setAudioError(null);

    // If currently playing, stop
    if (isPlayingAudio) {
      handleStopAudio();
      return;
    }

    // If we already have synthesized audio ready for this language, replay it
    if (audioCacheRef.current[cacheKey] && audioElementRef.current) {
      try {
        audioElementRef.current.src = audioCacheRef.current[cacheKey];
        audioElementRef.current.currentTime = 0;
        await audioElementRef.current.play();
        setIsPlayingAudio(true);
        return;
      } catch (err) {
        console.warn('Replay of cached audio failed, regenerating:', err);
      }
    }

    // Call backend text-to-speech audio request for current UI language
    setIsLoadingAudio(true);
    try {
      const assistantResp = await api.requestSpeechForText(verdictText, uiLanguage);
      setIsLoadingAudio(false);

      if (assistantResp.audio_base64 && assistantResp.audio_mime_type) {
        const byteCharacters = atob(assistantResp.audio_base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: assistantResp.audio_mime_type });
        const url = URL.createObjectURL(blob);
        audioCacheRef.current[cacheKey] = url;

        if (audioElementRef.current) {
          audioElementRef.current.src = url;
          audioElementRef.current.currentTime = 0;
          await audioElementRef.current.play();
          setIsPlayingAudio(true);
        }
      } else {
        setAudioError(getLoc('ఆడియో అందుబాటులో లేదు.', 'Audio unavailable.', 'ऑडियो उपलब्ध नहीं है।'));
      }
    } catch (err: any) {
      setIsLoadingAudio(false);
      console.warn('Backend audio error:', err);
      setAudioError(
        getLoc(
          'ఆడియో అందుబాటులో లేదు. దయచేసి మళ్ళీ ప్రయత్నించండి.',
          'Audio unavailable. Please retry.',
          'ऑडियो उपलब्ध नहीं है। कृपया पुनः प्रयास करें।'
        )
      );
    }
  };

  const handleStopAudio = () => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.currentTime = 0;
    }
    setIsPlayingAudio(false);
  };

  // Difference card formatting
  const diffNumber = result.payment_difference_inr !== null && result.payment_difference_inr !== undefined
    ? Math.abs(Number(result.payment_difference_inr))
    : null;

  const getLoc = (teStr: string, enStr: string, hiStr?: string) => {
    if (uiLanguage === 'te') return teStr;
    if (uiLanguage === 'hi') return hiStr || enStr;
    return enStr;
  };

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-8 max-w-4xl mx-auto">
      {/* Title & Status */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {getLoc('తుది చెల్లింపు లెక్కింపు ఫలితం', 'Final Payment Verification Result', 'अंतिम भुगतान सत्यापन परिणाम')}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {result.crop_name} • {getLoc('పైథాన్ డెసిమల్ ద్వారా సరిచూసిన లెక్క', 'Verified with Python Decimal Math', 'पायथन दशमलव द्वारा सत्यापित गणना')}
            </p>
          </div>
        </div>

        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2.5 flex-wrap">
          <span className="px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-black bg-action-light text-action border-2 border-parrot">
            {getLoc('రైతు నిర్ధారించారు', 'Farmer Verified', 'किसान द्वारा सत्यापित')}
          </span>

          <BackToHomeButton
            onBackToHome={onBackToHome}
            uiLanguage={uiLanguage}
            hasUnsavedChanges={false}
            onBeforeNavigate={handleStopAudio}
          />
        </div>
      </div>

      {/* Main 3 Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        {/* 1. Expected Payment */}
        <div className="p-5 rounded-2xl bg-action-light border-2 border-parrot shadow-sm flex flex-col justify-between">
          <span className="text-xs sm:text-sm font-bold text-contrast-muted">
            {getLoc('రావలసిన మొత్తం', 'Expected Payment', 'अपेक्षित भुगतान')}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-action mt-2">
            ₹{Number(result.expected_payment_inr).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-xs font-semibold text-contrast-subtle mt-1">
            {getLoc('నికర బరువు', 'Net Weight', 'शुद्ध वजन')}: {Number(result.net_weight_quintals).toFixed(2)} {getLoc('క్వింటాళ్లు', 'Quintals', 'क्विंटल')}
          </span>
        </div>

        {/* 2. Received Payment */}
        <div className="p-5 rounded-2xl bg-cream-surface border-2 border-parrot/60 shadow-sm flex flex-col justify-between">
          <span className="text-xs sm:text-sm font-bold text-contrast-muted">
            {getLoc('అందిన మొత్తం', 'Received Payment', 'प्राप्त भुगतान')}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-contrast mt-2">
            {result.received_payment_inr !== null && result.received_payment_inr !== undefined
              ? `₹${Number(result.received_payment_inr).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : '—'}
          </div>
          <span className="text-xs font-semibold text-contrast-subtle mt-1">
            {result.received_payment_inr !== null
              ? getLoc('వ్యాపారి చెల్లించినది', 'Paid by Trader', 'व्यापारी द्वारा भुगतान')
              : getLoc('నమోదు చేయలేదు', 'Not Recorded', 'दर्ज नहीं किया')}
          </span>
        </div>

        {/* 3. Difference / Shortfall Card */}
        <div className={`p-5 rounded-2xl border-2 shadow-sm flex flex-col justify-between ${
          result.is_shortfall
            ? 'bg-red-50 border-red-300 text-red-900'
            : result.is_surplus
            ? 'bg-green-50 border-green-300 text-green-900'
            : 'bg-emerald-50 border-emerald-300 text-emerald-900'
        }`}>
          <span className="text-xs sm:text-sm font-bold">
            {result.is_shortfall
              ? getLoc('రైతుకు రావాల్సిన బకాయి', 'Payment Shortfall', 'किसान की बकाया राशि')
              : result.is_surplus
              ? getLoc('అదనంగా అందినది', 'Payment Surplus', 'अतिरिक्त प्राप्त')
              : getLoc('ఖచ్చితమైన సరిపోలిక', 'Exact Match', 'सटीक मिलान')}
          </span>
          <div className={`text-2xl sm:text-3xl font-black mt-2 ${
            result.is_shortfall ? 'text-red-700' : 'text-action'
          }`}>
            {diffNumber !== null ? `₹${diffNumber.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₹0.00'}
          </div>
          <span className="text-xs font-semibold mt-1">
            {result.is_shortfall
              ? getLoc('తక్కువ చెల్లించబడింది', 'Due to farmer', 'किसान को देय')
              : getLoc('పైసా పైసా సరిపోయింది', 'Fully settled', 'पूर्णतः चुकता')}
          </span>
        </div>

      </div>

      {/* Localized Plain Language Verdict Banner */}
      <div className={`p-5 rounded-2xl border-2 flex items-start gap-3.5 ${
        result.is_shortfall
          ? 'bg-red-50 border-red-300 text-red-900'
          : 'bg-action-light border-parrot text-contrast'
      }`}>
        {result.is_shortfall ? (
          <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-6 h-6 text-action flex-shrink-0 mt-0.5" />
        )}
        <div className="space-y-1">
          <h4 className="text-base sm:text-lg font-black leading-snug">
            {verdictText}
          </h4>
          <p className="text-xs sm:text-sm font-medium opacity-90">
            {secondaryVerdictText}
          </p>
        </div>
      </div>

      {/* Natural Voice Audio Playback Controls */}
      <div className="p-4 sm:p-5 rounded-2xl bg-cream-surface border-2 border-parrot/60 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-action-light border border-parrot flex items-center justify-center text-action">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-sm font-black text-contrast block">
              {getLoc('ఫలితాన్ని వాయిస్‌లో వినండి', 'Listen to Verdict in Voice', 'परिणाम आवाज़ में सुनें')}
            </span>
            <span className="text-xs text-contrast-muted">
              {getLoc('స్పష్టమైన వాయిస్ వివరణ', 'Natural Voice Audio Explanation', 'स्पष्ट आवाज़ में विवरण')}
            </span>
          </div>
        </div>

        <audio ref={audioElementRef} onEnded={() => setIsPlayingAudio(false)} className="hidden" />

        <div className="flex items-center gap-2">
          {isPlayingAudio ? (
            <button
              onClick={handleStopAudio}
              className="touch-target px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm border border-parrot"
            >
              <VolumeX className="w-4 h-4 text-parrot" />
              <span>{getLoc('ఆపండి', 'Stop', 'रोकें')}</span>
            </button>
          ) : isAudioCached ? (
            <button
              onClick={handlePlayAudio}
              disabled={isLoadingAudio}
              className="touch-target px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm border border-parrot disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4 text-parrot" />
              <span>{getLoc('మరలా వినండి', 'Replay', 'पुनः सुनें')}</span>
            </button>
          ) : (
            <button
              onClick={handlePlayAudio}
              disabled={isLoadingAudio}
              className="touch-target px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm border border-parrot disabled:opacity-50"
            >
              {isLoadingAudio ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-parrot" />
                  <span>{getLoc('సిద్ధం చేస్తోంది...', 'Loading audio...', 'ऑडियो लोड हो रहा है...')}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-parrot" />
                  <span>{getLoc('వినండి', 'Listen', 'सुनें')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {audioError && (
        <div className="flex items-center justify-center gap-2 p-2.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-800 text-xs font-bold">
          <span>{audioError}</span>
          <button
            onClick={handlePlayAudio}
            className="underline text-action font-black hover:text-action-hover ml-2 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{getLoc('మళ్ళీ ప్రయత్నించండి', 'Retry', 'पुनः प्रयास करें')}</span>
          </button>
        </div>
      )}

      {/* Collapsible Transparent Mathematical Breakdown */}
      <div className="border-2 border-parrot/60 rounded-2xl overflow-hidden">
        <button
          onClick={() => setShowBreakdown(!showBreakdown)}
          className="w-full p-4 bg-cream-surface hover:bg-action-light flex items-center justify-between text-left transition-colors"
        >
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-action" />
            <span className="font-black text-sm sm:text-base text-contrast">
              {getLoc('వివరణాత్మక లెక్కల వివరాలు', 'Transparent Calculation Breakdown', 'विस्तृत गणना विवरण')}
            </span>
          </div>
          {showBreakdown ? (
            <ChevronUp className="w-5 h-5 text-action" />
          ) : (
            <ChevronDown className="w-5 h-5 text-action" />
          )}
        </button>

        {showBreakdown && result.steps && (
          <div className="p-5 bg-white space-y-3 border-t border-parrot/30 text-xs sm:text-sm font-medium text-contrast">
            <div className="p-2.5 rounded-xl bg-cream-surface flex justify-between items-center">
              <div>
                <span className="font-bold block">{getLoc('1. మొత్తం బరువు:', '1. Gross Weight:', '1. कुल वजन:')}</span>
                <span className="text-[11px] text-contrast-muted">
                  {getLoc('నమోదు చేసినది:', 'Original input:', 'दर्ज किया गया:')} {verifiedFields.gross_weight} {verifiedFields.gross_weight_unit}
                </span>
              </div>
              <span className="font-mono font-black">{result.steps.step_1_gross_weight}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-cream-surface flex justify-between items-center">
              <div>
                <span className="font-bold block">{getLoc('2. తూకం కోత / తరుగు:', '2. Tare Deduction:', '2. वजन कटौती:')}</span>
                <span className="text-[11px] text-contrast-muted">
                  {getLoc('నమోదు చేసినది:', 'Original input:', 'दर्ज किया गया:')} {verifiedFields.weight_deduction} {verifiedFields.weight_deduction_unit}
                </span>
              </div>
              <span className="font-mono font-black text-red-700">− {result.steps.step_2_weight_deduction}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-action-light flex justify-between items-center border border-parrot">
              <span className="font-black text-action">{getLoc('3. నికర బరువు:', '3. Net Weight:', '3. शुद्ध वजन:')}</span>
              <span className="font-mono font-black text-action">{result.steps.step_3_net_weight}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-cream-surface flex justify-between items-center">
              <div>
                <span className="font-bold block">{getLoc('4. క్వింటాలు ధర:', '4. Agreed Rate per Quintal:', '4. तय दर प्रति क्विंटल:')}</span>
                <span className="text-[11px] text-contrast-muted">
                  {getLoc('నమోదు చేసినది:', 'Original input:', 'दर्ज किया गया:')} ₹{verifiedFields.agreed_rate} / {verifiedFields.rate_unit}
                </span>
              </div>
              <span className="font-mono font-black">{result.steps.step_4_agreed_rate}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-cream-surface flex justify-between items-center">
              <span className="font-bold">{getLoc('5. స్థూల రావలసిన మొత్తం:', '5. Gross Payable:', '5. कुल देय राशि:')}</span>
              <span className="font-mono font-black">{result.steps.step_5_gross_payable}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-cream-surface flex justify-between items-center">
              <span className="font-bold">{getLoc('6. హమాలీ చార్జీలు:', '6. Additional Charges (Hamali):', '6. हम्माली शुल्क:')}</span>
              <span className="font-mono font-black text-red-700">− {result.steps.step_6_additional_charges}</span>
            </div>
            <div className="p-3 rounded-xl bg-action-light flex justify-between items-center border-2 border-parrot">
              <span className="font-black text-base text-action">{getLoc('7. నికర రావలసిన మొత్తం:', '7. Net Expected Payment:', '7. शुद्ध देय राशि:')}</span>
              <span className="font-mono font-black text-base text-action">{result.steps.step_7_net_expected_payment}</span>
            </div>
            {result.steps.step_8_payment_reconciliation && (
              <div className="p-2.5 rounded-xl bg-cream-surface flex justify-between items-center text-contrast-muted">
                <span className="font-bold">{getLoc('8. లెక్కల సరిపోలిక:', '8. Payment Reconciliation:', '8. भुगतान मिलान:')}</span>
                <span className="font-mono font-bold">{result.steps.step_8_payment_reconciliation}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Statutory Disclaimer */}
      <p className="text-xs text-contrast-subtle text-center italic bg-cream-surface p-3 rounded-xl border border-parrot/20">
        {getLoc(
          'గమనిక: పంటసాక్షి సమాచార మరియు సరిచూసే వేదిక మాత్రమే. ఇది చట్టపరమైన తీర్పు కాదు.',
          'Note: PantaSaakshi is an informational verification tool, not a legal adjudication.',
          'नोट: पंटासाक्षी केवल एक सूचनात्मक और सत्यापन उपकरण है, कोई कानूनी निर्णय नहीं।'
        )}
      </p>

      {/* Action Navigation Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t-2 border-parrot/20">
        {onEditTransaction && (
          <button
            onClick={onEditTransaction}
            className="touch-target w-full sm:w-auto px-4 py-3 rounded-2xl border-2 border-parrot bg-cream-surface hover:bg-action-light text-contrast font-black text-sm flex items-center justify-center gap-2"
          >
            <Edit3 className="w-5 h-5 text-action" />
            <span>{getLoc('సవరించండి', 'Edit Transaction', 'संपादित करें')}</span>
          </button>
        )}

        {onCompareMsp && (
          <button
            onClick={() => onCompareMsp(result.crop_name, result.net_weight_quintals, result.agreed_rate_per_quintal)}
            className="touch-target w-full sm:w-auto px-4 py-3 rounded-2xl border-2 border-parrot bg-action-light hover:bg-parrot/30 text-contrast font-black text-sm flex items-center justify-center gap-2"
          >
            <Scale className="w-5 h-5 text-action" />
            <span>{getLoc('MSP పోలిక', 'Compare MSP', 'MSP तुलना')}</span>
          </button>
        )}

        <button
          onClick={onNewTransaction}
          className="touch-target w-full sm:w-auto px-5 py-3 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 border-2 border-parrot shadow-md transition-all active:scale-95"
        >
          <PlusCircle className="w-5 h-5 text-parrot" />
          <span>{getLoc('కొత్త లావాదేవీ', 'New Transaction', 'नया लेन-देन')}</span>
        </button>
      </div>
    </div>
  );
};
