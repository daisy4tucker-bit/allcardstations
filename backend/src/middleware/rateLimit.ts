import { Request, Response, NextFunction } from 'express';
import { getClientIp } from '../utils/securityGuard.js';

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
let lastPruneAt = Date.now();

function getClientKey(req: Request, keyPrefix: string): string {
  return `${keyPrefix}:${getClientIp(req)}`;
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
