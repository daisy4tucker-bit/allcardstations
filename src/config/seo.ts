/**
 * Centralized Site-Wide SEO Configuration
 * AllCardStatus - Digital Gift Card Marketplace & Validation Platform
 */

export interface SEOConfig {
  brandName: string;
  legalName: string;
  domain: string;
  baseUrl: string;
  tagline: string;
  defaultTitle: string;
  titleTemplate: string;
  defaultDescription: string;
  mainKeyword: string;
  secondaryKeywords: string[];
  targetAudience: string;
  marketLocation: string;
  businessDescription: string;
  contactEmail: string;
  defaultOgImage: string;
  twitterHandle: string;
  verification: {
    googleSearchConsole: string;
    googleAnalyticsId: string;
  };
  socialLinks: {
    twitter?: string;
    trustpilot?: string;
    github?: string;
    discord?: string;
    telegram?: string;
  };
  organizationSchema: {
    '@context': string;
    '@type': string;
    name: string;
    legalName: string;
    url: string;
    logo: string;
    image?: string;
    description: string;
    foundingDate: string;
    knowsAbout?: string[];
    sameAs: string[];
    contactPoint: {
      '@type': string;
      contactType: string;
      email: string;
      availableLanguage: string[];
    };
  };
}

export const SEO_CONFIG: SEOConfig = {
  brandName: 'AllCardStatus',
  legalName: 'AllCardStatus Global Digital Exchange Ltd.',
  domain: 'allcardstatus.com',
  baseUrl: 'https://allcardstatus.com',
  tagline: 'Buy, Swap & Check Gift Card Status Instantly',
  defaultTitle: 'AllCardStatus – Buy, Swap & Check Gift Card Status',
  titleTemplate: '%s | AllCardStatus',
  defaultDescription:
    'Buy digital gift cards, swap gift cards for another brand, or check gift card balance & status for Apple, Steam, Amazon & Visa with instant delivery.',
  mainKeyword: 'Buy, Swap & Check Gift Card Status – Digital Gift Card Exchange',
  secondaryKeywords: [
    'swap gift card',
    'swap card',
    'exchange gift card online',
    'trade gift card for another brand',
    'gift card swap platform',
    'check gift card status',
    'gift card balance checker',
    'verify gift card pin',
    'buy digital gift cards online',
    'instant gift card delivery',
    'apple gift card balance check',
    'steam gift card online',
    'amazon gift card digital',
    'visa vanilla balance check',
    'razer gold gift card',
  ],
  targetAudience:
    'Global consumers, gamers, digital shoppers, and businesses seeking fast and secure electronic gift card purchases, card-to-card brand swaps, and authenticity validation.',
  marketLocation: 'Global / International (US, UK, EU, CA, AU, Worldwide)',
  businessDescription:
    'AllCardStatus is an independent digital gift card marketplace, card swap exchange, and multi-brand validation platform for retail and gaming e-gift vouchers (Apple, Steam, Amazon, Xbox, PlayStation) delivering authenticated electronic codes with bank-grade encryption and instant email fulfillment. AllCardStatus is not a government agency, voter registration portal, or banking entity, and is not affiliated with or connected to prepaidcardstatus.',
  contactEmail: 'support@allcardstatus.com',
  defaultOgImage: 'https://allcardstatus.com/og-image.png',
  twitterHandle: '@allcardstatus',
  verification: {
    // Easily configure via .env (VITE_GOOGLE_SITE_VERIFICATION & VITE_GA_MEASUREMENT_ID)
    googleSearchConsole: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_SITE_VERIFICATION) || '',
    googleAnalyticsId: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GA_MEASUREMENT_ID) || '',
  },
  socialLinks: {
    twitter: 'https://twitter.com/allcardstatus',
    trustpilot: 'https://www.trustpilot.com/review/allcardstatus.com',
  },
  organizationSchema: {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'AllCardStatus',
    legalName: 'AllCardStatus Global Digital Exchange Ltd.',
    url: 'https://allcardstatus.com',
    logo: 'https://allcardstatus.com/favicon-512x512.png',
    image: 'https://allcardstatus.com/favicon-512x512.png',
    description:
      'Independent digital gift card marketplace, gift card swap exchange, and validation platform for retail and entertainment e-gift vouchers (Apple, Steam, Amazon, PlayStation, Xbox).',
    foundingDate: '2024',
    knowsAbout: [
      'Digital Gift Cards',
      'Swap Gift Cards',
      'Gift Card Exchange',
      'Trade Gift Card for Another Brand',
      'Gift Card Balance Checker',
      'Gift Card Status Validation',
      'Retail e-Gift Vouchers',
      'Gaming Gift Cards',
      'Steam Wallet Cards',
      'Apple Gift Cards',
      'PlayStation Network Cards',
      'Xbox Live Cards',
      'Amazon Gift Cards'
    ],
    sameAs: [
      'https://twitter.com/allcardstatus',
      'https://www.trustpilot.com/review/allcardstatus.com'
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'support@allcardstatus.com',
      availableLanguage: ['English', 'Spanish', 'French', 'German'],
    },
  },
};

/**
 * Helper to build clean canonical URLs
 * Consolidates www.allcardstatus.com -> https://allcardstatus.com on production,
 * and uses dynamic window.location.origin on preview/staging origins.
 */
export function getCanonicalUrl(path: string = ''): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const noParams = cleanPath.split('?')[0].split('#')[0];
  const normalizedPath = noParams === '/' ? '/' : noParams.replace(/\/+$/, '');

  let origin = SEO_CONFIG.baseUrl;
  if (typeof window !== 'undefined' && window.location?.origin) {
    const host = window.location.hostname.toLowerCase();
    if (host === 'allcardstatus.com' || host === 'www.allcardstatus.com') {
      origin = SEO_CONFIG.baseUrl;
    } else {
      origin = window.location.origin;
    }
  }

  return normalizedPath === '/' ? `${origin}/` : `${origin}${normalizedPath}`;
}

/**
 * Helper to build clean page titles (targeting 30–60 chars)
 */
export function formatPageTitle(pageTitle?: string): string {
  if (!pageTitle || pageTitle === SEO_CONFIG.defaultTitle) {
    return SEO_CONFIG.defaultTitle;
  }
  if (pageTitle.includes('AllCardStatus')) {
    return pageTitle;
  }
  return `${pageTitle} | ${SEO_CONFIG.brandName}`;
}
