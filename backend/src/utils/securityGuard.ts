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
      const cleaned = val.split(',')[0].trim().replace(/^::ffff:/, '').replace(/[^0-9a-fA-F.:]/g, '').slice(0, 45);
      if (cleaned) return cleaned;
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

const EXPLOIT_SCANNER_UA_PATTERN =
  /sqlmap|nikto|nuclei|nmap|masscan|zgrab|dirbuster|gobuster|ffuf|wpscan|acunetix|nessus|openvas|burpsuite|burpcollaborator|havij|commix|xsstrike|dalfox|feroxbuster|katana|hydra|metasploit|w3af|arachni|netsparker|skipfish|webinspect|appcheck/i;

const SCANNER_UA_PATTERN =
  /sqlmap|nikto|nuclei|nmap|masscan|zgrab|dirbuster|gobuster|ffuf|wpscan|acunetix|nessus|openvas|burpsuite|burpcollaborator|havij|commix|xsstrike|dalfox|playwright|puppeteer|selenium|webdriver|headlesschrome|phantomjs|python-requests|python-urllib|aiohttp|httpx|go-http-client|libwww-perl|curl\/|wget\/|postmanruntime|insomnia|feroxbuster|katana/i;

export function isKnownExploitScannerUserAgent(userAgent?: string | null): boolean {
  if (!userAgent || typeof userAgent !== 'string') return false;
  return EXPLOIT_SCANNER_UA_PATTERN.test(userAgent);
}

export function isKnownScannerUserAgent(userAgent?: string | null): boolean {
  if (!userAgent || typeof userAgent !== 'string') return false;
  return SCANNER_UA_PATTERN.test(userAgent);
}

