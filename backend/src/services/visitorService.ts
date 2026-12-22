import fs from 'fs';
import path from 'path';
import { Request } from 'express';
import { sendTelegramVisitorAlert } from './telegramService.js';
import {
  pushVisitorToSupabase,
  fetchVisitorsFromSupabase,
  isSupabaseConfigured,
} from './supabaseService.js';
import { containsInjectionOrProbePayload, isKnownScannerUserAgent } from '../utils/securityGuard.js';

export interface VisitorRecord {
  id: string;
  sessionId: string | null;
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  landingPath: string;
  fullUrl: string | null;
  referrer: string | null;
  language: string | null;
  languages: string | null;
  browser: string;
  os: string;
  deviceType: string;
  screen: string | null;
  viewport: string | null;
  platform: string | null;
  hardwareConcurrency: number | null;
  deviceMemory: number | null;
  touchSupport: boolean;
  userEmail: string | null;
  userAgent: string;
  isBot: boolean;
  createdAt: string;
}

export interface VisitorArrivalInput {
  sessionId?: string;
  landingPath?: string;
  fullUrl?: string;
  referrer?: string;
  language?: string;
  languages?: string[];
  timezone?: string;
  screen?: string;
  viewport?: string;
  platform?: string;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  touchSupport?: boolean;
  webdriver?: boolean;
  userEmail?: string;
}

const SOURCE_VISITORS_FILE_PATH = path.join(process.cwd(), 'backend', 'data', 'visitors.json');
const VISITORS_FILE_PATH =
  process.env.VERCEL === '1' ? '/tmp/visitors.json' : SOURCE_VISITORS_FILE_PATH;

const RECENT_SESSION_CACHE = new Map<string, number>();
const RECENT_IP_ALERT_CACHE = new Map<string, number>();
const DEDUP_WINDOW_MS = 10 * 60 * 1000;
const IP_DEDUP_WINDOW_MS = 30 * 60 * 1000;

