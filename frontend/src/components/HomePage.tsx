import React, { useState, useRef } from 'react';
import {
  Mic,
  MicOff,
  UploadCloud,
  FileAudio,
  Camera,
  ClipboardList,
  Scale,
  ArrowRight,
  CheckCircle2,
  Volume2,
  Sparkles
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { NavDestination } from './Header';

import farmerVoiceImg from '../assets/farmer-voice.webp';
import receiptScanImg from '../assets/receipt-scan.webp';
import manualEntryImg from '../assets/manual-entry.webp';
import mspPaddyImg from '../assets/msp-paddy.webp';

interface HomePageProps {
  t: TranslationDictionary;
  onNavigate: (destination: NavDestination) => void;
  onStartVoice?: (file?: File, mode?: 'record' | 'upload') => void;
  uiLanguage?: string;
}

export const HomePage: React.FC<HomePageProps> = ({ t, onNavigate, onStartVoice, uiLanguage = 'te' }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [selectedAudioFile, setSelectedAudioFile] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getLoc = (teStr: string, enStr: string, hiStr?: string) => {
    if (uiLanguage === 'hi') return hiStr || enStr;
    if (uiLanguage === 'en') return enStr;
    return teStr;
  };

  const toggleRecording = () => {
    if (onStartVoice) {
      onStartVoice(undefined, 'record');
    } else {
      setIsRecording(!isRecording);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedAudioFile(file.name);
      if (onStartVoice) {
        onStartVoice(file, 'upload');
      }
    }
  };

  const triggerFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10 pb-8">

      {/* ========================================================================= */}
      {/* 1. HERO SECTION: Farmer Photograph + Mic Action & Choose Recording Card   */}
      {/* ========================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">

        {/* Left (8 Cols on Desktop): Large Farmer Photograph with Microphone Action */}
        <div className="lg:col-span-8 bg-white border-2 border-parrot rounded-3xl overflow-hidden shadow-farmer hover:shadow-farmer-hover transition-all flex flex-col md:flex-row">

          {/* Farmer Photograph */}
          <div className="md:w-1/2 relative min-h-[280px] sm:min-h-[340px] md:min-h-full overflow-hidden bg-cream-surface">
            <img
              src={farmerVoiceImg}
              alt={getLoc('రైతు వాయిస్ రికార్డింగ్', 'Farmer Voice Recording', 'किसान वॉयस रिकॉर्डिंग')}
              className="w-full h-full object-cover object-center transform hover:scale-105 transition-transform duration-500"
              loading="eager"
            />
            {/* Sunlight contrast gradient & visible caption */}
            <div className="absolute inset-0 bg-gradient-to-t from-contrast/80 via-contrast/20 to-transparent flex items-end p-4 sm:p-6">
              <span className="text-white text-base sm:text-lg font-black tracking-wide outdoor-contrast">
                {getLoc('నోటి మాటతో పంట లెక్కల తనిఖీ', 'Voice-First Mandi Calculation', 'बोलकर फसल का हिसाब जांचें')}
              </span>
            </div>
            <div className="absolute top-4 left-4 hidden md:block">
              <span className="px-3 py-1 rounded-full text-xs font-black bg-action text-white border border-parrot shadow-sm flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-parrot" />
                {t.badgeVoice}
              </span>
            </div>
          </div>

          {/* Microphone Action & Supportive Information */}
          <div className="md:w-1/2 p-6 sm:p-8 flex flex-col justify-between bg-white space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-action-light text-action border border-parrot">
                <Volume2 className="w-4 h-4 text-action" />
                <span>{t.speakPrompt}</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-contrast leading-tight">
                {t.heroVoiceTitle}
              </h2>

              <p className="text-sm sm:text-base text-contrast-muted font-medium leading-relaxed">
                {t.heroVoiceSubtitle}
              </p>
            </div>

            {/* Prominent Microphone Action Button */}
            <div className="space-y-3 pt-2">
              <button
                onClick={toggleRecording}
                className={`touch-target w-full py-4 px-6 rounded-2xl font-black text-lg sm:text-xl flex items-center justify-center gap-3 shadow-md transition-all active:scale-95 border-2 ${
                  isRecording
                    ? 'bg-red-600 text-white border-red-400 animate-pulse'
                    : 'bg-action hover:bg-action-hover text-white border-parrot animate-mic-pulse'
                }`}
                aria-pressed={isRecording}
                aria-label={isRecording ? t.heroVoiceRecordingState : t.heroVoiceButton}
              >
                {isRecording ? (
                  <>
                    <MicOff className="w-7 h-7 text-white animate-bounce" />
                    <span>{t.heroVoiceRecordingState}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-7 h-7 text-parrot" />
                    <span>{t.heroVoiceButton}</span>
                  </>
                )}
              </button>

              <p className="text-xs text-center text-contrast-subtle font-semibold">
                {isRecording
                  ? t.heroVoiceRecordingState
                  : t.startRecordingPrompt}
              </p>
            </div>

          </div>

        </div>

        {/* Right (4 Cols on Desktop): Recognizable Choose Recording Card */}
        <div className="lg:col-span-4 bg-action-light border-2 border-parrot rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-farmer hover:shadow-farmer-hover transition-all">
          <div className="space-y-4">
            <div className="w-14 h-14 bg-white border-2 border-parrot rounded-2xl flex items-center justify-center text-action shadow-sm">
              <UploadCloud className="w-8 h-8 text-action" />
            </div>

            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-contrast">
                {t.heroChooseRecordingTitle}
              </h3>
              <p className="text-sm text-contrast-muted font-medium leading-relaxed">
                {t.heroChooseRecordingSubtitle}
              </p>
            </div>

            {/* Hidden File Input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="audio/*,.wav,.mp3,.m4a,.ogg"
              className="hidden"
              aria-label="Upload Audio Recording"
            />

            {/* Selected File Feedback */}
            {selectedAudioFile && (
              <div className="bg-white border-2 border-parrot rounded-xl p-3 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-contrast">
                <CheckCircle2 className="w-5 h-5 text-action flex-shrink-0" />
                <span className="truncate">{selectedAudioFile}</span>
              </div>
            )}
          </div>

          <div className="space-y-4 pt-6">
            <button
              onClick={triggerFileInput}
              className="touch-target w-full py-3.5 px-5 rounded-2xl bg-white hover:bg-cream text-action border-2 border-parrot font-black text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-sm transition-all active:scale-95"
            >
              <FileAudio className="w-5 h-5 text-action" />
              <span>{t.heroChooseRecordingButton}</span>
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] font-bold text-contrast-subtle uppercase tracking-wider">
              <span className="px-2 py-0.5 rounded-md bg-white/70 border border-parrot/40">WAV</span>
              <span className="px-2 py-0.5 rounded-md bg-white/70 border border-parrot/40">MP3</span>
              <span className="px-2 py-0.5 rounded-md bg-white/70 border border-parrot/40">M4A</span>
              <span className="px-2 py-0.5 rounded-md bg-white/70 border border-parrot/40">OGG</span>
            </div>
          </div>

        </div>

      </section>

      {/* ========================================================================= */}
      {/* 2. THREE LARGE PHOTOGRAPHIC CARDS: Receipt Photo, Enter Details, MSP Rate */}
      {/* ========================================================================= */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-black text-contrast flex items-center gap-2">
            <span>{t.homeOtherOptions}</span>
            <span className="text-xs sm:text-sm font-bold text-contrast-muted hidden sm:inline">
              ({t.homeOtherOptionsSubtitle})
            </span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">

          {/* Card 1: Receipt Photo */}
          <div className="bg-white border-2 border-parrot rounded-3xl overflow-hidden shadow-farmer hover:shadow-farmer-hover transition-all flex flex-col justify-between group">
            <div>
              {/* Image */}
              <div className="aspect-[16/10] w-full overflow-hidden bg-cream-surface relative">
                <img
                  src={receiptScanImg}
                  alt={getLoc('రశీదు ఫోటో స్కాన్', 'Scan Mandi Receipt', 'रसीद फोटो स्कैन')}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-black bg-action text-white border border-parrot shadow-sm flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5" />
                  {t.badgeReceipt}
                </span>
              </div>

              {/* Content */}
              <div className="p-5 sm:p-6 space-y-2.5">
                <h3 className="text-xl sm:text-2xl font-black text-contrast group-hover:text-action transition-colors">
                  {t.cardReceiptTitle}
                </h3>
                <p className="text-sm text-contrast-muted font-medium leading-relaxed">
                  {t.cardReceiptSubtitle}
                </p>
              </div>
            </div>

            {/* Action CTA */}
            <div className="p-5 sm:p-6 pt-0">
              <button
                onClick={() => onNavigate('receipt')}
                className="touch-target w-full py-3.5 px-4 rounded-2xl bg-action hover:bg-action-hover text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 border border-parrot"
              >
                <span>{t.cardReceiptAction}</span>
                <ArrowRight className="w-5 h-5 text-parrot" />
              </button>
            </div>
          </div>

          {/* Card 2: Enter Details */}
          <div className="bg-white border-2 border-parrot rounded-3xl overflow-hidden shadow-farmer hover:shadow-farmer-hover transition-all flex flex-col justify-between group">
            <div>
              {/* Image */}
              <div className="aspect-[16/10] w-full overflow-hidden bg-cream-surface relative">
                <img
                  src={manualEntryImg}
                  alt={getLoc('వివరాలు నమోదు', 'Manual Transaction Entry', 'विवरण दर्ज करें')}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-black bg-action text-white border border-parrot shadow-sm flex items-center gap-1">
                  <ClipboardList className="w-3.5 h-3.5" />
                  {t.badgeManual}
                </span>
              </div>

              {/* Content */}
              <div className="p-5 sm:p-6 space-y-2.5">
                <h3 className="text-xl sm:text-2xl font-black text-contrast group-hover:text-action transition-colors">
                  {t.cardManualTitle}
                </h3>
                <p className="text-sm text-contrast-muted font-medium leading-relaxed">
                  {t.cardManualSubtitle}
                </p>
              </div>
            </div>

            {/* Action CTA */}
            <div className="p-5 sm:p-6 pt-0">
              <button
                onClick={() => onNavigate('manual')}
                className="touch-target w-full py-3.5 px-4 rounded-2xl bg-action hover:bg-action-hover text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 border border-parrot"
              >
                <span>{t.cardManualAction}</span>
                <ArrowRight className="w-5 h-5 text-parrot" />
              </button>
            </div>
          </div>

          {/* Card 3: MSP Rate */}
          <div className="bg-white border-2 border-parrot rounded-3xl overflow-hidden shadow-farmer hover:shadow-farmer-hover transition-all flex flex-col justify-between group">
            <div>
              {/* Image */}
              <div className="aspect-[16/10] w-full overflow-hidden bg-cream-surface relative">
                <img
                  src={mspPaddyImg}
                  alt={getLoc('అధికారిక కనీస మద్దతు ధర', 'Official Minimum Support Price', 'आधिकारिक न्यूनतम समर्थन मूल्य')}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-black bg-action text-white border border-parrot shadow-sm flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5" />
                  {t.badgeMsp}
                </span>
              </div>

              {/* Content */}
              <div className="p-5 sm:p-6 space-y-2.5">
                <h3 className="text-xl sm:text-2xl font-black text-contrast group-hover:text-action transition-colors">
                  {t.cardMspTitle}
                </h3>
                <p className="text-sm text-contrast-muted font-medium leading-relaxed">
                  {t.cardMspSubtitle}
                </p>
              </div>
            </div>

            {/* Action CTA */}
            <div className="p-5 sm:p-6 pt-0">
              <button
                onClick={() => onNavigate('msp')}
                className="touch-target w-full py-3.5 px-4 rounded-2xl bg-action hover:bg-action-hover text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 border border-parrot"
              >
                <span>{t.cardMspAction}</span>
                <ArrowRight className="w-5 h-5 text-parrot" />
              </button>
            </div>
          </div>

        </div>

      </section>

    </div>
  );
};
