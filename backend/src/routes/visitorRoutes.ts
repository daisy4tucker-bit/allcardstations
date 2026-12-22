import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticateUser, optionalAuth, requireRole } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { Role } from '../models/types.js';
import { recordVisitorArrival, getAllVisitors } from '../services/visitorService.js';

const router = Router();

const visitorArriveRateLimit = createRateLimiter({
  keyPrefix: 'visitor_arrive',
  windowMs: 60 * 1000,
  maxRequests: 6,
  message: 'Too many tracking requests.',
});

// POST /api/visitor/arrive - Record visitor arrival, push telemetry/cloud sync, and notify Telegram bot
router.post('/arrive', optionalAuth, visitorArriveRateLimit, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = await recordVisitorArrival(req, body, req.user?.email || null);
    res.status(200).json({
      success: true,
      data: {
        visitorId: result.visitor.id,
        notified: result.notified,
        deduplicated: result.deduplicated,
      },
    });
  } catch {
    res.status(200).json({
      success: false,
      message: 'Session telemetry skipped.',
    });
  }
});

// GET /api/visitor/admin - Admin-only list of recorded visitor arrivals
router.get('/admin', authenticateUser, requireRole(Role.ADMIN), async (_req, res) => {
  try {
    const visitors = await getAllVisitors();
    res.json({
      success: true,
      data: { visitors },
    });
  } catch {
    res.status(500).json({
      success: false,
      error: 'Unable to load visitor records right now.',
    });
  }
});

export default router;
