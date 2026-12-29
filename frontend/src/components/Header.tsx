import React, { useState } from 'react';
import {
  Sprout,
  Globe,
  Home,
  Camera,
  ClipboardList,
  Scale,
  Check,
  ChevronDown,
  ShieldCheck
} from 'lucide-react';
import { useLocalization } from '../locales';

export type NavDestination = 'home' | 'receipt' | 'manual' | 'msp';

interface HeaderProps {
  loc: ReturnType<typeof useLocalization>;
  activeNav: NavDestination;
  onNavigate: (destination: NavDestination) => void;
}

export const Header: React.FC<HeaderProps> = ({ loc, activeNav, onNavigate }) => {
  const { t, lang, setLanguage } = loc;
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);

  const getShortLabel = (id: NavDestination) => {
    if (lang === 'hi') {
      switch (id) {
        case 'home': return 'होम';
        case 'receipt': return 'रसीद';
        case 'manual': return 'मैनुअल';
        case 'msp': return 'MSP';
      }
    }
    if (lang === 'en') {
      switch (id) {
        case 'home': return 'Home';
        case 'receipt': return 'Receipt';
        case 'manual': return 'Manual';
        case 'msp': return 'MSP';
      }
    }
    // Default Telugu
    switch (id) {
      case 'home': return 'హోమ్';
      case 'receipt': return 'రశీదు';
      case 'manual': return 'నమోదు';
      case 'msp': return 'MSP';
    }
  };

  const navItems = [
    { id: 'home' as NavDestination, label: t.navHome, shortLabel: getShortLabel('home'), icon: Home },
    { id: 'receipt' as NavDestination, label: t.navReceipt, shortLabel: getShortLabel('receipt'), icon: Camera },
    { id: 'manual' as NavDestination, label: t.navManual, shortLabel: getShortLabel('manual'), icon: ClipboardList },
    { id: 'msp' as NavDestination, label: t.navMsp, shortLabel: getShortLabel('msp'), icon: Scale },
  ];

  const primaryLanguages = [
    { code: 'te', nativeName: 'తెలుగు (Telugu)' },
    { code: 'en', nativeName: 'English' },
    { code: 'hi', nativeName: 'हिन्दी (Hindi)' },
  ];

  // Internal 23-language registry preserved for system and API parity
  const allLanguages = [
    ...primaryLanguages,
    { code: 'ta', nativeName: 'தமிழ் (Tamil)' },
    { code: 'kn', nativeName: 'ಕನ್ನಡ (Kannada)' },
    { code: 'ml', nativeName: 'മലയാളം (Malayalam)' },
    { code: 'mr', nativeName: 'मराठी (Marathi)' },
    { code: 'bn', nativeName: 'বাংলা (Bengali)' },
    { code: 'gu', nativeName: 'ગુજરાતી (Gujarati)' },
    { code: 'pa', nativeName: 'ਪੰਜਾਬੀ (Punjabi)' },
    { code: 'or', nativeName: 'ଓଡ଼ିଆ (Odia)' },
    { code: 'as', nativeName: 'অসমীয়া (Assamese)' },
    { code: 'sa', nativeName: 'संस्कृतम् (Sanskrit)' },
    { code: 'ur', nativeName: 'اردو (Urdu)' },
    { code: 'mai', nativeName: 'मैथिली (Maithili)' },
    { code: 'sat', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ (Santali)' },
    { code: 'ks', nativeName: 'कॉशुर (Kashmiri)' },
    { code: 'ne', nativeName: 'नेपाली (Nepali)' },
    { code: 'sd', nativeName: 'سنڌي (Sindhi)' },
    { code: 'kok', nativeName: 'कोंकणी (Konkani)' },
    { code: 'doi', nativeName: 'डोगरी (Dogri)' },
    { code: 'mni', nativeName: 'মৈতৈলোন্ (Manipuri)' },
    { code: 'brx', nativeName: 'बड़ो (Bodo)' },
  ];
  const currentLangObj = allLanguages.find(l => l.code === lang);
  const currentLangLabel = currentLangObj ? currentLangObj.nativeName.split(' ')[0] : 'తెలుగు';

  const handleSelectLang = (code: string) => {
    setLanguage(code);
    setIsLangMenuOpen(false);
  };

  return (
    <header className="bg-white border-b-2 border-parrot shadow-sm sticky top-0 z-50">
      <div className="w-[95%] max-w-[1840px] mx-auto py-2.5 sm:py-3.5 flex flex-col lg:flex-row items-center justify-between gap-2.5 sm:gap-4">

        {/* Top bar on mobile/tablet / Left on desktop: Brand Identity + Language Selector */}
        <div className="w-full lg:w-auto flex items-center justify-between gap-3">

          {/* Logo & Tagline */}
          <div
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group select-none"
          >
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action shadow-sm group-hover:scale-105 transition-transform flex-shrink-0">
              <Sprout className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="text-lg sm:text-2xl font-black tracking-tight text-contrast flex items-center gap-1.5 leading-none">
                  {t.appName}
                </h1>
                <span className="hidden xl:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-action-light text-action border border-parrot">
                  <ShieldCheck className="w-3.5 h-3.5 text-action" />
                  {t.headerBadge}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-contrast-muted font-semibold line-clamp-1 mt-0.5">
                {t.tagline}
              </p>
            </div>
          </div>

          {/* Language Selector Button on Mobile & Tablet (< lg) */}
          <div className="lg:hidden relative flex-shrink-0">
            <button
              onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
              className="touch-target px-3 py-1.5 rounded-xl bg-cream hover:bg-action-light text-contrast border-2 border-parrot font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
              aria-expanded={isLangMenuOpen}
              aria-label={t.languageSelect}
            >
              <Globe className="w-4 h-4 text-action" />
              <span className="font-extrabold text-action">{currentLangLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-contrast-muted" />
            </button>

            {/* Mobile Language Dropdown */}
            {isLangMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsLangMenuOpen(false)}
                />
                <div
                  className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border-2 border-parrot py-2 z-50"
                  role="listbox"
                  aria-label={t.languageSelect}
                >
                  <div className="px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-contrast-muted border-b border-cream-border">
                    {t.languageSelect}
                  </div>

                  {primaryLanguages.map((item) => {
                    const isSelected = lang === item.code;
                    return (
                      <button
                        key={item.code}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectLang(item.code)}
                        className={`touch-target w-full text-left px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-between hover:bg-action-light transition-colors ${
                          isSelected ? 'bg-action-light text-action font-extrabold' : 'text-contrast'
                        }`}
                      >
                        <span>{item.nativeName}</span>
                        {isSelected && <Check className="w-4 h-4 text-action" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

        </div>

        {/* Mobile Navigation: 2x2 grid on <sm (<640px) with short labels to prevent clipping/overflow */}
        <nav className="grid grid-cols-2 gap-1.5 w-full sm:hidden py-0.5 select-none" aria-label="Mobile Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`touch-target px-2.5 py-1.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all truncate ${
                  isActive
                    ? 'bg-action text-white shadow-md border-2 border-parrot'
                    : 'bg-cream text-contrast hover:bg-action-light hover:text-action border border-cream-border'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-parrot' : 'text-contrast-muted'}`} />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop/Tablet Navigation: flex row on >=sm */}
        <nav className="hidden sm:flex w-full lg:w-auto items-center justify-start lg:justify-center gap-1 sm:gap-1.5 lg:gap-2 overflow-x-auto no-scrollbar py-0.5 select-none" aria-label="Main Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`touch-target flex-1 lg:flex-initial px-2 sm:px-2.5 lg:px-3.5 xl:px-4 py-1.5 sm:py-2 rounded-xl font-bold text-xs sm:text-xs md:text-xs lg:text-sm xl:text-base flex items-center justify-center gap-1 sm:gap-1.5 lg:gap-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-action text-white shadow-md border-2 border-parrot scale-[1.02]'
                    : 'bg-cream text-contrast hover:bg-action-light hover:text-action border border-cream-border'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isActive ? 'text-parrot' : 'text-contrast-muted'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Single Multilingual Language Selector (Desktop >= lg) */}
        <div className="hidden lg:block relative flex-shrink-0">
          <button
            onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
            className="touch-target px-2.5 lg:px-3.5 xl:px-4 py-1.5 lg:py-2 rounded-xl bg-cream hover:bg-action-light text-contrast border-2 border-parrot font-bold text-xs lg:text-sm xl:text-base flex items-center gap-1.5 lg:gap-2 shadow-sm transition-all active:scale-95"
            aria-expanded={isLangMenuOpen}
            aria-label={t.languageSelect}
          >
            <Globe className="w-4 h-4 lg:w-5 lg:h-5 text-action" />
            <span className="font-extrabold text-action">{currentLangLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-contrast-muted" />
          </button>

          {/* Multilingual Dropdown Menu */}
          {isLangMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsLangMenuOpen(false)}
              />
              <div
                className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border-2 border-parrot py-2 z-50"
                role="listbox"
                aria-label={t.languageSelect}
              >
                <div className="px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-contrast-muted border-b border-cream-border">
                  {t.languageSelect}
                </div>

                {primaryLanguages.map((item) => {
                  const isSelected = lang === item.code;
                  return (
                    <button
                      key={item.code}
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelectLang(item.code)}
                      className={`touch-target w-full text-left px-4 py-2.5 text-sm font-bold flex items-center justify-between hover:bg-action-light transition-colors ${
                        isSelected ? 'bg-action-light text-action font-extrabold' : 'text-contrast'
                      }`}
                    >
                      <span>{item.nativeName}</span>
                      {isSelected && <Check className="w-4 h-4 text-action" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

      </div>
    </header>
  );
};
