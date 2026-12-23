import { Request, Response, NextFunction } from 'express';

const ATTACK_STRIKE_WINDOW_MS = 15 * 60 * 1000;
const ATTACK_BAN_DURATION_MS = 30 * 60 * 1000;
const MAX_STRIKES_BEFORE_BAN = 3;

interface StrikeRecord {
  count: number;
  firstAt: number;
  bannedUntil?: number;
}

const ipStrikes = new Map<string, StrikeRecord>();

export function getClientIp(req: Request): string {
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
  return 'unknown';
}

function pruneStrikes(now: number): void {
  if (ipStrikes.size <= 1000) return;
  for (const [ip, rec] of ipStrikes.entries()) {
    const expiredBan = !rec.bannedUntil || rec.bannedUntil < now;
    const expiredWindow = now - rec.firstAt > ATTACK_STRIKE_WINDOW_MS;
    if (expiredBan && expiredWindow) {
      ipStrikes.delete(ip);
    }
  }
}

export function recordAttackStrike(ip: string): void {
  if (!ip || ip === 'unknown' || ip === '127.0.0.1' || ip === '::1') return;
  const now = Date.now();
  pruneStrikes(now);
  const existing = ipStrikes.get(ip);
  if (!existing || now - existing.firstAt > ATTACK_STRIKE_WINDOW_MS) {
    ipStrikes.set(ip, { count: 1, firstAt: now });
    return;
  }
  existing.count += 1;
  if (existing.count >= MAX_STRIKES_BEFORE_BAN) {
    existing.bannedUntil = now + ATTACK_BAN_DURATION_MS;
  }
  ipStrikes.set(ip, existing);
}

export function isIpTemporarilyBanned(ip: string): boolean {
  if (!ip || ip === 'unknown') return false;
  const rec = ipStrikes.get(ip);
  if (!rec || !rec.bannedUntil) return false;
  if (Date.now() < rec.bannedUntil) {
    return true;
  }
  ipStrikes.delete(ip);
  return false;
}

const SCANNER_UA_PATTERN =
  /sqlmap|nikto|nuclei|nmap|masscan|zgrab|dirbuster|gobuster|ffuf|wpscan|acunetix|nessus|openvas|burpsuite|burpcollaborator|havij|commix|xsstrike|dalfox|playwright|puppeteer|selenium|webdriver|headlesschrome|phantomjs|python-requests|python-urllib|aiohttp|httpx|go-http-client|libwww-perl|curl\/|wget\/|postmanruntime|insomnia|feroxbuster|katana/i;

export function isKnownScannerUserAgent(userAgent?: string | null): boolean {
  if (!userAgent || typeof userAgent !== 'string') return false;
  return SCANNER_UA_PATTERN.test(userAgent);
}

