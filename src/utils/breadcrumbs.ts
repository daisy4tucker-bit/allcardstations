import { BreadcrumbItem } from '../types/giftCard';
import { GIFT_CARDS } from '../data/brands';

const SEGMENT_LABELS: Record<string, string> = {
  'gift-cards': 'Gift Cards',
  'validate': 'Card Validator',
  'verify': 'Card Validator',
  'how-it-works': 'How It Works',
  'about': 'About Us',
  'faq': 'FAQ',
  'contact': 'Contact Support',
  'dashboard': 'Account Dashboard',
  'checkout': 'Secure Checkout',
  'admin': 'Admin Console',
  'system-test': 'System Diagnostics',
  'admin-system-test': 'System Diagnostics',
  'legal': 'Legal Center',
  'privacy': 'Privacy Policy',
  'terms': 'Terms of Service',
  'security': 'Security & Encryption',
  'compliance': 'Compliance & Anti-Fraud',
  'sitemap': 'Directory Sitemap',
  'signin': 'Sign In',
  'signup': 'Sign Up',
};

const DASHBOARD_TAB_LABELS: Record<string, string> = {
  profile: 'My Profile',
  orders: 'Purchase History',
  'purchase-history': 'Purchase History',
  history: 'Purchase History',
  favorites: 'Saved Cards',
  recipients: 'Gift Recipients',
  support: 'Customer Support',
  security: 'Payments & Security',
  'admin-data': 'Admin Data Browser',
  'admin-validation': 'Validation Rules Editor',
  'admin-support': 'Support Desk Console',
  'admin-telemetry': 'System Telemetry',
};

const LEGAL_TAB_LABELS: Record<string, string> = {
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
  security: 'Security & Encryption',
  compliance: 'Compliance & Anti-Fraud',
};

/**
 * Converts a URL slug/segment into a clean human-readable label.
 */
