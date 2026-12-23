export interface CardRequirementRule {
  brandKey: string;
  displayName: string;
  minLength: number;
  maxLength: number;
  exactLengths?: number[];
  numericOnly?: boolean;
  requiredPrefixes?: string[];
  codeRuleSummary: string;
  pinRequired: boolean;
  pinMinLength?: number;
  pinMaxLength?: number;
  pinNumericOnly?: boolean;
  pinLabel?: string;
  cvvRequired: boolean;
  cvvMinLength?: number;
  cvvMaxLength?: number;
  expiryRequired: boolean;
}

export interface CardValidationCheckResult {
  valid: boolean;
  normalizedCode: string;
  rule: CardRequirementRule;
  errors: {
    code?: string;
    pin?: string;
    cvv?: string;
    expiry?: string;
  };
  firstError?: string;
}

const BRAND_RULES: Record<string, CardRequirementRule> = {
  apple: {
    brandKey: 'apple',
    displayName: 'Apple',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    requiredPrefixes: ['X'],
    codeRuleSummary: '16 characters starting with X',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  'american-express': {
    brandKey: 'american-express',
    displayName: 'American Express',
    minLength: 15,
    maxLength: 15,
    exactLengths: [15],
    numericOnly: true,
    requiredPrefixes: ['34', '37'],
    codeRuleSummary: '15 digits starting with 34 or 37',
    pinRequired: true,
    pinMinLength: 4,
    pinMaxLength: 4,
    pinNumericOnly: true,
    pinLabel: 'PIN',
    cvvRequired: true,
    cvvMinLength: 3,
    cvvMaxLength: 4,
    expiryRequired: true,
  },
  sephora: {
    brandKey: 'sephora',
    displayName: 'Sephora',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    numericOnly: true,
    codeRuleSummary: '16 numeric digits',
    pinRequired: true,
    pinMinLength: 8,
    pinMaxLength: 8,
    pinNumericOnly: true,
    pinLabel: 'PIN',
    cvvRequired: false,
    expiryRequired: false,
  },
  steam: {
    brandKey: 'steam',
    displayName: 'Steam',
    minLength: 15,
    maxLength: 15,
    exactLengths: [15],
    codeRuleSummary: '15 alphanumeric characters (5x5x5)',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  visa: {
    brandKey: 'visa',
    displayName: 'Visa Prepaid Card',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    numericOnly: true,
    requiredPrefixes: ['4'],
    codeRuleSummary: '16 digits starting with 4',
    pinRequired: false,
    cvvRequired: true,
    cvvMinLength: 3,
    cvvMaxLength: 3,
    expiryRequired: true,
  },
  'visa-vanilla': {
    brandKey: 'visa-vanilla',
    displayName: 'Visa Vanilla',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    numericOnly: true,
    requiredPrefixes: ['4'],
    codeRuleSummary: '16 digits starting with 4',
    pinRequired: false,
    cvvRequired: true,
    cvvMinLength: 3,
    cvvMaxLength: 3,
    expiryRequired: true,
  },
  mastercard: {
    brandKey: 'mastercard',
    displayName: 'Mastercard',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    numericOnly: true,
    requiredPrefixes: ['5', '2'],
    codeRuleSummary: '16 digits starting with 5 or 2',
    pinRequired: false,
    cvvRequired: true,
    cvvMinLength: 3,
    cvvMaxLength: 3,
    expiryRequired: true,
  },
  ebay: {
    brandKey: 'ebay',
    displayName: 'eBay',
    minLength: 13,
    maxLength: 13,
    exactLengths: [13],
    codeRuleSummary: '13 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  amazon: {
    brandKey: 'amazon',
    displayName: 'Amazon',
    minLength: 14,
    maxLength: 15,
    exactLengths: [14, 15],
    codeRuleSummary: '14 or 15 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  playstation: {
    brandKey: 'playstation',
    displayName: 'PlayStation',
    minLength: 10,
    maxLength: 12,
    exactLengths: [10, 12],
    codeRuleSummary: '10 or 12 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  macys: {
    brandKey: 'macys',
    displayName: "Macy's",
    minLength: 12,
    maxLength: 16,
    numericOnly: true,
    codeRuleSummary: '12 to 16 numeric digits',
    pinRequired: true,
    pinMinLength: 4,
    pinMaxLength: 4,
    pinNumericOnly: true,
    pinLabel: 'PIN',
    cvvRequired: false,
    expiryRequired: false,
  },
  nordstrom: {
    brandKey: 'nordstrom',
    displayName: 'Nordstrom',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    numericOnly: true,
    codeRuleSummary: '16 numeric digits',
    pinRequired: true,
    pinMinLength: 4,
    pinMaxLength: 4,
    pinNumericOnly: true,
    pinLabel: 'Access Number / PIN',
    cvvRequired: false,
    expiryRequired: false,
  },
  'razer-gold': {
    brandKey: 'razer-gold',
    displayName: 'Razer Gold',
    minLength: 14,
    maxLength: 14,
    exactLengths: [14],
    codeRuleSummary: '14 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  'foot-locker': {
    brandKey: 'foot-locker',
    displayName: 'Foot Locker',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    codeRuleSummary: '16 characters',
    pinRequired: true,
    pinMinLength: 8,
    pinMaxLength: 8,
    pinNumericOnly: true,
    pinLabel: 'PIN',
    cvvRequired: false,
    expiryRequired: false,
  },
  xbox: {
    brandKey: 'xbox',
    displayName: 'Xbox',
    minLength: 25,
    maxLength: 25,
    exactLengths: [25],
    codeRuleSummary: '25 alphanumeric characters (5x5)',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  'google-play': {
    brandKey: 'google-play',
    displayName: 'Google Play',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    codeRuleSummary: '16 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  doordash: {
    brandKey: 'doordash',
    displayName: 'DoorDash',
    minLength: 11,
    maxLength: 16,
    codeRuleSummary: '11 to 16 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  target: {
    brandKey: 'target',
    displayName: 'Target',
    minLength: 15,
    maxLength: 15,
    exactLengths: [15],
    numericOnly: true,
    requiredPrefixes: ['0'],
    codeRuleSummary: '15 numeric digits starting with 0',
    pinRequired: true,
    pinMinLength: 8,
    pinMaxLength: 8,
    pinNumericOnly: true,
    pinLabel: 'Access Number / PIN',
    cvvRequired: false,
    expiryRequired: false,
  },
  nike: {
    brandKey: 'nike',
    displayName: 'Nike',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    numericOnly: true,
    codeRuleSummary: '16 numeric digits',
    pinRequired: true,
    pinMinLength: 6,
    pinMaxLength: 6,
    pinNumericOnly: true,
    pinLabel: 'PIN',
    cvvRequired: false,
    expiryRequired: false,
  },
  starbucks: {
    brandKey: 'starbucks',
    displayName: 'Starbucks',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    numericOnly: true,
    requiredPrefixes: ['608'],
    codeRuleSummary: '16 digits starting with 608',
    pinRequired: true,
    pinMinLength: 8,
    pinMaxLength: 8,
    pinNumericOnly: true,
    pinLabel: 'Security Code (CSC / PIN)',
    cvvRequired: false,
    expiryRequired: false,
  },
  netflix: {
    brandKey: 'netflix',
    displayName: 'Netflix',
    minLength: 11,
    maxLength: 11,
    exactLengths: [11],
    numericOnly: true,
    codeRuleSummary: '11 numeric digits',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  spotify: {
    brandKey: 'spotify',
    displayName: 'Spotify',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    codeRuleSummary: '16 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  airbnb: {
    brandKey: 'airbnb',
    displayName: 'Airbnb',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    codeRuleSummary: '16 alphanumeric characters',
    pinRequired: true,
    pinMinLength: 4,
    pinMaxLength: 6,
    pinNumericOnly: true,
    pinLabel: 'PIN',
    cvvRequired: false,
    expiryRequired: false,
  },
  'uber-eats': {
    brandKey: 'uber-eats',
    displayName: 'Uber Eats',
    minLength: 16,
    maxLength: 16,
    exactLengths: [16],
    codeRuleSummary: '16 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
  roblox: {
    brandKey: 'roblox',
    displayName: 'Roblox',
    minLength: 10,
    maxLength: 16,
    codeRuleSummary: '10 to 16 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  },
};

const BRAND_ALIASES: Record<string, string> = {
  apple: 'apple',
  'apple gift card': 'apple',
  itunes: 'apple',
  'itunes gift card': 'apple',
  'american-express': 'american-express',
  'american express': 'american-express',
  amex: 'american-express',
  'amex gift card': 'american-express',
  sephora: 'sephora',
  steam: 'steam',
  'steam wallet': 'steam',
  visa: 'visa',
  'visa-gift': 'visa',
  'visa gift': 'visa',
  'visa gift card': 'visa',
  'visa prepaid': 'visa',
  'visa prepaid card': 'visa',
  'visa-vanilla': 'visa-vanilla',
  'visa vanilla': 'visa-vanilla',
  'vanilla visa': 'visa-vanilla',
  mastercard: 'mastercard',
  'mastercard gift card': 'mastercard',
  ebay: 'ebay',
  amazon: 'amazon',
  'amazon gift card': 'amazon',
  playstation: 'playstation',
  'playstation store': 'playstation',
  psn: 'playstation',
  macys: 'macys',
  "macy's": 'macys',
  nordstrom: 'nordstrom',
  'razer-gold': 'razer-gold',
  'razer gold': 'razer-gold',
  'foot-locker': 'foot-locker',
  'foot locker': 'foot-locker',
  xbox: 'xbox',
  'xbox live': 'xbox',
  'google-play': 'google-play',
  'google play': 'google-play',
  doordash: 'doordash',
  target: 'target',
  'target giftcard': 'target',
  nike: 'nike',
  starbucks: 'starbucks',
  netflix: 'netflix',
  spotify: 'spotify',
  airbnb: 'airbnb',
  'uber-eats': 'uber-eats',
  'uber eats': 'uber-eats',
  roblox: 'roblox',
};

export function isBuiltInBrandRule(brandIdOrName: string): boolean {
  const raw = (brandIdOrName || '').trim();
  const normalized = raw.toLowerCase();
  const slugCandidate = normalized.replace(/['’]/g, '').replace(/\s+/g, '-');
  const mappedKey =
    BRAND_ALIASES[normalized] ||
    BRAND_ALIASES[slugCandidate] ||
    (BRAND_RULES[normalized] ? normalized : BRAND_RULES[slugCandidate] ? slugCandidate : '');
  return Boolean(mappedKey && BRAND_RULES[mappedKey]);
}

export function resolveCardRequirementRule(
  brandIdOrName: string,
  isCustomBrand: boolean = false
): CardRequirementRule {
  const raw = (brandIdOrName || '').trim();
  const normalized = raw.toLowerCase();
  const slugCandidate = normalized.replace(/['’]/g, '').replace(/\s+/g, '-');
  const mappedKey =
    BRAND_ALIASES[normalized] ||
    BRAND_ALIASES[slugCandidate] ||
    (BRAND_RULES[normalized] ? normalized : BRAND_RULES[slugCandidate] ? slugCandidate : '');

  if (mappedKey && BRAND_RULES[mappedKey]) {
    return BRAND_RULES[mappedKey];
  }

  return {
    brandKey: isCustomBrand ? 'custom' : slugCandidate || 'generic',
    displayName: raw || 'Gift Card',
    minLength: isCustomBrand ? 4 : 8,
    maxLength: 36,
    codeRuleSummary: isCustomBrand ? '4 to 36 characters' : '8 to 36 alphanumeric characters',
    pinRequired: false,
    cvvRequired: false,
    expiryRequired: false,
  };
}

export function normalizeCardCodeInput(code: string): string {
  return (code || '').replace(/[\s-]+/g, '').toUpperCase();
}

export function validateBrandCardRequirements(params: {
  brandIdOrName: string;
  isCustomBrand?: boolean;
  cardCode?: string | null;
  pin?: string | null;
  cvv?: string | null;
  expiryDate?: string | null;
  hasImages?: boolean;
}): CardValidationCheckResult {
  const {
    brandIdOrName,
    isCustomBrand = false,
    cardCode,
    pin,
    cvv,
    expiryDate,
    hasImages = false,
  } = params;

  const rule = resolveCardRequirementRule(brandIdOrName, isCustomBrand);
  const errors: CardValidationCheckResult['errors'] = {};
  const rawCode = (cardCode || '').trim();
  const cleanCode = normalizeCardCodeInput(rawCode);
  const cleanPin = (pin || '').replace(/[\s-]+/g, '').toUpperCase();
  const cleanCvv = (cvv || '').replace(/\s+/g, '');

  // Photo-only submissions (no typed code) are allowed when card photos are attached
  const isPhotoOnly = !rawCode && hasImages;

  if (!isPhotoOnly) {
    if (!rawCode) {
      errors.code = `Please enter the ${rule.displayName} code (${rule.codeRuleSummary}) or attach card photos.`;
    } else if (!isCustomBrand && /[^A-Z0-9\s-]/.test(rawCode.toUpperCase())) {
      errors.code = `${rule.displayName} code can only contain letters, numbers, spaces, or dashes.`;
    } else if (rule.numericOnly && !/^\d+$/.test(cleanCode)) {
      errors.code = `${rule.displayName} card number must contain numbers only (${rule.codeRuleSummary}).`;
    } else if (!isCustomBrand && !/^[A-Z0-9]+$/.test(cleanCode)) {
      errors.code = `${rule.displayName} code must contain only valid letters and numbers.`;
    } else {
      if (rule.requiredPrefixes && rule.requiredPrefixes.length > 0) {
        const matchesPrefix = rule.requiredPrefixes.some((p) => cleanCode.startsWith(p));
        if (!matchesPrefix) {
          const prefixLabel = rule.requiredPrefixes.map((p) => `"${p}"`).join(' or ');
          errors.code = `${rule.displayName} code must start with ${prefixLabel} (${rule.codeRuleSummary}).`;
        }
      }

      if (!errors.code) {
        if (rule.exactLengths && rule.exactLengths.length > 0) {
          if (!rule.exactLengths.includes(cleanCode.length)) {
            const expectedLabel = rule.exactLengths.join(' or ');
            errors.code = `${rule.displayName} code is incomplete: expected ${expectedLabel} characters (${cleanCode.length}/${rule.exactLengths[rule.exactLengths.length - 1]} entered).`;
          }
        } else if (cleanCode.length < rule.minLength || cleanCode.length > rule.maxLength) {
          errors.code = `${rule.displayName} code must be ${rule.minLength} to ${rule.maxLength} characters (${cleanCode.length} entered).`;
        }
      }
    }
  }

  // PIN validation: required when rule.pinRequired && !hasImages, and always validated if typed
  const shouldCheckPin = (rule.pinRequired && !hasImages) || cleanPin.length > 0;
  if (shouldCheckPin) {
    if (!cleanPin) {
      errors.pin = `Please enter the required ${rule.pinLabel || 'PIN'} (${
        rule.pinMinLength === rule.pinMaxLength
          ? `${rule.pinMinLength} digits`
          : `${rule.pinMinLength}-${rule.pinMaxLength} digits`
      }).`;
    } else if (rule.pinNumericOnly && !/^\d+$/.test(cleanPin)) {
      errors.pin = `${rule.displayName} ${rule.pinLabel || 'PIN'} must be numeric digits only.`;
    } else if (
      rule.pinMinLength &&
      rule.pinMaxLength &&
      (cleanPin.length < rule.pinMinLength || cleanPin.length > rule.pinMaxLength)
    ) {
      const expectedPin =
        rule.pinMinLength === rule.pinMaxLength
          ? `${rule.pinMinLength}`
          : `${rule.pinMinLength}-${rule.pinMaxLength}`;
      errors.pin = `${rule.displayName} ${rule.pinLabel || 'PIN'} must be ${expectedPin} ${
        rule.pinNumericOnly ? 'digits' : 'characters'
      } (${cleanPin.length} entered).`;
    }
  }

  // CVV validation: required when rule.cvvRequired && !hasImages, and always validated if typed
  const shouldCheckCvv = (rule.cvvRequired && !hasImages) || cleanCvv.length > 0;
  if (shouldCheckCvv) {
    const minCvv = rule.cvvMinLength ?? 3;
    const maxCvv = rule.cvvMaxLength ?? 4;
    if (!cleanCvv) {
      errors.cvv = `Please enter the ${minCvv === maxCvv ? `${minCvv}-digit` : `${minCvv}-${maxCvv}-digit`} CVV security code.`;
    } else if (!/^\d+$/.test(cleanCvv)) {
      errors.cvv = 'CVV security code must contain digits only.';
    } else if (cleanCvv.length < minCvv || cleanCvv.length > maxCvv) {
      errors.cvv = `CVV must be ${minCvv === maxCvv ? `${minCvv} digits` : `${minCvv} to ${maxCvv} digits`} (${cleanCvv.length} entered).`;
    }
  }

  // Expiry validation when required and no photo fallback
  if (rule.expiryRequired && !hasImages) {
    const exp = (expiryDate || '').trim();
    if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(exp)) {
      errors.expiry = `Please select a valid expiration date for your ${rule.displayName} card.`;
    }
  }

  const firstError = errors.code || errors.pin || errors.cvv || errors.expiry;
  return {
    valid: !firstError,
    normalizedCode: cleanCode,
    rule,
    errors,
    firstError,
  };
}
