export type SupportedLanguage =
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'it'
  | 'nl'
  | 'pl'
  | 'tr'
  | 'ru'
  | 'ar'
  | 'zh'
  | 'ja'
  | 'ko';

export interface LanguageOption {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  shortCode: string;
  flag: string;
  ogLocale: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', shortCode: 'EN', flag: '🇺🇸', ogLocale: 'en_US', dir: 'ltr' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', shortCode: 'ES', flag: '🇪🇸', ogLocale: 'es_ES', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', shortCode: 'FR', flag: '🇫🇷', ogLocale: 'fr_FR', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', shortCode: 'DE', flag: '🇩🇪', ogLocale: 'de_DE', dir: 'ltr' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', shortCode: 'PT', flag: '🇧🇷', ogLocale: 'pt_BR', dir: 'ltr' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', shortCode: 'IT', flag: '🇮🇹', ogLocale: 'it_IT', dir: 'ltr' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', shortCode: 'NL', flag: '🇳🇱', ogLocale: 'nl_NL', dir: 'ltr' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish', shortCode: 'PL', flag: '🇵🇱', ogLocale: 'pl_PL', dir: 'ltr' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', shortCode: 'TR', flag: '🇹🇷', ogLocale: 'tr_TR', dir: 'ltr' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', shortCode: 'RU', flag: '🇷🇺', ogLocale: 'ru_RU', dir: 'ltr' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', shortCode: 'AR', flag: '🇸🇦', ogLocale: 'ar_SA', dir: 'rtl' },
  { code: 'zh', nativeName: '中文', englishName: 'Chinese', shortCode: 'ZH', flag: '🇨🇳', ogLocale: 'zh_CN', dir: 'ltr' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', shortCode: 'JA', flag: '🇯🇵', ogLocale: 'ja_JP', dir: 'ltr' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', shortCode: 'KO', flag: '🇰🇷', ogLocale: 'ko_KR', dir: 'ltr' },
];

export const COUNTRY_TO_LANGUAGE: Record<string, SupportedLanguage> = {
  // Spanish
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', VE: 'es',
  EC: 'es', GT: 'es', CU: 'es', BO: 'es', DO: 'es', HN: 'es', PY: 'es',
  SV: 'es', NI: 'es', CR: 'es', PA: 'es', UY: 'es', GQ: 'es', PR: 'es',
  // French
  FR: 'fr', MC: 'fr', LU: 'fr', SN: 'fr', CI: 'fr', CM: 'fr', ML: 'fr',
  NE: 'fr', BF: 'fr', TG: 'fr', BJ: 'fr', GA: 'fr', CG: 'fr', CD: 'fr',
  HT: 'fr', MG: 'fr', BE: 'fr',
  // German
  DE: 'de', AT: 'de', LI: 'de', CH: 'de',
  // Portuguese
  BR: 'pt', PT: 'pt', AO: 'pt', MZ: 'pt', CV: 'pt', GW: 'pt',
  // Italian
  IT: 'it', SM: 'it', VA: 'it',
  // Dutch
  NL: 'nl', SR: 'nl',
  // Polish
  PL: 'pl',
  // Turkish
  TR: 'tr',
  // Russian
  RU: 'ru', BY: 'ru', KZ: 'ru', KG: 'ru',
  // Arabic
  SA: 'ar', AE: 'ar', EG: 'ar', MA: 'ar', DZ: 'ar', TN: 'ar', LY: 'ar',
  KW: 'ar', QA: 'ar', BH: 'ar', OM: 'ar', JO: 'ar', LB: 'ar', IQ: 'ar',
  YE: 'ar', PS: 'ar', SD: 'ar',
  // Chinese
  CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh',
  // Japanese
  JP: 'ja',
  // Korean
  KR: 'ko',
  // English
  US: 'en', GB: 'en', CA: 'en', AU: 'en', NZ: 'en', IE: 'en', SG: 'en',
  ZA: 'en', NG: 'en', KE: 'en', GH: 'en', PH: 'en', IN: 'en', MY: 'en',
};

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES',
  'America/Mexico_City': 'MX',
  'America/Monterrey': 'MX',
  'America/Cancun': 'MX',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Buenos_Aires': 'AR',
  'America/Bogota': 'CO',
  'America/Santiago': 'CL',
  'America/Lima': 'PE',
  'America/Caracas': 'VE',
  'America/Guayaquil': 'EC',
  'America/Montevideo': 'UY',
  'Europe/Paris': 'FR',
  'Europe/Brussels': 'BE',
  'Europe/Luxembourg': 'LU',
  'Europe/Berlin': 'DE',
  'Europe/Munich': 'DE',
  'Europe/Vienna': 'AT',
  'Europe/Zurich': 'CH',
  'America/Sao_Paulo': 'BR',
  'America/Fortaleza': 'BR',
  'America/Recife': 'BR',
  'Europe/Lisbon': 'PT',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'Europe/Warsaw': 'PL',
  'Europe/Istanbul': 'TR',
  'Europe/Moscow': 'RU',
  'Asia/Riyadh': 'SA',
  'Asia/Dubai': 'AE',
  'Africa/Cairo': 'EG',
  'Africa/Casablanca': 'MA',
  'Asia/Kuwait': 'KW',
  'Asia/Qatar': 'QA',
  'Asia/Shanghai': 'CN',
  'Asia/Taipei': 'TW',
  'Asia/Hong_Kong': 'HK',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
};

export function isSupportedLanguage(code?: string | null): code is SupportedLanguage {
  if (!code) return false;
  return LANGUAGE_OPTIONS.some((l) => l.code === code.toLowerCase());
}

export function getLanguageOption(code: SupportedLanguage): LanguageOption {
  return LANGUAGE_OPTIONS.find((l) => l.code === code) || LANGUAGE_OPTIONS[0];
}

export function detectBrowserLanguage(): SupportedLanguage | null {
  if (typeof navigator === 'undefined') return null;
  const candidates = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language,
  ].filter(Boolean);

  for (const tag of candidates) {
    const base = tag.split('-')[0].toLowerCase();
    if (isSupportedLanguage(base)) {
      return base;
    }
    // Check region subtag (e.g., es-MX, fr-CA, pt-BR)
    const parts = tag.split('-');
    if (parts.length > 1) {
      const region = parts[1].toUpperCase();
      if (COUNTRY_TO_LANGUAGE[region]) {
        return COUNTRY_TO_LANGUAGE[region];
      }
    }
  }
  return null;
}

export function detectCountryFromTimezone(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_COUNTRY[tz]) {
      return TIMEZONE_TO_COUNTRY[tz];
    }
  } catch {
    // Ignore Intl errors
  }
  return null;
}
