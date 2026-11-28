import React, { useState } from 'react';
import { Globe, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const BANNER_DISMISSED_KEY = 'allcardstatus_lang_banner_dismissed';

export const TranslationBanner: React.FC = () => {
  const { language, languageInfo, isAutoDetected, detectedCountry, setLanguage, t } = useLanguage();

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(BANNER_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  if (dismissed || !isAutoDetected || language === 'en') {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(BANNER_DISMISSED_KEY, 'true');
    } catch {
      // Ignore sessionStorage errors
    }
  };

  return (
    <div
      role="region"
      aria-label={t('lang.label')}
      className="bg-blue-50/95 dark:bg-blue-950/60 border-b border-blue-200/80 dark:border-blue-900/60 text-slate-800 dark:text-slate-100 text-xs transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
          <span aria-hidden="true">{languageInfo.flag}</span>
          <p className="truncate sm:whitespace-normal font-medium">
            {t('lang.translatedNotice', { language: languageInfo.nativeName })}
            {detectedCountry ? ` (${detectedCountry})` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0" data-no-translate="true">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-[#2563EB] dark:text-blue-300 font-bold hover:bg-blue-100/60 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
          >
            {t('lang.switchToEnglish')}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t('common.close')}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