function ensureDir(): void {
  const dir = path.dirname(VISITORS_FILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadVisitorsFromFile(): VisitorRecord[] {
  try {
    ensureDir();
    if (
      process.env.VERCEL === '1' &&
      !fs.existsSync(VISITORS_FILE_PATH) &&
      fs.existsSync(SOURCE_VISITORS_FILE_PATH)
    ) {
      fs.copyFileSync(SOURCE_VISITORS_FILE_PATH, VISITORS_FILE_PATH);
    }
    if (fs.existsSync(VISITORS_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(VISITORS_FILE_PATH, 'utf-8'));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (err) {
    console.warn('[Visitor Service] Could not read visitors.json:', err);
  }
  return [];
}

function saveVisitorsToFile(visitors: VisitorRecord[]): void {
  try {
    ensureDir();
    fs.writeFileSync(VISITORS_FILE_PATH, JSON.stringify(visitors.slice(0, 1000), null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Visitor Service] Could not write visitors.json:', err);
  }
}

function extractClientIp(req: Request): string {
  const candidates = [
    req.headers['x-vercel-forwarded-for'],
    req.headers['cf-connecting-ip'],
    req.headers['x-real-ip'],
    req.headers['x-forwarded-for'],
    req.ip,
    req.socket?.remoteAddress,
  ];

  for (const val of candidates) {
    if (typeof val === 'string' && val.trim()) {
      return val.split(',')[0].trim().replace(/^::ffff:/, '');
    }
  }
  return 'Unknown';
}

function decodeEdgeHeader(val: string | string[] | undefined): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  try {
    return decodeURIComponent(val.trim());
  } catch {
    return val.trim();
  }
}

function parseUserAgent(ua: string): {
  browser: string;
  os: string;
  deviceType: string;
  isBot: boolean;
} {
  const lower = ua.toLowerCase();
  const isBot = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|vercel-screenshot|uptime|pingdom/.test(
    lower
  );

  let deviceType = 'Desktop';
  if (isBot) deviceType = 'Bot';
  else if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) deviceType = 'Tablet';
  else if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) deviceType = 'Mobile';

  let os = 'Unknown OS';
  if (/windows nt 10/i.test(ua)) os = 'Windows 10/11';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/mac os x/i.test(ua)) os = 'macOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Unknown Browser';
  if (/edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/samsungbrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/chrome|crios/i.test(ua) && !/edg/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = 'Safari';

  return { browser, os, deviceType, isBot };
}

function pruneDedupeCache(now: number): void {
  if (RECENT_SESSION_CACHE.size > 500) {
    for (const [k, ts] of RECENT_SESSION_CACHE.entries()) {
      if (now - ts > DEDUP_WINDOW_MS) RECENT_SESSION_CACHE.delete(k);
    }
  }
  if (RECENT_IP_ALERT_CACHE.size > 500) {
    for (const [k, ts] of RECENT_IP_ALERT_CACHE.entries()) {
      if (now - ts > IP_DEDUP_WINDOW_MS) RECENT_IP_ALERT_CACHE.delete(k);
    }
  }
}

function isHeadlessOrImpossibleViewport(input: VisitorArrivalInput, ua: string): boolean {
  if (input.webdriver === true) return true;
  if (isKnownScannerUserAgent(ua)) return true;
  if (typeof input.screen === 'string' && typeof input.viewport === 'string') {
    const sMatch = input.screen.match(/^(\d+)x(\d+)$/);
    const vMatch = input.viewport.match(/^(\d+)x(\d+)$/);
    if (sMatch && vMatch) {
      const sw = parseInt(sMatch[1], 10);
      const sh = parseInt(sMatch[2], 10);
      const vw = parseInt(vMatch[1], 10);
      const vh = parseInt(vMatch[2], 10);
      // Automated headless browsers frequently report Screen 800x600 with Viewport 1280x800
      if (sw > 0 && sh > 0 && (vw > sw + 20 || vh > sh + 20)) {
        return true;
      }
    }
  }
  return false;
}

export async function recordVisitorArrival(
  req: Request,
  input: VisitorArrivalInput,
  authenticatedEmail?: string | null
): Promise<{ visitor: VisitorRecord; notified: boolean; deduplicated: boolean }> {
  const now = Date.now();
  pruneDedupeCache(now);

  const ip = extractClientIp(req);
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
  const { browser, os, deviceType, isBot: isUaBot } = parseUserAgent(ua);
  const hasInjection =
    containsInjectionOrProbePayload(input.landingPath) ||
    containsInjectionOrProbePayload(input.fullUrl) ||
    containsInjectionOrProbePayload(input.referrer);
  const isBot = isUaBot || hasInjection || isHeadlessOrImpossibleViewport(input, ua);

  const sessionId =
    typeof input.sessionId === 'string' && input.sessionId.trim()
      ? input.sessionId.trim().slice(0, 80)
      : null;

  const dedupeKey = sessionId ? `sess:${sessionId}` : `ip:${ip}:${ua.slice(0, 60)}`;
  const lastSeenAt = RECENT_SESSION_CACHE.get(dedupeKey);
  const lastIpAlertAt = ip && ip !== 'Unknown' ? RECENT_IP_ALERT_CACHE.get(ip) : undefined;
  const isIpDeduplicated = Boolean(lastIpAlertAt && now - lastIpAlertAt < IP_DEDUP_WINDOW_MS);

  if (isBot || (lastSeenAt && now - lastSeenAt < DEDUP_WINDOW_MS) || isIpDeduplicated) {
    return {
      visitor: {
        id: `vis-${now}`,
        sessionId,
        ip,
        country: null,
        region: null,
        city: null,
        timezone: input.timezone || null,
        landingPath: input.landingPath || '/',
        fullUrl: input.fullUrl || null,
        referrer: input.referrer || null,
        language: input.language || null,
        languages: null,
        browser,
        os,
        deviceType,
        screen: input.screen || null,
        viewport: input.viewport || null,
        platform: input.platform || null,
        hardwareConcurrency: null,
        deviceMemory: null,
        touchSupport: Boolean(input.touchSupport),
        userEmail: authenticatedEmail || input.userEmail || null,
        userAgent: ua,
        isBot,
        createdAt: new Date(now).toISOString(),
      },
      notified: false,
      deduplicated: true,
    };
  }
  RECENT_SESSION_CACHE.set(dedupeKey, now);
  if (ip && ip !== 'Unknown') {
    RECENT_IP_ALERT_CACHE.set(ip, now);
  }

  const country =
    decodeEdgeHeader(req.headers['x-vercel-ip-country']) ||
    decodeEdgeHeader(req.headers['cf-ipcountry']) ||
    decodeEdgeHeader(req.headers['x-appengine-country']) ||
    decodeEdgeHeader(req.headers['cloudfront-viewer-country']) ||
    decodeEdgeHeader(req.headers['x-country-code']);
  const region = decodeEdgeHeader(req.headers['x-vercel-ip-country-region']);
  const city = decodeEdgeHeader(req.headers['x-vercel-ip-city']);
  const edgeTimezone = decodeEdgeHeader(req.headers['x-vercel-ip-timezone']);

  const record: VisitorRecord = {
    id: `vis-${now}-${Math.random().toString(36).slice(2, 8)}`,
    sessionId,
    ip,
    country: country && country !== 'XX' && country !== 'T1' ? country : null,
    region,
    city,
    timezone: (typeof input.timezone === 'string' && input.timezone.trim()) || edgeTimezone || null,
    landingPath:
      typeof input.landingPath === 'string' && input.landingPath.trim()
        ? input.landingPath.trim().slice(0, 300)
        : '/',
    fullUrl:
      typeof input.fullUrl === 'string' && input.fullUrl.trim()
        ? input.fullUrl.trim().slice(0, 500)
        : null,
    referrer:
      typeof input.referrer === 'string' && input.referrer.trim()
        ? input.referrer.trim().slice(0, 500)
        : null,
    language:
      typeof input.language === 'string' && input.language.trim()
        ? input.language.trim().slice(0, 32)
        : null,
    languages: Array.isArray(input.languages)
      ? input.languages.slice(0, 5).join(', ')
      : null,
    browser,
    os,
    deviceType,
    screen:
      typeof input.screen === 'string' && input.screen.trim()
        ? input.screen.trim().slice(0, 40)
        : null,
    viewport:
      typeof input.viewport === 'string' && input.viewport.trim()
        ? input.viewport.trim().slice(0, 40)
        : null,
    platform:
      typeof input.platform === 'string' && input.platform.trim()
        ? input.platform.trim().slice(0, 60)
        : null,
    hardwareConcurrency:
      typeof input.hardwareConcurrency === 'number' ? input.hardwareConcurrency : null,
    deviceMemory: typeof input.deviceMemory === 'number' ? input.deviceMemory : null,
    touchSupport: Boolean(input.touchSupport),
    userEmail: authenticatedEmail || (typeof input.userEmail === 'string' ? input.userEmail.trim() : null),
    userAgent: ua.slice(0, 400),
    isBot,
    createdAt: new Date(now).toISOString(),
  };

  // Persist locally
  const list = loadVisitorsFromFile();
  list.unshift(record);
  saveVisitorsToFile(list);

  // Push visitor log & notify Telegram bot concurrently without blocking cold-start validation sync
  const tasks: Promise<unknown>[] = [
    pushVisitorToSupabase(record).catch(() => false),
  ];

  let telegramNotified = false;
  if (!isBot) {
    tasks.push(
      sendTelegramVisitorAlert(record)
        .then((res) => {
          telegramNotified = res.success;
        })
        .catch(() => {})
    );
  }

  await Promise.allSettled(tasks);

  return {
    visitor: record,
    notified: telegramNotified,
    deduplicated: false,
  };
}

export async function getAllVisitors(): Promise<VisitorRecord[]> {
  const local = loadVisitorsFromFile();
  const byId = new Map<string, VisitorRecord>();

  for (const v of local) {
    byId.set(v.id, v);
  }

  if (isSupabaseConfigured()) {
    const remote = await fetchVisitorsFromSupabase();
    for (const r of remote) {
      if (!byId.has(r.id)) {
        byId.set(r.id, r);
      }
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}
