import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticateUser, optionalAuth, requireRole } from '../middleware/authMiddleware.js';
import { Role } from '../models/types.js';
import { recordVisitorArrival, getAllVisitors } from '../services/visitorService.js';

const router = Router();

// POST /api/visitor/arrive - Record visitor arrival, push telemetry/cloud sync, and notify Telegram bot
router.post('/arrive', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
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
  } catch (err: any) {
    res.status(200).json({
      success: false,
      message: err?.message || 'Visitor log notice',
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
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Failed to load visitor records',
    });
  }
});

export default router;
