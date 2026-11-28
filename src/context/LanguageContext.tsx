import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import {
  SupportedLanguage,
  LanguageOption,
  LANGUAGE_OPTIONS,
  COUNTRY_TO_LANGUAGE,
  isSupportedLanguage,
  getLanguageOption,
  detectBrowserLanguage,
  detectCountryFromTimezone,
} from '../i18n/languages';
import { EN_STRINGS, TRANSLATIONS, TranslationKey, getPhraseLookupMap } from '../i18n/translations';
import { applyDomTranslation, startDomTranslationObserver } from '../i18n/domTranslator';

const STORAGE_KEY = 'allcardstatus_language';

export type DetectionSource =
  | 'url'
  | 'preference'
  | 'country'
  | 'browser'
  | 'timezone'
  | 'default';

interface LanguageContextValue {
  language: SupportedLanguage;
  languageInfo: LanguageOption;
  detectedCountry: string | null;
  detectionSource: DetectionSource;
  isAutoDetected: boolean;
  setLanguage: (lang: SupportedLanguage) => void;
  resetToAutoDetect: () => Promise<void>;
  t: (key: TranslationKey, varsOrFallback?: Record<string, string | number> | string) => string;
  translatePhrase: (text: string) => string;
  availableLanguages: LanguageOption[];
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function getInitialLanguageSync(): {
  lang: SupportedLanguage;
  source: DetectionSource;
  country: string | null;
} {
  if (typeof window === 'undefined') {
    return { lang: 'en', source: 'default', country: null };
  }

  // 1. URL query parameter override (?lang=es)
  try {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang')?.toLowerCase();
    if (isSupportedLanguage(urlLang)) {
      return { lang: urlLang, source: 'url', country: null };
    }
  } catch {
    // Ignore URL errors
  }

  // 2. Saved explicit user preference
  try {
    const saved = localStorage.getItem(STORAGE_KEY)?.toLowerCase();
    if (isSupportedLanguage(saved)) {
      return { lang: saved, source: 'preference', country: null };
    }
  } catch {
    // Ignore storage errors
  }

  // 3. Timezone country heuristic
  const tzCountry = detectCountryFromTimezone();
  if (tzCountry && COUNTRY_TO_LANGUAGE[tzCountry] && COUNTRY_TO_LANGUAGE[tzCountry] !== 'en') {
    return {
      lang: COUNTRY_TO_LANGUAGE[tzCountry],
      source: 'timezone',
      country: tzCountry,
    };
  }

  // 4. Browser navigator.languages
  const browserLang = detectBrowserLanguage();
  if (browserLang) {
    return { lang: browserLang, source: 'browser', country: tzCountry };
  }

  return { lang: 'en', source: 'default', country: tzCountry };
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => getInitialLanguageSync(), []);
  const [language, setLanguageState] = useState<SupportedLanguage>(initial.lang);
  const [detectionSource, setDetectionSource] = useState<DetectionSource>(initial.source);
  const [detectedCountry, setDetectedCountry] = useState<string | null>(initial.country);
  const languageRef = useRef<SupportedLanguage>(language);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const runLocaleDetection = useCallback(async (forceIgnorePreference = false) => {
    if (typeof window === 'undefined') return;

    if (!forceIgnorePreference) {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlLang = params.get('lang')?.toLowerCase();
        if (isSupportedLanguage(urlLang)) {
          setLanguageState(urlLang);
          setDetectionSource('url');
          return;
        }
        const saved = localStorage.getItem(STORAGE_KEY)?.toLowerCase();
        if (isSupportedLanguage(saved)) {
          setLanguageState(saved);
          setDetectionSource('preference');
          return;
        }
      } catch {
        // Continue to network/browser detection
      }
    }

    // Query backend /api/locale (inspects CDN/proxy country headers + Accept-Language)
    try {
      const response = await fetch('/api/locale', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const data = (await response.json()) as {
          countryCode?: string | null;
          language?: string | null;
          source?: string;
        };

        if (data.countryCode) {
          setDetectedCountry(data.countryCode.toUpperCase());
        }

        // Priority: explicit CDN/proxy country header -> timezone country -> backend accept-language -> navigator language
        if (data.source === 'country' && isSupportedLanguage(data.language)) {
          setLanguageState(data.language);
          setDetectionSource('country');
          return;
        }

        const tzCountry = detectCountryFromTimezone();
        if (tzCountry && COUNTRY_TO_LANGUAGE[tzCountry] && COUNTRY_TO_LANGUAGE[tzCountry] !== 'en') {
          setDetectedCountry(tzCountry);
          setLanguageState(COUNTRY_TO_LANGUAGE[tzCountry]);
          setDetectionSource('timezone');
          return;
        }

        if (isSupportedLanguage(data.language) && data.language !== 'en') {
          setLanguageState(data.language);
          setDetectionSource('browser');
          return;
        }
      }
    } catch {
      // Fallback gracefully to client-side detection below
    }

    const tzCountry = detectCountryFromTimezone();
    if (tzCountry) {
      setDetectedCountry(tzCountry);
      const tzLang = COUNTRY_TO_LANGUAGE[tzCountry];
      if (tzLang && tzLang !== 'en') {
        setLanguageState(tzLang);
        setDetectionSource('timezone');
        return;
      }
    }

    const browserLang = detectBrowserLanguage();
    if (browserLang) {
      setLanguageState(browserLang);
      setDetectionSource('browser');
      return;
    }

    setLanguageState('en');
    setDetectionSource('default');
  }, []);

  // Run server/client auto-detection on mount if user hasn't saved a preference
  useEffect(() => {
    void runLocaleDetection(false);
  }, [runLocaleDetection]);

  const languageInfo = useMemo(() => getLanguageOption(language), [language]);

  // Sync <html lang> and <html dir> and apply DOM translation pass
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language;
    document.documentElement.dir = languageInfo.dir;

    const raf = requestAnimationFrame(() => {
      applyDomTranslation(document.body, language);
    });

    return () => cancelAnimationFrame(raf);
  }, [language, languageInfo.dir]);

  // Keep MutationObserver attached for secondary pages and dynamically rendered cards
  useEffect(() => {
    if (typeof document === 'undefined') return;
    return startDomTranslationObserver(document.body, () => languageRef.current);
  }, []);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    setLanguageState(lang);
    setDetectionSource('preference');
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const resetToAutoDetect = useCallback(async () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
    await runLocaleDetection(true);
  }, [runLocaleDetection]);

  const t = useCallback(
    (key: TranslationKey, varsOrFallback?: Record<string, string | number> | string): string => {
      const dict = TRANSLATIONS[language] || {};
      let text = dict[key] || EN_STRINGS[key];
      if (!text && typeof varsOrFallback === 'string') {
        text = varsOrFallback;
      }
      if (!text) return key;

      if (varsOrFallback && typeof varsOrFallback === 'object') {
        Object.entries(varsOrFallback).forEach(([k, v]) => {
          text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        });
      }
      return text;
    },
    [language]
  );

  const phraseLookup = useMemo(() => getPhraseLookupMap(language), [language]);

  const translatePhrase = useCallback(
    (text: string): string => {
      if (language === 'en' || !text) return text;
      const trimmed = text.trim();
      return phraseLookup.get(trimmed) || phraseLookup.get(trimmed.toLowerCase()) || text;
    },
    [language, phraseLookup]
  );

  const isAutoDetected =
    detectionSource === 'country' ||
    detectionSource === 'browser' ||
    detectionSource === 'timezone';

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      languageInfo,
      detectedCountry,
      detectionSource,
      isAutoDetected,
      setLanguage,
      resetToAutoDetect,
      t,
      translatePhrase,
      availableLanguages: LANGUAGE_OPTIONS,
    }),
    [
      language,
      languageInfo,
      detectedCountry,
      detectionSource,
      isAutoDetected,
      setLanguage,
      resetToAutoDetect,
      t,
      translatePhrase,
    ]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
