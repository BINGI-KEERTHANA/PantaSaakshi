import { useState, useEffect } from 'react';
import { Language, TranslationDictionary } from '../types/localization';
import { te } from './te';
import { en } from './en';

const translations: Record<Language, TranslationDictionary> = {
  te,
  en,
};

const STORAGE_KEY = 'pantasaakshi_lang';

export function useLocalization() {
  // Telugu is the non-negotiable default language
  const [lang, setLang] = useState<Language>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return (stored === 'en' || stored === 'te') ? stored : 'te';
    } catch {
      return 'te';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      // Ignore localStorage errors
    }
  }, [lang]);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'te' ? 'en' : 'te'));
  };

  const setLanguage = (newLang: Language) => {
    setLang(newLang);
  };

  return {
    lang,
    setLanguage,
    toggleLanguage,
    t: translations[lang],
    isTelugu: lang === 'te',
  };
}
