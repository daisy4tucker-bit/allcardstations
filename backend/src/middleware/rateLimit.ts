import { Request, Response, NextFunction } from 'express';

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
let lastPruneAt = Date.now();

function getClientKey(req: Request, keyPrefix: string): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ip =
    (typeof req.headers['cf-connecting-ip'] === 'string' && req.headers['cf-connecting-ip'].trim()) ||
    (typeof req.headers['x-real-ip'] === 'string' && req.headers['x-real-ip'].trim()) ||
    (rawForwarded ? rawForwarded.split(',')[0].trim() : '') ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown';
  return `${keyPrefix}:${ip}`;
}

export function createRateLimiter(options: {
  keyPrefix: string;
  windowMs: number;
  maxRequests: number;
  message?: string;
}) {
  const {
    keyPrefix,
    windowMs,
    maxRequests,
    message = 'Too many requests. Please wait a moment and try again.',
  } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const cutoff = now - windowMs;

    // Periodic bounded cleanup to prevent unbounded memory growth
    if (now - lastPruneAt > 60_000 || buckets.size > 5000) {
      lastPruneAt = now;
      for (const [k, entry] of buckets.entries()) {
        const active = entry.timestamps.filter((t) => t > cutoff);
        if (active.length === 0) {
          buckets.delete(k);
        } else {
          entry.timestamps = active;
        }
      }
    }

    const key = getClientKey(req, keyPrefix);
    const bucket = buckets.get(key) || { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    if (bucket.timestamps.length >= maxRequests) {
      res.status(429).json({
        success: false,
        error: {
          message,
          statusCode: 429,
        },
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(key, bucket);
    next();
  };
}
