import { Router, Request, Response } from 'express';

const router = Router();

const COUNTRY_TO_LANGUAGE: Record<string, string> = {
  // Spanish
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', VE: 'es',
  EC: 'es', GT: 'es', CU: 'es', BO: 'es', DO: 'es', HN: 'es', PY: 'es',
  SV: 'es', NI: 'es', CR: 'es', PA: 'es', UY: 'es', GQ: 'es', PR: 'es',
  // French
  FR: 'fr', MC: 'fr', LU: 'fr', SN: 'fr', CI: 'fr', CM: 'fr', ML: 'fr',
  NE: 'fr', BF: 'fr', TG: 'fr', BJ: 'fr', GA: 'fr', CG: 'fr', CD: 'fr',
  HT: 'fr', MG: 'fr', RE: 'fr', GP: 'fr', MQ: 'fr',
  // German
  DE: 'de', AT: 'de', LI: 'de',
  // Portuguese
  BR: 'pt', PT: 'pt', AO: 'pt', MZ: 'pt', CV: 'pt', GW: 'pt', TL: 'pt',
  // Italian
  IT: 'it', SM: 'it', VA: 'it',
  // Dutch
  NL: 'nl', SR: 'nl', AW: 'nl', CW: 'nl',
  // Polish
  PL: 'pl',
  // Turkish
  TR: 'tr',
  // Russian
  RU: 'ru', BY: 'ru', KZ: 'ru', KG: 'ru',
  // Arabic
  SA: 'ar', AE: 'ar', EG: 'ar', MA: 'ar', DZ: 'ar', TN: 'ar', LY: 'ar',
  KW: 'ar', QA: 'ar', BH: 'ar', OM: 'ar', JO: 'ar', LB: 'ar', IQ: 'ar',
  YE: 'ar', SY: 'ar', SD: 'ar', PS: 'ar',
  // Chinese
  CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh',
  // Japanese
  JP: 'ja',
  // Korean
  KR: 'ko',
  // Multilingual countries defaults
  BE: 'fr', CH: 'de',
  // English
  US: 'en', GB: 'en', CA: 'en', AU: 'en', NZ: 'en', IE: 'en', SG: 'en',
  ZA: 'en', NG: 'en', KE: 'en', GH: 'en', PH: 'en', IN: 'en', MY: 'en',
};

const SUPPORTED_LANGS = new Set([
  'en', 'es', 'fr', 'de', 'pt', 'it', 'nl', 'pl', 'tr', 'ru', 'ar', 'zh', 'ja', 'ko',
]);

function parseAcceptLanguage(headerValue?: string): string | null {
  if (!headerValue) return null;
  const parts = headerValue
    .split(',')
    .map((part) => {
      const [langTag, qPart] = part.trim().split(';');
      const q = qPart && qPart.startsWith('q=') ? parseFloat(qPart.slice(2)) : 1.0;
      const base = langTag.split('-')[0].toLowerCase();
      return { base, q: isNaN(q) ? 0 : q };
    })
    .filter((entry) => SUPPORTED_LANGS.has(entry.base))
    .sort((a, b) => b.q - a.q);

  return parts.length > 0 ? parts[0].base : null;
}

function extractCountryFromHeaders(req: Request): string | null {
  const headerNames = [
    'cf-ipcountry',
    'x-appengine-country',
    'x-vercel-ip-country',
    'cloudfront-viewer-country',
    'x-country-code',
    'fly-country',
  ];

  for (const name of headerNames) {
    const raw = req.headers[name];
    if (typeof raw === 'string') {
      const code = raw.trim().toUpperCase();
      if (code.length === 2 && code !== 'XX' && code !== 'T1') {
        return code;
      }
    }
  }
  return null;
}

/**
 * GET /api/locale
 * Detects visitor country code from edge/proxy headers and preferred language from Accept-Language.
 */
router.get('/', (req: Request, res: Response) => {
  const countryCode = extractCountryFromHeaders(req);
  const acceptLang = typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : '';
  const headerLang = parseAcceptLanguage(acceptLang);

  let detectedLanguage = 'en';
  let source: 'country' | 'accept-language' | 'default' = 'default';

  if (countryCode && COUNTRY_TO_LANGUAGE[countryCode]) {
    detectedLanguage = COUNTRY_TO_LANGUAGE[countryCode];
    source = 'country';
  } else if (headerLang) {
    detectedLanguage = headerLang;
    source = 'accept-language';
  }

  res.json({
    success: true,
    data: {
      countryCode,
      language: detectedLanguage,
      source,
      acceptLanguage: headerLang,
      supportedLanguages: Array.from(SUPPORTED_LANGS),
    },
  });
});

export default router;