const THREAT_PATTERNS: RegExp[] = [
  /<\s*(script|svg|img|iframe|object|embed|textarea|body|link|style|meta|base|form|input|video|audio|details|marquee|math)\b/i,
  /<\/\s*(script|svg|textarea|iframe|style|title|div|body|html)/i,
  /\bon(?:error|load|click|mouseover|mouseenter|focus|blur|input|change|submit|toggle|animationstart|transitionend)\s*=/i,
  /\b(?:javascript|vbscript)\s*:/i,
  /data\s*:\s*text\/html/i,
  /\b(?:document\.cookie|document\.domain|document\.write|window\.location|window\.open|localStorage\.getItem|sessionStorage\.getItem)\b/i,
  /\b(?:alert|confirm|prompt|eval|Function|setTimeout|setInterval)\s*\(/i,
  /\bfetch\s*\(\s*['"`](?:https?:)?\/\//i,
  /\b(?:cb\.allcardstatus|allcardstatus-probe|burpcollaborator|interact\.sh|interactsh|oastify\.com|oast\.pro|oast\.live|oast\.site|oast\.online|canarytokens|dnslog\.cn|webhook\.site)\b/i,
  /\.invalid(?:[/?#:\s'"]|$)/i,
  /\b(?:enum_probe|xssprobe|0xselftest|selftest\d+|i32166_inject|foreignemail|foreign_userId|randuserId)\b/i,
  /0x[0-9a-f]*(?:deadbeef|cafebabe|baadf00d|deadcode|feedface|badbeef|selftest)/i,
  /(?:deadbeef|cafebabe|baadf00d|deadcode|feedface|badbeef|zzrandom|random\d+ctrl)/i,
  /(?:union\s+(?:all\s+)?select|waitfor\s+delay|pg_sleep\s*\(|sleep\s*\(\s*\d+\s*\)|benchmark\s*\(|xp_cmdshell|information_schema)/i,
  /(?:'\s*(?:or|and)\s*['"]?\d+['"]?\s*=\s*['"]?\d+|--\s*$|;\s*drop\s+table)/i,
];

export function containsInjectionOrProbePayload(input: unknown): boolean {
  if (typeof input !== 'string') return false;
  const trimmed = input.trim();
  if (!trimmed) return false;
  // Decode simple URL encoding once to catch %3Cscript%3E probes
  let decoded = trimmed;
  try {
    if (/%[0-9a-f]{2}/i.test(trimmed)) {
      decoded = decodeURIComponent(trimmed);
    }
  } catch {
    decoded = trimmed;
  }

  for (const pattern of THREAT_PATTERNS) {
    if (pattern.test(trimmed) || pattern.test(decoded)) {
      return true;
    }
  }
  return false;
}

const DISPOSABLE_OR_PROBE_EMAIL_PATTERN =
  /(?:@(?:mailinator\.com|guerrillamail\.com|yopmail\.com|10minutemail\.com|tempmail\.|trashmail\.|sharklasers\.com|example\.com|example\.org|example\.net|euploding\.com|euploading\.com)|\.invalid$)/i;

const PROBE_EMAIL_LOCAL_PATTERN =
  /^(?:xssprobe|probe\d*|selftest\d*|enum[_-]?probe|sqli[_-]?probe|scanner|fuzz|testprobe)/i;

export function isDisposableOrProbeEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  if (DISPOSABLE_OR_PROBE_EMAIL_PATTERN.test(clean)) return true;
  const localPart = clean.split('@')[0] || '';
  return PROBE_EMAIL_LOCAL_PATTERN.test(localPart);
}

const RESERVED_OWNER_EMAILS = new Set([
  'daisy4tucker@gmail.com',
  'admin@allcardstatus.com',
  'support@allcardstatus.com',
  'admin@allcardstation.com',
  'support@allcardstation.com',
  'admin@allcardvault.com',
  'support@allcardvault.com',
]);

const RESERVED_INTERNAL_DOMAINS = /@(?:allcardstatus|allcardstation|allcardvault)\.com$/i;
const RESERVED_LOCAL_PARTS = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'support',
  'security',
  'postmaster',
  'webmaster',
  'hostmaster',
  'noreply',
]);

export function isReservedAdminOrOwnerEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  if (RESERVED_OWNER_EMAILS.has(clean)) return true;
  if (RESERVED_INTERNAL_DOMAINS.test(clean)) return true;
  const local = clean.split('@')[0] || '';
  return RESERVED_LOCAL_PARTS.has(local);
}

const KEYBOARD_SMASH_CODES = new Set([
  'ZXCVBNMASDFGHJKL',
  'QWERTYUIOPASDFGH',
  'QWERTYUIOPASDFGHJKL',
  'ASDFGHJKLZXCVBNM',
  '1234567890123456',
  '123456789012345',
  '12345678901234',
  '0123456789ABCDEF',
  'ABCDEFGHIJKLMNOP',
  'TESTCARD12345678',
]);

export function isDummyOrKeyboardSmashCode(code: unknown): boolean {
  if (typeof code !== 'string') return false;
  const normalized = code.replace(/[\s-]+/g, '').trim().toUpperCase();
  if (!normalized) return false;
  if (KEYBOARD_SMASH_CODES.has(normalized)) return true;
  // Detect 10+ identical repeated characters (e.g. AAAAAAAAAAAAAA or 00000000000000)
  if (/^(.)\1{9,}$/.test(normalized)) return true;
  if (/^(?:PROBE|XSSTEST|SELFTEST|ENUM_|ZZRANDOM|TESTCARD)/i.test(normalized)) return true;
  if (/^(?:[A-Z]{0,4}RANDOM\d+(?:CTRL|TEST|PROBE)?)$/i.test(normalized)) return true;
  if (/(?:DEADBEEF|CAFEBABE|BAADF00D|DEADCODE|FEEDFACE|BADBEEF|SELFTEST)/i.test(normalized)) return true;
  return false;
}

export function isSpoofedOrBurnWallet(wallet: unknown): boolean {
  if (typeof wallet !== 'string') return false;
  const clean = wallet.trim().toLowerCase();
  if (!clean) return false;
  if (/^0x0{30,}[0-9a-f]{0,10}$/.test(clean)) return true;
  if (/^0x0+dead$/i.test(clean)) return true;
  if (/^(?:w|na|n\/a|test|probe|fake|none|null|1234)$/i.test(clean)) return true;
  return false;
}

export function sanitizePlainText(input: unknown, maxLen = 300): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function scanObjectForThreats(value: unknown, depth = 0): boolean {
  if (depth > 5 || value === null || value === undefined) return false;
  if (typeof value === 'string') {
    // Skip raw base64 image uploads so valid card photos aren't falsely flagged
    if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value.trim())) {
      return false;
    }
    return containsInjectionOrProbePayload(value);
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < Math.min(value.length, 30); i++) {
      if (scanObjectForThreats(value[i], depth + 1)) return true;
    }
    return false;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'images' || k === 'attachments' || k === 'receiptImage') {
        if (typeof v === 'string' && /^data:image\//i.test(v.trim())) continue;
      }
      if (containsInjectionOrProbePayload(k) || scanObjectForThreats(v, depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Global API probe & injection firewall middleware.
 * Rejects automated scanner user-agents and injection/XSS/probe payloads
 * BEFORE they can reach controllers, database storage, Telegram, or Admin Email.
 */
export function blockScannerProbes(req: Request, res: Response, next: NextFunction): void {
  const ip = getClientIp(req);

  if (isIpTemporarilyBanned(ip)) {
    res.status(403).json({
      success: false,
      error: 'Access temporarily restricted due to suspicious automated activity.',
    });
    return;
  }

  // Allow Telegram webhook updates from Telegram servers and GET health checks
  const path = req.path || '';
  if (path.startsWith('/telegram/webhook') || path === '/health') {
    next();
    return;
  }

  const method = req.method.toUpperCase();
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && isKnownScannerUserAgent(ua)) {
    recordAttackStrike(ip);
    console.warn(`[Security Guard] Blocked automated scanner UA (${ua.slice(0, 80)}) on ${method} ${path} from IP ${ip}`);
    res.status(403).json({
      success: false,
      error: 'Automated scanning tools are not permitted on this endpoint.',
    });
    return;
  }

  // Check query string on any request for active XSS / SQLi probe payloads
  if (req.originalUrl && containsInjectionOrProbePayload(req.originalUrl)) {
    recordAttackStrike(ip);
    console.warn(`[Security Guard] Blocked suspicious query probe on ${method} ${path} from IP ${ip}`);
    res.status(403).json({
      success: false,
      error: 'Invalid or unsafe request parameters rejected.',
    });
    return;
  }

  // Scan JSON body on public mutation endpoints
  const isProtectedIngestionRoute =
    path.startsWith('/validation/check') ||
    path.startsWith('/validation/swap') ||
    path.startsWith('/orders/payment-proof') ||
    path.startsWith('/support/messages') ||
    path.startsWith('/support/contact') ||
    path.startsWith('/visitor/arrive') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/login');

  if (isProtectedIngestionRoute && ['POST', 'PUT', 'PATCH'].includes(method) && req.body) {
    if (scanObjectForThreats(req.body)) {
      recordAttackStrike(ip);
      console.warn(`[Security Guard] Blocked injection/probe payload on ${method} ${path} from IP ${ip}`);
      res.status(403).json({
        success: false,
        error: 'Submitted input contains unsafe characters or prohibited test patterns.',
      });
      return;
    }
  }

  next();
}