export function formatBreadcrumbSegment(segment: string): string {
  const normalized = decodeURIComponent(segment).trim().toLowerCase();
  if (SEGMENT_LABELS[normalized]) {
    return SEGMENT_LABELS[normalized];
  }

  return normalized
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Resolves a gift card brand by slug, id, or normalized name.
 */
function findBrandByIdentifier(identifier: string) {
  const clean = decodeURIComponent(identifier).trim().toLowerCase();
  if (!clean) return undefined;

  return GIFT_CARDS.find(
    (card) =>
      card.slug?.toLowerCase() === clean ||
      card.id.toLowerCase() === clean ||
      card.id.toLowerCase() === `gc-${clean}` ||
      card.name.toLowerCase() === clean ||
      card.slug?.toLowerCase().replace(/-/g, '') === clean.replace(/-/g, '')
  );
}

/**
 * Dynamically generates a hierarchical BreadcrumbItem[] trail from any URL pathname & query string.
 * Designed to align visual navigation with Schema.org BreadcrumbList SEO hierarchy.
 */
export function resolveBreadcrumbsFromLocation(
  pathname: string,
  search: string = ''
): BreadcrumbItem[] {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  if (cleanPath === '/') {
    return [];
  }

  const segments = cleanPath.split('/').filter(Boolean);
  const searchParams = new URLSearchParams(search);
  const firstSegment = segments[0]?.toLowerCase();

  // 1. Gift Cards Catalog (/gift-cards) & Gift Card Detail (/gift-cards/:slug)
  if (firstSegment === 'gift-cards') {
    if (segments.length === 1) {
      const category = searchParams.get('category');
      const query = searchParams.get('search');

      if (category && category.toLowerCase() !== 'all') {
        return [
          { label: 'Gift Cards', path: '/gift-cards' },
          { label: formatBreadcrumbSegment(category) },
        ];
      }

      if (query && query.trim()) {
        return [
          { label: 'Gift Cards', path: '/gift-cards' },
          { label: `Search: "${query.trim()}"` },
        ];
      }

      return [{ label: 'Gift Cards' }];
    }

    const slug = segments[1];
    const card = findBrandByIdentifier(slug);
    if (card) {
      return [
        { label: 'Gift Cards', path: '/gift-cards' },
        {
          label: card.category,
          path: `/gift-cards?category=${encodeURIComponent(card.category)}`,
        },
        { label: card.name },
      ];
    }

    return [
      { label: 'Gift Cards', path: '/gift-cards' },
      { label: formatBreadcrumbSegment(slug) },
    ];
  }

  // 2. Secure Checkout (/checkout/:slug)
  if (firstSegment === 'checkout') {
    if (segments.length >= 2) {
      const slug = segments[1];
      const card = findBrandByIdentifier(slug);
      if (card) {
        return [
          { label: 'Gift Cards', path: '/gift-cards' },
          { label: card.name, path: `/gift-cards/${card.slug || slug}` },
          { label: 'Secure Checkout' },
        ];
      }
      return [
        { label: 'Gift Cards', path: '/gift-cards' },
        { label: formatBreadcrumbSegment(slug), path: `/gift-cards/${slug}` },
        { label: 'Secure Checkout' },
      ];
    }
    return [{ label: 'Secure Checkout' }];
  }

  // 3. Card Validator (/validate or /verify)
  if (firstSegment === 'validate' || firstSegment === 'verify') {
    const brandParam =
      searchParams.get('card') ||
      searchParams.get('brand') ||
      searchParams.get('id') ||
      searchParams.get('slug');

    if (brandParam) {
      const cleanParam = decodeURIComponent(brandParam).trim().toLowerCase();
      if (cleanParam === 'custom') {
        return [
          { label: 'Card Validator', path: '/validate' },
          { label: 'Custom Gift Card Validation' },
        ];
      }
      const matched = findBrandByIdentifier(cleanParam);
      const brandLabel = matched ? matched.name : formatBreadcrumbSegment(brandParam);
      return [
        { label: 'Card Validator', path: '/validate' },
        { label: `${brandLabel} Validation` },
      ];
    }

    return [{ label: 'Card Validator' }];
  }

  // 4. Account Dashboard (/dashboard?tab=...)
  if (firstSegment === 'dashboard') {
    const tabParam = searchParams.get('tab')?.toLowerCase();
    if (tabParam && tabParam !== 'profile') {
      const tabLabel =
        DASHBOARD_TAB_LABELS[tabParam] || formatBreadcrumbSegment(tabParam);
      return [
        { label: 'Account Dashboard', path: '/dashboard' },
        { label: tabLabel },
      ];
    }
    return [{ label: 'Account Dashboard' }];
  }

  // 5. Admin Routes (/admin, /admin/system-test, /admin-system-test)
  if (firstSegment === 'admin') {
    if (segments.length === 1) {
      return [
        { label: 'Account Dashboard', path: '/dashboard' },
        { label: 'Admin Console' },
      ];
    }
    const subLabel = formatBreadcrumbSegment(segments[1]);
    return [
      { label: 'Account Dashboard', path: '/dashboard' },
      { label: 'Admin Console', path: '/admin' },
      { label: subLabel },
    ];
  }

  if (firstSegment === 'admin-system-test') {
    return [
      { label: 'Account Dashboard', path: '/dashboard' },
      { label: 'Admin Console', path: '/admin' },
      { label: 'System Diagnostics' },
    ];
  }

  // 6. Legal & Compliance Routes (/legal, /privacy, /terms, /security, /compliance)
  if (firstSegment === 'legal') {
    const tabParam = searchParams.get('tab')?.toLowerCase();
    if (tabParam && LEGAL_TAB_LABELS[tabParam] && tabParam !== 'privacy') {
      return [
        { label: 'Legal Center', path: '/legal' },
        { label: LEGAL_TAB_LABELS[tabParam] },
      ];
    }
    return [{ label: 'Legal Center' }];
  }

  if (['privacy', 'terms', 'security', 'compliance'].includes(firstSegment)) {
    return [
      { label: 'Legal Center', path: '/legal' },
      { label: LEGAL_TAB_LABELS[firstSegment] },
    ];
  }

  // 7. Generic fallback for any static or multi-segment dynamic path
  return segments.map((segment, index) => {
    const isLast = index === segments.length - 1;
    const cumulativePath = `/${segments.slice(0, index + 1).join('/')}`;
    return {
      label: formatBreadcrumbSegment(segment),
      path: isLast ? undefined : cumulativePath,
    };
  });
}
