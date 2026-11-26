import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// Replaces js/language-manager.js.
// The PHP site swapped every `.lang-txt` element's text with its data-bm /
// data-en attribute and remembered the choice in localStorage('portalLang').
// Here the language lives in React state and components call t(bm, en).

const LanguageContext = createContext(null);
const STORAGE_KEY = 'portalLang';

function readInitial() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'en' ? 'en' : 'bm';
  } catch {
    return 'bm';
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readInitial);

  const setLang = useCallback((next) => {
    const v = next === 'en' ? 'en' : 'bm';
    try {
      localStorage.setItem(STORAGE_KEY, v);
      // The publication pages used their own key ('lang' = 'ms' | 'en'); keep it in sync.
      localStorage.setItem('lang', v === 'en' ? 'en' : 'ms');
    } catch { /* private mode */ }
    setLangState(v);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'ms';
  }, [lang]);

  const value = useMemo(() => ({
    lang,                       // 'bm' | 'en'
    isEn: lang === 'en',
    langCode: lang === 'en' ? 'en' : 'ms', // used by the publication pages
    setLang,
    t: (bm, en) => (lang === 'en' ? (en ?? bm) : bm),
  }), [lang, setLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang must be used inside <LanguageProvider>');
  return ctx;
}
