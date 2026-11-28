import React, { useState, useRef, useEffect } from 'react';
import { Languages, Check, ChevronDown, RotateCcw, Globe } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export interface LanguageSwitcherProps {
  variant?: 'compact' | 'footer' | 'drawer' | 'floating';
  id?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'compact',
  id = 'language-switcher',
}) => {
  const {
    language,
    languageInfo,
    detectedCountry,
    isAutoDetected,
    setLanguage,
    resetToAutoDetect,
    t,
    availableLanguages,
  } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const isFooter = variant === 'footer';
  const isDrawer = variant === 'drawer';
  const isFloating = variant === 'floating';
  const isCompact = variant === 'compact';

  const wrapperClass = isFloating
    ? 'fixed bottom-4 left-3 sm:bottom-5 sm:left-5 z-40'
    : isDrawer
    ? 'relative w-full'
    : 'relative inline-block shrink-0';

  const renderTrigger = () => {
    if (isFloating) {
      return (
        <button
          type="button"
          id={id}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={t('lang.changeLanguage')}
          title={t('lang.changeLanguage')}
          className="group inline-flex items-stretch min-h-[44px] rounded-2xl border-2 border-[#2563EB]/35 dark:border-blue-500/50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-lg shadow-blue-950/10 dark:shadow-black/40 hover:border-[#2563EB] dark:hover:border-blue-400 hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-150 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <span className="flex items-center justify-center px-3 bg-[#2563EB] group-hover:bg-[#1D4ED8] text-white transition-colors">
            <Languages className="w-4 h-4 shrink-0" />
          </span>
          <span className="flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
            <span className="text-base leading-none" aria-hidden="true">
              {languageInfo.flag}
            </span>
            <span className="sm:hidden font-mono tracking-wide">{languageInfo.shortCode}</span>
            <span className="hidden sm:inline">{languageInfo.nativeName}</span>
            <span className="hidden md:inline text-[11px] font-medium text-slate-500 dark:text-slate-400">
              · {t('lang.label')}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>
      );
    }

    if (isDrawer) {
      return (
        <button
          type="button"
          id={id}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={t('lang.changeLanguage')}
          title={t('lang.changeLanguage')}
          className="w-full min-h-[44px] flex items-stretch justify-between rounded-xl border-2 border-[#2563EB]/30 dark:border-blue-500/40 bg-white dark:bg-slate-900 hover:border-[#2563EB] overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <span className="flex items-center gap-2.5">
            <span className="h-full px-3 bg-[#2563EB] text-white flex items-center justify-center">
              <Languages className="w-4 h-4 shrink-0" />
            </span>
            <span className="flex items-center gap-2 py-2.5 text-xs font-bold text-slate-900 dark:text-white">
              <span className="text-base leading-none" aria-hidden="true">
                {languageInfo.flag}
              </span>
              <span>{languageInfo.nativeName}</span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                ({languageInfo.shortCode})
              </span>
            </span>
          </span>
          <span className="flex items-center pr-3">
            <ChevronDown
              className={`w-4 h-4 text-[#2563EB] dark:text-blue-400 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>
      );
    }

    if (isFooter) {
      return (
        <button
          type="button"
          id={id}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={t('lang.changeLanguage')}
          title={t('lang.changeLanguage')}
          className="inline-flex items-stretch min-h-[40px] rounded-xl border border-[#2563EB]/35 dark:border-blue-500/40 bg-white dark:bg-slate-900 hover:border-[#2563EB] dark:hover:border-blue-400 shadow-xs overflow-hidden transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <span className="flex items-center justify-center px-2.5 bg-[#2563EB] text-white">
            <Languages className="w-3.5 h-3.5 shrink-0" />
          </span>
          <span className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
            <span className="text-sm leading-none" aria-hidden="true">
              {languageInfo.flag}
            </span>
            <span>{languageInfo.nativeName}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>
      );
    }

    // Default 'compact' header switcher: high-visibility split-cap button
    return (
      <button
        type="button"
        id={id}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={t('lang.changeLanguage')}
        title={t('lang.changeLanguage')}
        className="group inline-flex items-stretch min-h-[40px] lg:min-h-[36px] rounded-xl border-2 border-[#2563EB]/35 dark:border-blue-500/45 bg-blue-50/80 dark:bg-blue-950/50 hover:bg-blue-100/80 dark:hover:bg-blue-900/60 hover:border-[#2563EB] dark:hover:border-blue-400 text-slate-900 dark:text-white shadow-xs transition-all overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
      >
        <span className="flex items-center justify-center px-2.5 bg-[#2563EB] group-hover:bg-[#1D4ED8] text-white transition-colors">
          <Languages className="w-4 h-4 shrink-0" />
        </span>
        <span className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-extrabold whitespace-nowrap">
          <span className="text-sm leading-none" aria-hidden="true">
            {languageInfo.flag}
          </span>
          <span className="font-mono tracking-wide text-[#1E293B] dark:text-white">
            {languageInfo.shortCode}
          </span>
          <span className="hidden xl:inline text-[11px] font-semibold text-[#2563EB] dark:text-blue-300">
            · {languageInfo.nativeName}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>
    );
  };

  const popoverPositionClass = isFloating
    ? 'bottom-full left-0 mb-2.5'
    : isFooter
    ? 'bottom-full right-0 mb-2'
    : isDrawer
    ? 'top-full left-0 right-0 w-full mt-2'
    : 'top-full right-0 mt-2';

  return (
    <div ref={containerRef} className={wrapperClass} data-no-translate="true">
      {renderTrigger()}

      {isOpen && (
        <div
          role="listbox"
          aria-label={t('lang.label')}
          className={`absolute z-50 ${
            isDrawer ? 'w-full' : 'w-[296px] sm:w-[340px]'
          } max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden text-left ${popoverPositionClass}`}
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Globe className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
              <span>{t('lang.changeLanguage')}</span>
            </span>
            {(detectedCountry || isAutoDetected) && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100/80 dark:bg-blue-950/70 text-[#2563EB] dark:text-blue-300 whitespace-nowrap">
                {detectedCountry ? `Region: ${detectedCountry}` : t('lang.detectedFor')}
              </span>
            )}
          </div>

          {/* 2-Column Instant Pick Grid (All 14 Languages Visible Without Scrolling) */}
          <div className="p-2 grid grid-cols-2 gap-1.5 max-h-[60vh] overflow-y-auto">
            {availableLanguages.map((opt) => {
              const isSelected = opt.code === language;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setLanguage(opt.code);
                    setIsOpen(false);
                  }}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-[#2563EB] text-white border-[#2563EB] font-bold shadow-xs'
                      : 'bg-slate-50/70 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-base leading-none shrink-0" aria-hidden="true">
                      {opt.flag}
                    </span>
                    <span className="truncate">{opt.nativeName}</span>
                  </span>
                  {isSelected ? (
                    <Check className="w-3.5 h-3.5 text-white shrink-0" />
                  ) : (
                    <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                      {opt.shortCode}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Auto-detect footer action */}
          <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
            <button
              type="button"
              onClick={async () => {
                await resetToAutoDetect();
                setIsOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#2563EB] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('lang.autoDetect')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
