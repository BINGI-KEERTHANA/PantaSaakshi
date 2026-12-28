import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, UserCheck, HelpCircle } from 'lucide-react';
import { TranslationDictionary } from '../types/localization';

interface FarmerNoticeProps {
  t: TranslationDictionary;
}

export const FarmerNotice: React.FC<FarmerNoticeProps> = ({ t }) => {
  const [isDemoConfirmed, setIsDemoConfirmed] = useState(false);

  return (
    <section className="bg-white rounded-2xl outdoor-card p-4 sm:p-6 border-l-8 border-l-agri-600 transition-all">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 bg-harvest-100 rounded-xl text-harvest-800 shrink-0 mt-0.5 border border-harvest-200">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-stone-900">
                {t.confirmationNoticeTitle}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                  isDemoConfirmed
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                }`}
              >
                {isDemoConfirmed ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {t.confirmedStateBadge}
                  </>
                ) : (
                  <>
                    <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
                    {t.unconfirmedStateBadge}
                  </>
                )}
              </span>
            </div>
            <p className="mt-2 text-sm sm:text-base text-stone-700 leading-relaxed">
              {t.confirmationNoticeBody}
            </p>
          </div>
        </div>

        {/* Interactive toggle demonstrating state preservation */}
        <div className="sm:self-center shrink-0">
          <button
            type="button"
            onClick={() => setIsDemoConfirmed(!isDemoConfirmed)}
            className={`touch-target w-full sm:w-auto px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm border ${
              isDemoConfirmed
                ? 'bg-agri-50 text-agri-800 border-agri-300 hover:bg-agri-100'
                : 'bg-agri-700 text-white border-agri-800 hover:bg-agri-800'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            {isDemoConfirmed ? t.confirmedStateBadge : 'రైతు ఆమోదం పరీక్షించండి (Test Confirmation)'}
          </button>
        </div>
      </div>
    </section>
  );
};
