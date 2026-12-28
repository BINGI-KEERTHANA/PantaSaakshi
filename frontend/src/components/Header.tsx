import React from 'react';
import { Languages, ShieldCheck, Sprout } from 'lucide-react';
import { useLocalization } from '../locales';

interface HeaderProps {
  loc: ReturnType<typeof useLocalization>;
}

export const Header: React.FC<HeaderProps> = ({ loc }) => {
  const { t, lang, toggleLanguage } = loc;

  return (
    <header className="bg-agri-800 text-white shadow-md border-b-4 border-agri-600 sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 py-3 sm:py-4 flex items-center justify-between gap-3">
        {/* Brand & Identity */}
        <div className="flex items-center gap-3">
          <div className="bg-agri-600 p-2.5 rounded-xl shadow-inner flex items-center justify-center text-harvest-300 border border-agri-500">
            <Sprout className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-1.5">
                {t.appName}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-agri-700/80 text-agri-100 border border-agri-500/50">
                <ShieldCheck className="w-3.5 h-3.5 text-harvest-300" />
                Gemini 4 Sprint
              </span>
            </div>
            <p className="text-xs sm:text-sm text-agri-100 font-medium line-clamp-1">
              {t.tagline}
            </p>
          </div>
        </div>

        {/* Language Switch Button with large touch target */}
        <button
          onClick={toggleLanguage}
          aria-label={t.languageSelect}
          className="touch-target px-3.5 py-2 rounded-lg bg-agri-900/90 hover:bg-agri-950 text-agri-50 border border-agri-600 font-semibold text-sm flex items-center gap-2 transition-colors shadow-sm active:scale-95"
        >
          <Languages className="w-5 h-5 text-harvest-400" />
          <span className="tracking-wide">
            {lang === 'te' ? 'English' : 'తెలుగు'}
          </span>
        </button>
      </div>
    </header>
  );
};
