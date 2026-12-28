import React from 'react';
import { 
  ShieldCheck, 
  Cpu, 
  Calculator, 
  Lock, 
  Mic, 
  Camera, 
  FileAudio, 
  FileEdit,
  ArrowRight,
  TrendingDown
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';

interface PhaseZeroOverviewProps {
  t: TranslationDictionary;
}

export const PhaseZeroOverview: React.FC<PhaseZeroOverviewProps> = ({ t }) => {
  return (
    <div className="space-y-6">
      {/* Banner / Stage Announcement */}
      <div className="bg-gradient-to-r from-agri-800 to-agri-900 rounded-2xl p-5 sm:p-7 text-white shadow-lg border border-agri-700">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-agri-700/80 text-harvest-300 border border-agri-500/40 mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          {t.phaseZeroBadge}
        </div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
          {t.phaseZeroTitle}
        </h2>
        <p className="mt-2 text-agri-100 text-sm sm:text-base max-w-3xl leading-relaxed">
          {t.phaseZeroSubtitle}
        </p>
      </div>

      {/* Core Architectural Guardrails Grid */}
      <div>
        <h3 className="text-base sm:text-lg font-bold text-stone-900 mb-3 flex items-center gap-2">
          <Lock className="w-5 h-5 text-agri-700" />
          {t.principlesTitle}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Principle 1: No Silent Zero Replacement */}
          <div className="bg-white rounded-xl p-4 sm:p-5 outdoor-card border-t-4 border-t-rose-500">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="p-2 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs">
                రక్షణ 1
              </span>
              <h4 className="font-bold text-stone-900 text-sm sm:text-base">
                {t.principle1Title}
              </h4>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {t.principle1Desc}
            </p>
          </div>

          {/* Principle 2: Farmer Confirmation Required */}
          <div className="bg-white rounded-xl p-4 sm:p-5 outdoor-card border-t-4 border-t-amber-500">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="p-2 rounded-lg bg-amber-50 text-amber-700 font-bold text-xs">
                రక్షణ 2
              </span>
              <h4 className="font-bold text-stone-900 text-sm sm:text-base">
                {t.principle2Title}
              </h4>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {t.principle2Desc}
            </p>
          </div>

          {/* Principle 3: Python Decimal Math */}
          <div className="bg-white rounded-xl p-4 sm:p-5 outdoor-card border-t-4 border-t-emerald-600">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="p-2 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-xs">
                రక్షణ 3
              </span>
              <h4 className="font-bold text-stone-900 text-sm sm:text-base">
                {t.principle3Title}
              </h4>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {t.principle3Desc}
            </p>
          </div>

          {/* Principle 4: Confidential Backend Keys */}
          <div className="bg-white rounded-xl p-4 sm:p-5 outdoor-card border-t-4 border-t-blue-600">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="p-2 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs">
                రక్షణ 4
              </span>
              <h4 className="font-bold text-stone-900 text-sm sm:text-base">
                {t.principle4Title}
              </h4>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {t.principle4Desc}
            </p>
          </div>
        </div>
      </div>

      {/* Mandatory Regression Baseline Card */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 outdoor-card border border-stone-200">
        <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-stone-200">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-agri-700" />
            <h3 className="font-bold text-stone-900 text-base sm:text-lg">
              {t.regressionTitle}
            </h3>
          </div>
          <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full border border-emerald-200">
            Decimal 100% Deterministic Verified
          </span>
        </div>

        <p className="text-xs sm:text-sm text-stone-600 mt-2.5 leading-relaxed">
          {t.regressionDesc}
        </p>

        {/* Breakdown Values */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
            <span className="text-stone-500 text-xs block">{t.grossWeight}</span>
            <span className="font-bold text-stone-900 text-sm sm:text-base">10.00 qtl (1000 kg)</span>
          </div>
          <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
            <span className="text-stone-500 text-xs block">{t.weightDeduction}</span>
            <span className="font-bold text-stone-900 text-sm sm:text-base">20 kg (0.20 qtl)</span>
          </div>
          <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
            <span className="text-stone-500 text-xs block">{t.netWeight}</span>
            <span className="font-bold text-agri-800 text-sm sm:text-base">9.80 qtl (980 kg)</span>
          </div>
          <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
            <span className="text-stone-500 text-xs block">{t.ratePerQuintal}</span>
            <span className="font-bold text-stone-900 text-sm sm:text-base">₹2,400.00</span>
          </div>
        </div>

        {/* Monetary Calculation Result */}
        <div className="mt-4 p-4 rounded-xl bg-agri-50/70 border border-agri-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-stone-600">
              గణన సూత్రం: <code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-stone-200 font-semibold">(9.80 × ₹2,400) - ₹200 = ₹23,320.00</code>
            </div>
            <div className="flex items-center gap-4 text-xs sm:text-sm pt-1">
              <div>
                <span className="text-stone-500">{t.receivedPayment}: </span>
                <span className="font-bold text-stone-800">₹22,500.00</span>
              </div>
              <div>
                <span className="text-stone-500">{t.expectedPayment}: </span>
                <span className="font-bold text-agri-900">₹23,320.00</span>
              </div>
            </div>
          </div>

          <div className="bg-rose-100 text-rose-900 px-4 py-2.5 rounded-xl border border-rose-300 flex items-center gap-2 self-start sm:self-auto">
            <TrendingDown className="w-5 h-5 text-rose-700 shrink-0" />
            <div>
              <span className="text-xs block text-rose-700 font-semibold">{t.statusShortfall}</span>
              <span className="text-base sm:text-lg font-bold font-mono">₹820.00</span>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-modal Channels Preview */}
      <div>
        <h3 className="text-base sm:text-lg font-bold text-stone-900 mb-3 flex items-center gap-2">
          <Cpu className="w-5 h-5 text-agri-700" />
          బహుముఖ ఇన్‌పుట్ మార్గాలు (Multimodal Hub Prepared for Phase 1+)
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl p-4 text-center outdoor-card flex flex-col items-center justify-center gap-2 group hover:border-agri-400 transition-colors">
            <div className="w-12 h-12 rounded-full bg-agri-100 text-agri-800 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Mic className="w-6 h-6" />
            </div>
            <span className="font-bold text-xs sm:text-sm text-stone-800">{t.speakPrompt}</span>
            <span className="text-[10px] text-stone-500">Gemini Native Audio</span>
          </div>

          <div className="bg-white rounded-xl p-4 text-center outdoor-card flex flex-col items-center justify-center gap-2 group hover:border-agri-400 transition-colors">
            <div className="w-12 h-12 rounded-full bg-agri-100 text-agri-800 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Camera className="w-6 h-6" />
            </div>
            <span className="font-bold text-xs sm:text-sm text-stone-800">{t.uploadReceipt}</span>
            <span className="text-[10px] text-stone-500">Receipt OCR Vision</span>
          </div>

          <div className="bg-white rounded-xl p-4 text-center outdoor-card flex flex-col items-center justify-center gap-2 group hover:border-agri-400 transition-colors">
            <div className="w-12 h-12 rounded-full bg-agri-100 text-agri-800 flex items-center justify-center group-hover:scale-105 transition-transform">
              <FileAudio className="w-6 h-6" />
            </div>
            <span className="font-bold text-xs sm:text-sm text-stone-800">{t.uploadAudio}</span>
            <span className="text-[10px] text-stone-500">WhatsApp / Call Voice</span>
          </div>

          <div className="bg-white rounded-xl p-4 text-center outdoor-card flex flex-col items-center justify-center gap-2 group hover:border-agri-400 transition-colors">
            <div className="w-12 h-12 rounded-full bg-agri-100 text-agri-800 flex items-center justify-center group-hover:scale-105 transition-transform">
              <FileEdit className="w-6 h-6" />
            </div>
            <span className="font-bold text-xs sm:text-sm text-stone-800">{t.manualEntry}</span>
            <span className="text-[10px] text-stone-500">6-Step Guided Flow</span>
          </div>
        </div>
      </div>

      {/* Completion status note */}
      <div className="bg-agri-100/70 border border-agri-300 rounded-xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-agri-800 shrink-0" />
          <p className="text-xs sm:text-sm font-semibold text-agri-950">
            {t.readyForPhase1}
          </p>
        </div>
        <ArrowRight className="w-4 h-4 text-agri-700 shrink-0" />
      </div>
    </div>
  );
};
