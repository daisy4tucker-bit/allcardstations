import express, { Request, Response } from 'express';
import apiRouter from '../backend/src/routes/index.js';
import { errorHandler } from '../backend/src/middleware/errorHandler.js';
import { blockSuspiciousProbePaths } from '../backend/src/utils/securityGuard.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('X-Download-Options', 'noopen');
  next();
});
app.use(blockSuspiciousProbePaths);
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ limit: '15mb', extended: true }));

// Restore original /api/<subpath> when invoked through Vercel rewrite (/api?__path=...)
app.use((req, _res, next) => {
  try {
    const rawUrl = req.url || '/api';
    const parsed = new URL(rawUrl, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');

    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__path');
      const cleanSubpath = rewrittenPath.replace(/^\/+/, '');
      const remainingQuery = parsed.searchParams.toString();
      req.url = `/api${cleanSubpath ? `/${cleanSubpath}` : ''}${remainingQuery ? `?${remainingQuery}` : ''}`;
    } else if (!rawUrl.startsWith('/api')) {
      req.url = `/api${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
    }
  } catch {
    // Keep original req.url if URL parsing fails
  }
  next();
});

// Mount full REST API router (auth, admin, locale, gift-cards, validation, orders, telegram, etc.)
app.use('/api', apiRouter);

// Health fallback for bare /api requests
app.all('/api', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'AllCardStatus REST API',
  });
});

app.use('/api', errorHandler);

export default app;
