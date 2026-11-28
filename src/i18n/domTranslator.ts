import { SupportedLanguage } from './languages';
import { getPhraseLookupMap } from './translations';

interface TextNodeState {
  original: string;
  lastApplied: string;
}

interface AttrState {
  placeholder?: string;
  title?: string;
  'aria-label'?: string;
}

const textNodeStore = new WeakMap<Text, TextNodeState>();
const attrStore = new WeakMap<Element, AttrState>();

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'CODE',
  'PRE',
  'SVG',
  'MATH',
  'OPTION',
]);

const TRANSLATABLE_ATTRS: Array<keyof AttrState> = ['placeholder', 'title', 'aria-label'];

function shouldSkipElement(el: Element | null): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (SKIP_TAGS.has(curr.tagName)) return true;
    if (
      curr.getAttribute('data-no-translate') === 'true' ||
      curr.getAttribute('translate') === 'no'
    ) {
      return true;
    }
    curr = curr.parentElement;
  }
  return false;
}

/**
 * Translates a single phrase string using the cached lookup map plus common dynamic patterns.
 */
export function translateDynamicString(
  raw: string,
  lang: SupportedLanguage,
  lookup: Map<string, string>
): string | null {
  if (lang === 'en') return null;

  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 2) return null;

  // Skip pure numbers, currency amounts, URLs, emails, and codes
  if (/^[\d\s.,+\-/$€£¥%()#:•]+$/.test(trimmed)) return null;
  if (/^(https?:\/\/|mailto:|@)/i.test(trimmed)) return null;

  const exact = lookup.get(trimmed) ?? lookup.get(trimmed.toLowerCase());
  if (exact) return exact;

  // Common dynamic pattern: "From $25"
  const fromMatch = trimmed.match(/^From\s+(.+)$/i);
  if (fromMatch) {
    const prefixMap: Record<SupportedLanguage, string> = {
      en: 'From',
      es: 'Desde',
      fr: 'À partir de',
      de: 'Ab',
      pt: 'A partir de',
      it: 'Da',
      nl: 'Vanaf',
      pl: 'Od',
      tr: 'Başlangıç',
      ru: 'От',
      ar: 'بدءاً من',
      zh: '起价',
      ja: '最低',
      ko: '최저',
    };
    return `${prefixMap[lang]} ${fromMatch[1]}`;
  }

  // Common dynamic pattern: "+123 today"
  const todayMatch = trimmed.match(/^\+?(\d[\d,]*)\s+today$/i);
  if (todayMatch) {
    const wordMap: Record<SupportedLanguage, string> = {
      en: 'today',
      es: 'hoy',
      fr: 'aujourd’hui',
      de: 'heute',
      pt: 'hoje',
      it: 'oggi',
      nl: 'vandaag',
      pl: 'dzisiaj',
      tr: 'bugün',
      ru: 'сегодня',
      ar: 'اليوم',
      zh: '今日',
      ja: '本日',
      ko: '오늘',
    };
    return `+${todayMatch[1]} ${wordMap[lang]}`;
  }

  // Common dynamic pattern: "Explore Full Gift Card Catalog (50 Available)"
  const catalogMatch = trimmed.match(/^Explore Full Gift Card Catalog\s*\((\d+)\s+Available\)$/i);
  if (catalogMatch) {
    const base = lookup.get('Explore Full Gift Card Catalog') || trimmed;
    const availMap: Record<SupportedLanguage, string> = {
      en: 'Available',
      es: 'Disponibles',
      fr: 'Disponibles',
      de: 'Verfügbar',
      pt: 'Disponíveis',
      it: 'Disponibili',
      nl: 'Beschikbaar',
      pl: 'Dostępnych',
      tr: 'Mevcut',
      ru: 'Доступно',
      ar: 'متاح',
      zh: '张可用',
      ja: '種類利用可能',
      ko: '개 이용 가능',
    };
    return `${base} (${catalogMatch[1]} ${availMap[lang]})`;
  }

  return null;
}

function processTextNode(node: Text, lang: SupportedLanguage, lookup: Map<string, string>) {
  const currentVal = node.nodeValue;
  if (currentVal == null || !currentVal.trim()) return;

  if (shouldSkipElement(node.parentElement)) return;

  let state = textNodeStore.get(node);
  if (!state) {
    state = { original: currentVal, lastApplied: currentVal };
    textNodeStore.set(node, state);
  } else if (currentVal !== state.lastApplied) {
    // React or script updated the underlying text content — adopt the new text as original
    state.original = currentVal;
    state.lastApplied = currentVal;
  }

  if (lang === 'en') {
    if (node.nodeValue !== state.original) {
      node.nodeValue = state.original;
      state.lastApplied = state.original;
    }
    return;
  }

  const translated = translateDynamicString(state.original, lang, lookup);
  if (!translated) return;

  // Preserve leading and trailing whitespace so inline spacing isn't broken
  const leadingMatch = state.original.match(/^\s*/);
  const trailingMatch = state.original.match(/\s*$/);
  const leading = leadingMatch ? leadingMatch[0] : '';
  const trailing = trailingMatch ? trailingMatch[0] : '';
  const nextVal = `${leading}${translated}${trailing}`;

  if (node.nodeValue !== nextVal) {
    node.nodeValue = nextVal;
    state.lastApplied = nextVal;
  }
}

function processElementAttributes(
  el: Element,
  lang: SupportedLanguage,
  lookup: Map<string, string>
) {
  if (shouldSkipElement(el)) return;

  let saved = attrStore.get(el);

  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val) continue;

    if (!saved) {
      saved = {};
      attrStore.set(el, saved);
    }

    if (saved[attr] === undefined) {
      saved[attr] = val;
    }

    if (lang === 'en') {
      if (saved[attr] && val !== saved[attr]) {
        el.setAttribute(attr, saved[attr]!);
      }
      continue;
    }

    const translated = translateDynamicString(saved[attr]!, lang, lookup);
    if (translated && val !== translated) {
      el.setAttribute(attr, translated);
    }
  }
}