const SUSPICIOUS_PROBE_PATH_PATTERN =
  /(?:^|\/)(?:\.env(?:\.[a-z0-9_-]+)?(?:$|[/?#])|\.git(?:\/|$|[?#])|\.svn(?:\/|$|[?#])|\.hg(?:\/|$|[?#])|\.htaccess|\.htpasswd|\.ds_store|\.aws(?:\/|$|[?#])|\.ssh(?:\/|$|[?#])|\.vscode(?:\/|$|[?#])|\.idea(?:\/|$|[?#])|wp-admin(?:\/|$|[?#])|wp-login\.php|wp-config\.php|wp-includes(?:\/|$|[?#])|wp-content(?:\/|$|[?#])|xmlrpc\.php|phpmyadmin|pma(?:\/|$|[?#])|adminer\.php|phpinfo\.php|cgi-bin(?:\/|$|[?#])|actuator(?:\/|$|[?#])|server-status|server-info|druid(?:\/|$|[?#])|jenkins(?:\/|$|[?#])|swagger-ui|graphql(?:\/|$|[?#])|dev\.db|prisma\/|backend\/|package\.json|package-lock\.json|tsconfig\.json|dockerfile|docker-compose)/i;

const SUSPICIOUS_EXTENSION_PATTERN =
  /\.(?:php\d?|phtml|asp|aspx|jsp|jspx|cgi|pl|sql|sqlite|sqlite3|db|bak|old|orig|swp|swo|ini|conf|log|sh|bash|env)(?:$|[?#])/i;

const PATH_TRAVERSAL_PATTERN = /(?:^|[/\\])\.\.(?:[/\\]|$)|%2e%2e(?:%2f|%5c|\/|\\|$)|\0|%00/i;

export function isSuspiciousProbePath(rawPath: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return false;
  let decoded = rawPath;
  for (let i = 0; i < 2; i++) {
    try {
      if (/%[0-9a-f]{2}/i.test(decoded)) {
        const next = decodeURIComponent(decoded);
        if (next === decoded) break;
        decoded = next;
      } else {
        break;
      }
    } catch {
      return true;
    }
  }
  const lower = decoded.toLowerCase();
  if (lower.startsWith('/.well-known/') || lower === '/robots.txt' || lower === '/sitemap.xml') {
    return false;
  }
  if (lower.startsWith('/zohoverify/verifyforzoho.html')) {
    return false;
  }
  if (PATH_TRAVERSAL_PATTERN.test(rawPath) || PATH_TRAVERSAL_PATTERN.test(decoded)) {
    return true;
  }
  const pathOnly = decoded.split('?')[0].split('#')[0];
  if (SUSPICIOUS_PROBE_PATH_PATTERN.test(pathOnly)) {
    return true;
  }
  // Ignore static Vite/API routes unless they match sensitive extensions
  if (
    !pathOnly.startsWith('/assets/') &&
    !pathOnly.startsWith('/cards/') &&
    SUSPICIOUS_EXTENSION_PATTERN.test(pathOnly)
  ) {
    return true;
  }
  return false;
}

export function isAllowedHostHeader(rawHost: string | undefined | null): boolean {
  if (!rawHost || typeof rawHost !== 'string') return false;
  const host = rawHost.split(',')[0].trim().toLowerCase();
  if (!host || host.length > 253) return false;
  // Strip port safely for validation
  const hostname = host.replace(/:\d{1,5}$/, '');
  if (!/^[a-z0-9.-]+$/.test(hostname)) return false;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0') return true;
  if (hostname === 'allcardstatus.com' || hostname.endsWith('.allcardstatus.com')) return true;
  if (hostname.endsWith('.run.app') || hostname.endsWith('.vercel.app')) return true;
  return false;
}

export function sanitizeRedirectPath(rawUrl: string | undefined | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '/';
  const cleaned = rawUrl.replace(/[\r\n]/g, '').trim();
  if (!cleaned.startsWith('/') || cleaned.startsWith('//') || cleaned.startsWith('/\\')) {
    return '/';
  }
  return cleaned;
}

export function blockSuspiciousProbePaths(req: Request, res: Response, next: NextFunction): void {
  const ip = getClientIp(req);
  const rawTarget = req.originalUrl || req.url || req.path || '';
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

  if (isKnownExploitScannerUserAgent(ua) && req.path !== '/api/health') {
    recordAttackStrike(ip);
    console.warn(`[Security Guard] Blocked exploit scanner UA (${ua.slice(0, 80)}) on ${req.method} ${req.path} from IP ${ip}`);
    res.status(403).json({ success: false, error: 'Access denied.' });
    return;
  }

  if (isSuspiciousProbePath(rawTarget)) {
    recordAttackStrike(ip);
    console.warn(`[Security Guard] Blocked probe path ${rawTarget.slice(0, 120)} from IP ${ip}`);
    res.status(404).send('Not Found');
    return;
  }

  next();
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
  /\b(?:test[-_]?probe|card[-_]?probe|probe[-_]?test|[a-z0-9]*test[-_]?(?:probe|test)[a-z0-9]*)\b/i,
  /\b[a-z0-9]*(?:test|probe)[0-9]+(?:test|probe)[a-z0-9]*\b/i,
  /(?:\.\.[/\\]|%2e%2e(?:%2f|%5c|\/|\\))/i,
  /\b(?:169\.254\.169\.254|metadata\.google\.internal|\/etc\/passwd|\/etc\/shadow|\/proc\/self)\b/i,
  /(?:;\s*(?:cat|ls|id|whoami|uname|wget|curl|nc|bash|sh|chmod)\b|\$\(\s*(?:cat|id|whoami|wget|curl|bash|sh)\b)/i,
  /\{\{\s*[\d\s+\-*/.'"]+\s*\}\}/,
  /\0/,
];

export function containsInjectionOrProbePayload(input: unknown): boolean {
  if (typeof input !== 'string') return false;
  const trimmed = input.trim();
  if (!trimmed) return false;
  // Decode URL encoding up to 2 passes to catch single and double-encoded probes
  let decoded = trimmed;
  for (let i = 0; i < 2; i++) {
    try {
      if (/%[0-9a-f]{2}/i.test(decoded)) {
        const next = decodeURIComponent(decoded);
        if (next === decoded) break;
        decoded = next;
      } else {
        break;
      }
    } catch {
      break;
    }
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

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function hasPrototypePollutionKey(value: unknown, depth = 0): boolean {
  if (depth > 6 || value === null || value === undefined || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    for (let i = 0; i < Math.min(value.length, 50); i++) {
      if (hasPrototypePollutionKey(value[i], depth + 1)) return true;
    }
    return false;
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) return true;
    if (hasPrototypePollutionKey((value as Record<string, unknown>)[key], depth + 1)) return true;
  }
  return false;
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
      if (DANGEROUS_KEYS.has(k)) return true;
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

  // Allow Telegram webhook updates from Telegram servers and bare GET health checks
  const path = req.path || '';
  if (path.startsWith('/telegram/webhook') || (path === '/health' && !req.originalUrl?.includes('?'))) {
    next();
    return;
  }

  const method = req.method.toUpperCase();
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

  if (
    isKnownExploitScannerUserAgent(ua) ||
    (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && isKnownScannerUserAgent(ua))
  ) {
    recordAttackStrike(ip);
    console.warn(`[Security Guard] Blocked automated scanner UA (${ua.slice(0, 80)}) on ${method} ${path} from IP ${ip}`);
    res.status(403).json({
      success: false,
      error: 'Automated scanning tools are not permitted on this endpoint.',
    });
    return;
  }

  // Check query string on any request for active XSS / SQLi / traversal probe payloads
  if (req.originalUrl && containsInjectionOrProbePayload(req.originalUrl)) {
    recordAttackStrike(ip);
    console.warn(`[Security Guard] Blocked suspicious query probe on ${method} ${path} from IP ${ip}`);
    res.status(403).json({
      success: false,
      error: 'Invalid or unsafe request parameters rejected.',
    });
    return;
  }

  // Block prototype pollution keys on every mutating JSON request
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && req.body && hasPrototypePollutionKey(req.body)) {
    recordAttackStrike(ip);
    console.warn(`[Security Guard] Blocked prototype pollution attempt on ${method} ${path} from IP ${ip}`);
    res.status(400).json({
      success: false,
      error: 'Invalid request structure.',
    });
    return;
  }

  // Scan JSON body on public and customer mutation endpoints
  const isProtectedIngestionRoute =
    path.startsWith('/validation/check') ||
    path.startsWith('/validation/swap') ||
    path.startsWith('/orders/payment-proof') ||
    path.startsWith('/support/messages') ||
    path.startsWith('/support/contact') ||
    path.startsWith('/support/conversations') ||
    path.startsWith('/visitor/arrive') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/login') ||
    path.startsWith('/favorites') ||
    path.startsWith('/recipients') ||
    path.startsWith('/users/profile');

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
