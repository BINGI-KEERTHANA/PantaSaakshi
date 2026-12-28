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

  const navItems = [
    { id: 'home' as NavDestination, label: t.navHome, icon: Home },
    { id: 'receipt' as NavDestination, label: t.navReceipt, icon: Camera },
    { id: 'manual' as NavDestination, label: t.navManual, icon: ClipboardList },
    { id: 'msp' as NavDestination, label: t.navMsp, icon: Scale },
  ];

  const tier1Languages = [
    { code: 'te', nativeName: 'తెలుగు (Telugu)', tag: 'ప్రధానం (Default)' },
    { code: 'en', nativeName: 'English', tag: 'Tested' },
    { code: 'hi', nativeName: 'हिन्दी (Hindi)', tag: 'Tested' },
  ];

  const tier2Languages = [
    { code: 'ta', nativeName: 'தமிழ் (Tamil)' },
    { code: 'kn', nativeName: 'ಕನ್ನಡ (Kannada)' },
    { code: 'ml', nativeName: 'മലയാളം (Malayalam)' },
    { code: 'mr', nativeName: 'मराठी (Marathi)' },
    { code: 'bn', nativeName: 'বাংলা (Bengali)' },
    { code: 'gu', nativeName: 'ગુજરાતી (Gujarati)' },
    { code: 'pa', nativeName: 'ਪੰਜਾਬੀ (Punjabi)' },
    { code: 'or', nativeName: 'ଓଡ଼ିଆ (Odia)' },
    { code: 'as', nativeName: 'অসমীয়া (Assamese)' },
  ];

  const tier3Languages = [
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

  const allLanguages = [...tier1Languages, ...tier2Languages, ...tier3Languages];
  const currentLangObj = allLanguages.find(l => l.code === lang);
  const currentLangLabel = currentLangObj ? currentLangObj.nativeName.split(' ')[0] : 'తెలుగు';

  const handleSelectLang = (code: string) => {
    setLanguage(code);
    setIsLangMenuOpen(false);
  };

  return (
    <header className="bg-white border-b-2 border-parrot shadow-sm sticky top-0 z-50">
      <div className="w-[95%] max-w-[1840px] mx-auto py-2.5 sm:py-3.5 flex flex-col md:flex-row items-center justify-between gap-2.5 sm:gap-4">

        {/* Top bar on mobile / Left on desktop: Brand Identity + Language Selector (mobile) */}
        <div className="w-full md:w-auto flex items-center justify-between gap-3">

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
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-action-light text-action border border-parrot">
                  <ShieldCheck className="w-3.5 h-3.5 text-action" />
                  రైతు రక్షకుడు
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-contrast-muted font-semibold line-clamp-1 mt-0.5">
                {t.tagline}
              </p>
            </div>
          </div>

          {/* Language Selector Button on Mobile */}
          <div className="md:hidden relative flex-shrink-0">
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
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border-2 border-parrot py-2 z-50 max-h-80 overflow-y-auto">
                  <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-contrast-muted border-b border-cream-border">
                    {t.languageSelect}
                  </div>

                  {/* Tier 1 */}
                  <div className="px-3 pt-2 pb-1 text-[10px] font-black uppercase text-action tracking-wider bg-action-light/50">
                    పూర్తి మద్దతు (Fully Tested)
                  </div>
                  {tier1Languages.map((item) => {
                    const isSelected = lang === item.code;
                    return (
                      <button
                        key={item.code}
                        onClick={() => handleSelectLang(item.code)}
                        className={`touch-target w-full text-left px-3.5 py-2 text-xs font-bold flex items-center justify-between hover:bg-action-light transition-colors ${
                          isSelected ? 'bg-action-light text-action font-extrabold' : 'text-contrast'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>{item.nativeName}</span>
                          <span className="text-[10px] font-semibold text-action bg-parrot/30 px-1.5 py-0.2 rounded">
                            {item.tag}
                          </span>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-action" />}
                      </button>
                    );
                  })}

                  {/* Tier 2 */}
                  <div className="px-3 pt-2 pb-1 text-[10px] font-black uppercase text-contrast-muted tracking-wider bg-cream border-t border-cream-border">
                    ప్రాంతీయ మద్దతు (Regional Fallback)
                  </div>
                  {tier2Languages.map((item) => {
                    const isSelected = lang === item.code;
                    return (
                      <button
                        key={item.code}
                        onClick={() => handleSelectLang(item.code)}
                        className={`touch-target w-full text-left px-3.5 py-2 text-xs font-bold flex items-center justify-between hover:bg-action-light transition-colors ${
                          isSelected ? 'bg-action-light text-action font-extrabold' : 'text-contrast'
                        }`}
                      >
                        <span>{item.nativeName}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-action" />}
                      </button>
                    );
                  })}

                  {/* Tier 3 */}
                  <div className="px-3 pt-2 pb-1 text-[10px] font-black uppercase text-contrast-muted tracking-wider bg-cream border-t border-cream-border">
                    నమోదిత జాబితా (Registered 8th Schedule)
                  </div>
                  {tier3Languages.map((item) => {
                    const isSelected = lang === item.code;
                    return (
                      <button
                        key={item.code}
                        onClick={() => handleSelectLang(item.code)}
                        className={`touch-target w-full text-left px-3.5 py-2 text-xs font-bold flex items-center justify-between hover:bg-action-light transition-colors ${
                          isSelected ? 'bg-action-light text-action font-extrabold' : 'text-contrast'
                        }`}
                      >
                        <span>{item.nativeName}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-action" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

        </div>

        {/* Center: Four Navigation Destinations (Strictly Home, Receipt, Manual, MSP - NO duplicate voice) */}
        <nav className="w-full md:w-auto flex items-center justify-start md:justify-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 select-none" aria-label="Main Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`touch-target flex-1 sm:flex-initial px-2.5 sm:px-4 py-2 sm:py-2 rounded-xl font-bold text-xs sm:text-sm md:text-base flex items-center justify-center gap-1.5 sm:gap-2 transition-all whitespace-nowrap ${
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

        {/* Right: Single Multilingual Language Selector (Desktop) */}
        <div className="hidden md:block relative flex-shrink-0">
          <button
            onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
            className="touch-target px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-cream hover:bg-action-light text-contrast border-2 border-parrot font-bold text-sm sm:text-base flex items-center gap-2 shadow-sm transition-all active:scale-95"
            aria-expanded={isLangMenuOpen}
            aria-label={t.languageSelect}
          >
            <Globe className="w-5 h-5 text-action" />
            <span className="font-extrabold text-action">{currentLangLabel}</span>
            <ChevronDown className="w-4 h-4 text-contrast-muted" />
          </button>

          {/* Multilingual Dropdown Menu */}
          {isLangMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsLangMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border-2 border-parrot py-2 z-50 max-h-96 overflow-y-auto">
                <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-contrast-muted border-b border-cream-border">
                  {t.languageSelect}
                </div>

                {/* Tier 1 */}
                <div className="px-3 pt-2 pb-1 text-xs font-black uppercase text-action tracking-wider bg-action-light/50">
                  పూర్తి మద్దతు (Fully Tested)
                </div>
                {tier1Languages.map((item) => {
                  const isSelected = lang === item.code;
                  return (
                    <button
                      key={item.code}
                      onClick={() => handleSelectLang(item.code)}
                      className={`touch-target w-full text-left px-4 py-2 text-sm font-bold flex items-center justify-between hover:bg-action-light transition-colors ${
                        isSelected ? 'bg-action-light text-action font-extrabold' : 'text-contrast'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>{item.nativeName}</span>
                        <span className="text-xs font-semibold text-action bg-parrot/30 px-2 py-0.5 rounded">
                          {item.tag}
                        </span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-action" />}
                    </button>
                  );
                })}

                {/* Tier 2 */}
                <div className="px-3 pt-2.5 pb-1 text-xs font-black uppercase text-contrast-muted tracking-wider bg-cream border-t border-cream-border">
                  ప్రాంతీయ మద్దతు (Regional Fallback)
                </div>
                {tier2Languages.map((item) => {
                  const isSelected = lang === item.code;
                  return (
                    <button
                      key={item.code}
                      onClick={() => handleSelectLang(item.code)}
                      className={`touch-target w-full text-left px-4 py-2 text-sm font-bold flex items-center justify-between hover:bg-action-light transition-colors ${
                        isSelected ? 'bg-action-light text-action font-extrabold' : 'text-contrast'
                      }`}
                    >
                      <span>{item.nativeName}</span>
                      {isSelected && <Check className="w-4 h-4 text-action" />}
                    </button>
                  );
                })}

                {/* Tier 3 */}
                <div className="px-3 pt-2.5 pb-1 text-xs font-black uppercase text-contrast-muted tracking-wider bg-cream border-t border-cream-border">
                  నమోదిత జాబితా (Registered 8th Schedule)
                </div>
                {tier3Languages.map((item) => {
                  const isSelected = lang === item.code;
                  return (
                    <button
                      key={item.code}
                      onClick={() => handleSelectLang(item.code)}
                      className={`touch-target w-full text-left px-4 py-2 text-sm font-bold flex items-center justify-between hover:bg-action-light transition-colors ${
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