/**
 * Applies React-safe in-place text & attribute translations inside `root`.
 * Never adds or removes DOM nodes, preventing React reconciliation errors.
 */
export function applyDomTranslation(root: HTMLElement | null, lang: SupportedLanguage): void {
  if (!root || typeof document === 'undefined') return;
  const lookup = getPhraseLookupMap(lang);

  // Process text nodes
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let current: Node | null = walker.nextNode();
  while (current) {
    processTextNode(current as Text, lang, lookup);
    current = walker.nextNode();
  }

  // Process attributes (placeholder, title, aria-label)
  const attrElements = root.querySelectorAll('[placeholder], [title], [aria-label]');
  attrElements.forEach((el) => processElementAttributes(el, lang, lookup));
}

/**
 * Starts a debounced MutationObserver that keeps newly mounted routes/components
 * translated without breaking React's virtual DOM tree.
 */
export function startDomTranslationObserver(
  root: HTMLElement | null,
  getLang: () => SupportedLanguage
): () => void {
  if (!root || typeof MutationObserver === 'undefined') {
    return () => {};
  }

  let rafId: number | null = null;
  let isApplying = false;

  const scheduleApply = () => {
    if (isApplying) return;
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = null;
      const lang = getLang();
      if (lang === 'en') return;
      isApplying = true;
      try {
        applyDomTranslation(root, lang);
      } finally {
        isApplying = false;
      }
    });
  };

  const observer = new MutationObserver((mutations) => {
    if (isApplying || getLang() === 'en') return;
    let hasRelevantChange = false;
    for (const m of mutations) {
      if (m.type === 'childList' && m.addedNodes.length > 0) {
        hasRelevantChange = true;
        break;
      }
      if (m.type === 'characterData') {
        const textNode = m.target as Text;
        const state = textNodeStore.get(textNode);
        if (!state || textNode.nodeValue !== state.lastApplied) {
          hasRelevantChange = true;
          break;
        }
      }
    }
    if (hasRelevantChange) {
      scheduleApply();
    }
  });

  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  return () => {
    observer.disconnect();
    if (rafId !== null) cancelAnimationFrame(rafId);
  };
}
