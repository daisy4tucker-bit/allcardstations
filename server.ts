import 'dotenv/config';
if (
  !process.env.DATABASE_URL ||
  process.env.DATABASE_URL.startsWith('postgres') ||
  process.env.DATABASE_URL.includes('supabase.co') ||
  (!process.env.DATABASE_URL.startsWith('file:') &&
    !process.env.DATABASE_URL.startsWith('libsql:') &&
    !process.env.TURSO_AUTH_TOKEN &&
    !process.env.DATABASE_AUTH_TOKEN) ||
  (process.env.DATABASE_URL.startsWith('libsql:') &&
    !process.env.TURSO_AUTH_TOKEN &&
    !process.env.DATABASE_AUTH_TOKEN)
) {
  process.env.DATABASE_URL = 'file:./dev.db';
}
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import apiRouter from './backend/src/routes/index.js';
import { errorHandler } from './backend/src/middleware/errorHandler.js';
import { runMigrations } from './backend/src/database/migrate.js';
import { seedDatabase } from './backend/src/database/seed.js';
import { prisma } from './backend/src/database/prisma.js';
import { initRealtimeSupportWebSocket, getActiveSupportSocketCount } from './backend/src/services/realtimeSupportWs.js';
import { syncTelegramSupportReplies } from './backend/src/services/telegramSupportBridge.js';
import { GIFT_CARDS } from './src/data/brands.js';
import {
  blockSuspiciousProbePaths,
  isAllowedHostHeader,
  sanitizeRedirectPath,
} from './backend/src/utils/securityGuard.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  // Run database migrations and seeding on boot (fast-path if already initialized)
  try {
    await runMigrations();
    const [userCount, cardCount] = await Promise.all([
      prisma.user.count().catch(() => 0),
      prisma.giftCard.count().catch(() => 0),
    ]);
    if (userCount === 0 || cardCount === 0 || process.env.ADMIN_PASSWORD || process.env.SUPPORT_PASSWORD) {
      await seedDatabase();
    }
  } catch (err) {
    console.error('Database migration/seed warning on boot:', err);
  }

  const app = express();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  app.disable('x-powered-by');
  // Trust proxy for reverse proxy environments (Google Cloud Run / Nginx / Load Balancer)
  app.set('trust proxy', 1);

  // HTTPS & Domain Canonical Enforcement Middleware
  app.use((req, res, next) => {
    // Exempt all API endpoints, health checks, and verification routes
    if (req.path.startsWith('/api') || req.path === '/health' || req.path.startsWith('/zohoverify')) {
      return next();
    }
    
    const host = (req.headers.host || '').toLowerCase();
    
    // Strict SEO canonical redirect to allcardstatus.com
    if (process.env.NODE_ENV === 'production' || host.includes('run.app') || (host && !host.includes('allcardstatus.com') && !host.includes('localhost') && !host.includes('127.0.0.1'))) {
      if (!host.includes('allcardstatus.com')) {
        return res.redirect(301, `https://allcardstatus.com${sanitizeRedirectPath(req.originalUrl || req.url)}`);
      }
    }

    // Check proto header from reverse proxy or load balancer (validate Host to prevent open redirect / host poisoning)
    const proto = req.headers['x-forwarded-proto'];
    if (process.env.NODE_ENV === 'production' && proto && proto !== 'https') {
      const targetHost = isAllowedHostHeader(host) ? host : 'allcardstatus.com';
      return res.redirect(301, `https://${targetHost}${sanitizeRedirectPath(req.url)}`);
    }
    next();
  });

  // Strict SSL & Transport Security Headers (allow preview embedding in AI Studio iframe)
  app.use((req, res, next) => {
    // HSTS (HTTP Strict Transport Security) - enforce HTTPS for 2 years + subdomains + preload
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
    // Prevent MIME-sniffing
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Cross-site scripting filter
    res.setHeader('X-XSS-Protection', '1; mode=block');
    // Referrer policy
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // Feature permissions policy
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    // Additional non-breaking hardening headers
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('X-Download-Options', 'noopen');
    next();
  });

  // Block exploit probes, dotfiles (.env/.git), traversal, and known vulnerability scanners early
  app.use(blockSuspiciousProbePaths);

  // JSON request body parser (capped at 15mb to guard against payload floods while allowing card photos)
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ limit: '15mb', extended: true }));

  // Request logger in development
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) {
      console.log(`[API] ${req.method} ${req.path}`);
    }
    next();
  });

  // REST API Routes
  app.use('/api', apiRouter);

  // Search Engine & Sitemap Endpoints (Dynamic Sitemap Generator synced with live GIFT_CARDS routes)
  app.get('/sitemap.xml', async (_req, res) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const baseOrigin = (process.env.APP_URL || 'https://allcardstatus.com').replace(/\/+$/, '');
      const staticPages = [
        { loc: `${baseOrigin}/`, changefreq: 'daily', priority: '1.0' },
        { loc: `${baseOrigin}/gift-cards`, changefreq: 'daily', priority: '0.95' },
        { loc: `${baseOrigin}/validate`, changefreq: 'daily', priority: '0.95' },
        { loc: `${baseOrigin}/swap`, changefreq: 'daily', priority: '0.95' },
        { loc: `${baseOrigin}/how-it-works`, changefreq: 'weekly', priority: '0.85' },
        { loc: `${baseOrigin}/faq`, changefreq: 'weekly', priority: '0.85' },
        { loc: `${baseOrigin}/about`, changefreq: 'monthly', priority: '0.8' },
        { loc: `${baseOrigin}/contact`, changefreq: 'weekly', priority: '0.8' },
        { loc: `${baseOrigin}/sitemap`, changefreq: 'weekly', priority: '0.7' },
        { loc: `${baseOrigin}/legal`, changefreq: 'monthly', priority: '0.6' },
        { loc: `${baseOrigin}/privacy`, changefreq: 'monthly', priority: '0.6' },
        { loc: `${baseOrigin}/terms`, changefreq: 'monthly', priority: '0.6' },
        { loc: `${baseOrigin}/security`, changefreq: 'monthly', priority: '0.6' },
        { loc: `${baseOrigin}/compliance`, changefreq: 'monthly', priority: '0.6' },
      ];

      const cardSlugs = GIFT_CARDS.filter((c) => c.available !== false)
        .map((c) => c.slug)
        .sort((a, b) => a.localeCompare(b));

      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
      xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n`;
      xml += `        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n`;
      xml += `        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9\n`;
      xml += `        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">\n\n`;

      for (const page of staticPages) {
        xml += `  <url>\n    <loc>${page.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${page.changefreq}</changefreq>\n    <priority>${page.priority}</priority>\n  </url>\n`;
      }

      for (const slug of cardSlugs) {
        const highPriority = ['apple', 'amazon', 'steam', 'playstation', 'xbox', 'razer-gold', 'roblox', 'google-play', 'visa-gift', 'visa-vanilla'].includes(slug);
        xml += `  <url>\n    <loc>${baseOrigin}/gift-cards/${slug}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${highPriority ? '0.9' : '0.85'}</priority>\n  </url>\n`;
      }

      xml += `</urlset>\n`;

      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(xml);
    } catch {
      const publicPath = path.join(process.cwd(), 'public', 'sitemap.xml');
      const rootPath = path.join(process.cwd(), 'sitemap.xml');
      const sitemapPath = fs.existsSync(publicPath) ? publicPath : rootPath;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.sendFile(sitemapPath);
    }
  });

  app.get('/robots.txt', (req, res) => {
    const robotsPath = path.join(process.cwd(), 'public', 'robots.txt');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(robotsPath);
  });

  // Zoho Domain Verification HTML Route
  app.get('/zohoverify/verifyforzoho.html', (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send('03029839');
  });

  // Static asset serving from public directory (og-image.png, favicon, robots, sitemap, cards)
  app.use(
    express.static(path.join(process.cwd(), 'public'), {
      maxAge: '1d',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.png')) {
          res.setHeader('Content-Type', 'image/png');
        } else if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) {
          res.setHeader('Content-Type', 'image/jpeg');
        } else if (filePath.endsWith('.svg')) {
          res.setHeader('Content-Type', 'image/svg+xml');
        }
      },
    })
  );

  // Helper to extract canonical base URL from APP_URL or incoming request
  const getBaseUrl = (req: express.Request): string => {
    if (process.env.APP_URL) {
      return process.env.APP_URL.replace(/\/+$/, '');
    }
    const rawHost = ((req.headers['x-forwarded-host'] as string) || req.headers.host || 'allcardstatus.com')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (!isAllowedHostHeader(rawHost) || rawHost === 'allcardstatus.com' || rawHost === 'www.allcardstatus.com') {
      return 'https://allcardstatus.com';
    }
    const rawProto = (req.headers['x-forwarded-proto'] as string) || (req.secure ? 'https' : 'http');
    const proto = rawProto === 'http' ? 'http' : 'https';
    return `${proto}://${rawHost}`;
  };

  interface PageMeta {
    title: string;
    description: string;
    image: string;
    url: string;
  }

  // Resolve dynamic metadata based on path (titles 30–60 chars, descriptions 120–160 chars)
  const resolvePageMeta = async (pathname: string, baseUrl: string, query?: Record<string, unknown>): Promise<PageMeta> => {
    const defaultMeta: PageMeta = {
      title: 'AllCardStatus – Buy, Swap & Check Gift Card Status',
      description: 'Buy digital gift cards, swap gift cards for another brand, or check gift card balance & status for Apple, Steam, Amazon & Visa with instant delivery.',
      image: `${baseUrl}/og-image.png?v=4`,
      url: `${baseUrl}${pathname === '/' ? '/' : pathname}`,
    };

    if (pathname.startsWith('/gift-cards/') || pathname.startsWith('/buy/')) {
      const prefix = pathname.startsWith('/buy/') ? '/buy/' : '/gift-cards/';
      const slug = pathname.replace(prefix, '').split('/')[0].split('?')[0];
      if (slug) {
        const localCard = GIFT_CARDS.find((c) => c.slug === slug);
        if (localCard) {
          const longTitle = `Buy ${localCard.name} Gift Card – Instant Delivery | AllCardStatus`;
          const title = longTitle.length <= 60 ? longTitle : `Buy ${localCard.name} Gift Card | AllCardStatus`;
          const rawDesc = `Buy ${localCard.name} digital gift cards from $${localCard.startingPrice} with instant email delivery, verified codes & 256-bit checkout. ${localCard.description}`;
          const description = rawDesc.length <= 160 ? rawDesc : `${rawDesc.slice(0, 157)}...`;
          const image = localCard.image && localCard.image.startsWith('http')
            ? localCard.image
            : `${baseUrl}${localCard.image?.startsWith('/') ? localCard.image : '/og-image.png'}`;
          return {
            title,
            description,
            image,
            url: `${baseUrl}/gift-cards/${slug}`,
          };
        }
        try {
          const card = await prisma.giftCard.findUnique({
            where: { slug },
            select: { name: true, description: true, image: true, startingPrice: true, currency: true },
          });
          if (card) {
            return {
              title: `Buy ${card.name} Gift Card | AllCardStatus`,
              description: `Buy ${card.name} digital gift cards starting at ${card.currency} ${card.startingPrice} with instant email delivery and verified claim codes.`,
              image: card.image && card.image.startsWith('http') ? card.image : `${baseUrl}/og-image.png`,
              url: `${baseUrl}/gift-cards/${slug}`,
            };
          }
        } catch {
          // Fallback to default
        }
      }
    } else if (pathname === '/gift-cards' || pathname === '/buy') {
      return {
        title: 'Buy Digital Gift Cards – Instant Delivery | AllCardStatus',
        description: 'Shop official digital gift cards for Apple, Amazon, Steam, PlayStation, Xbox, Visa & 20+ global brands with instant email delivery and secure checkout.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}${pathname}`,
      };
    } else if (pathname === '/swap') {
      return {
        title: 'Swap Gift Card Online – Exchange Cards | AllCardStatus',
        description: 'Swap your gift card for Apple, Amazon, Steam, PlayStation, Xbox or Visa online. Enter card details, choose your desired card & amount, and receive via email.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}/swap`,
      };
    } else if (pathname === '/validate' || pathname === '/verify' || pathname === '/check') {
      const cardQuery = typeof query?.card === 'string' ? query.card.trim() : '';
      const matchedBrand = cardQuery
        ? GIFT_CARDS.find((c) => c.slug.toLowerCase() === cardQuery.toLowerCase())
        : undefined;
      if (matchedBrand) {
        const longTitle = `${matchedBrand.name} Gift Card Balance Check | AllCardStatus`;
        return {
          title: longTitle.length <= 60 ? longTitle : `${matchedBrand.name} Card Status Check | AllCardStatus`,
          description: `Check ${matchedBrand.name} gift card status, card number, and PIN authenticity online. Instant encrypted validation and balance check on AllCardStatus.`,
          image: matchedBrand.image?.startsWith('http') ? matchedBrand.image : `${baseUrl}/og-image.png`,
          url: `${baseUrl}/validate`,
        };
      }
      return {
        title: 'Gift Card Balance Checker & Validator | AllCardStatus',
        description: 'Check gift card status, verify PIN codes, and validate balances for Apple, Steam, Amazon, Visa, Vanilla Visa & 25+ brands with 256-bit SSL encryption.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}/validate`,
      };
    } else if (pathname === '/how-it-works') {
      return {
        title: 'How It Works – Buy, Swap & Check Cards | AllCardStatus',
        description: 'Learn how to buy digital gift cards, swap cards between brands, check card status, and get verified codes delivered to your inbox in under 30 seconds.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}/how-it-works`,
      };
    } else if (pathname === '/faq') {
      return {
        title: 'Gift Card Swap, Buy & Status FAQ | AllCardStatus',
        description: 'Answers on buying digital gift cards, swapping cards for another brand, checking gift card balance & status, instant email delivery, and 256-bit security.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}/faq`,
      };
    } else if (pathname === '/about') {
      return {
        title: 'About AllCardStatus – Gift Card Swap & Marketplace',
        description: 'Discover how AllCardStatus delivers verified digital gift cards, brand-to-brand card swaps, and instant status checks with 256-bit encryption and 24/7 support.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}/about`,
      };
    } else if (pathname === '/contact') {
      return {
        title: 'Contact 24/7 Customer Support | AllCardStatus',
        description: 'Contact AllCardStatus 24/7 support for help with digital gift card delivery, card swaps, balance validation, code redemption, and crypto checkout.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}/contact`,
      };
    } else if (pathname === '/sitemap') {
      return {
        title: 'Site Directory & Gift Card Brands | AllCardStatus',
        description: 'Browse every AllCardStatus page, digital gift card brand storefront, card swap desk, category filter, and balance validation tool in one directory.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}/sitemap`,
      };
    } else if (['/legal', '/privacy', '/terms', '/security', '/compliance'].includes(pathname)) {
      return {
        title: 'Legal, Privacy & Security Center | AllCardStatus',
        description: 'Review AllCardStatus privacy policy, terms of service, 256-bit TLS encryption standards, and compliance commitments for digital gift cards.',
        image: `${baseUrl}/og-image.png`,
        url: `${baseUrl}${pathname}`,
      };
    }

    return defaultMeta;
  };

  // Inject metadata into raw index.html
  const injectMeta = (html: string, meta: PageMeta): string => {
    const escapeAttr = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    let result = html;
    result = result.replace(/<title>.*?<\/title>/i, `<title>${escapeAttr(meta.title)}</title>`);
    result = result.replace(
      /<meta name="description" content=".*?" \/>/i,
      `<meta name="description" content="${escapeAttr(meta.description)}" />`
    );
    result = result.replace(
      /<meta property="og:title" content=".*?" \/>/i,
      `<meta property="og:title" content="${escapeAttr(meta.title)}" />`
    );
    result = result.replace(
      /<meta property="og:description" content=".*?" \/>/i,
      `<meta property="og:description" content="${escapeAttr(meta.description)}" />`
    );
    result = result.replace(
      /<meta property="og:url" content=".*?" \/>/i,
      `<meta property="og:url" content="${escapeAttr(meta.url)}" />`
    );
    result = result.replace(
      /<meta property="og:image" content=".*?" \/>/i,
      `<meta property="og:image" content="${escapeAttr(meta.image)}" />`
    );
    result = result.replace(
      /<meta property="og:image:secure_url" content=".*?" \/>/i,
      `<meta property="og:image:secure_url" content="${escapeAttr(meta.image)}" />`
    );
    result = result.replace(
      /<meta property="og:image:alt" content=".*?" \/>/i,
      `<meta property="og:image:alt" content="${escapeAttr(meta.title)}" />`
    );
    result = result.replace(
      /<meta name="twitter:title" content=".*?" \/>/i,
      `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`
    );
    result = result.replace(
      /<meta name="twitter:description" content=".*?" \/>/i,
      `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`
    );
    result = result.replace(
      /<meta name="twitter:image" content=".*?" \/>/i,
      `<meta name="twitter:image" content="${escapeAttr(meta.image)}" />`
    );
    result = result.replace(
      /<meta name="twitter:image:alt" content=".*?" \/>/i,
      `<meta name="twitter:image:alt" content="${escapeAttr(meta.title)}" />`
    );
    result = result.replace(
      /<link rel="canonical" href=".*?" \/>/i,
      `<link rel="canonical" href="${escapeAttr(meta.url)}" />`
    );

    return result;
  };

  // Social crawler detector (WhatsApp, iMessage, Facebook, Twitter, Telegram, Discord, etc.)
  const SOCIAL_CRAWLERS =
    /facebookexternalhit|whatsapp|twitterbot|applebot|telegrambot|slackbot|discordbot|linkedinbot|pinterest|skypeuripreview|googlebot|bingbot/i;

  // Central Error Handler for API routes
  app.use('/api', errorHandler);

  // Vite middleware for development & static file serving for production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.CONTROL_PLANE_PORT);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : undefined,
        watch: disableHmr ? { ignored: ['**/*'] } : {},
      },
      appType: 'spa',
    });

    // Intercept social crawlers in development mode to provide full OpenGraph tags
    app.use(async (req, res, next) => {
      const userAgent = req.headers['user-agent'] || '';
      const isCrawler = SOCIAL_CRAWLERS.test(userAgent);
      const isHtmlRoute =
        req.method === 'GET' &&
        !req.path.startsWith('/api') &&
        !req.path.includes('.') &&
        (isCrawler || req.query.crawler === '1' || req.query.og === '1');

      if (isHtmlRoute) {
        try {
          const rawHtml = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
          const transformedHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
          const baseUrl = getBaseUrl(req);
          const meta = await resolvePageMeta(req.path, baseUrl, req.query);
          const finalHtml = injectMeta(transformedHtml, meta);
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          return res.send(finalHtml);
        } catch (err) {
          return next(err);
        }
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', async (req, res) => {
      try {
        const rawHtml = fs.readFileSync(path.join(distPath, 'index.html'), 'utf-8');
        const baseUrl = getBaseUrl(req);
        const meta = await resolvePageMeta(req.path, baseUrl, req.query);
        const finalHtml = injectMeta(rawHtml, meta);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(finalHtml);
      } catch {
        res.sendFile(path.join(distPath, 'index.html'));
      }
    });
  }

  // Global fallback error handler
  app.use(errorHandler);

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    console.error('HTTP server error:', err);
    if (err.code === 'EADDRINUSE') {
      process.exit(1);
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 AllCardStatus Full-Stack Server running at http://localhost:${PORT}`);
  });

  // Attach real-time Customer Service WebSocket server on port 3000 (/ws/support)
  initRealtimeSupportWebSocket(httpServer);

  // Sync incoming Telegram replies in real time when live support sockets are open (non-serverless)
  if (process.env.VERCEL !== '1') {
    setInterval(() => {
      if (getActiveSupportSocketCount() > 0) {
        void syncTelegramSupportReplies();
      }
    }, 2500);
  }
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
