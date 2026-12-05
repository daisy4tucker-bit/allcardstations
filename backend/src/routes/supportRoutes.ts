import { Router } from 'express';
import * as supportController from '../controllers/supportController.js';
import { optionalAuth, authenticateUser, requireRole } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { Role } from '../models/types.js';

const router = Router();

const supportSubmitRateLimit = createRateLimiter({
  keyPrefix: 'support_submit',
  windowMs: 60 * 1000,
  maxRequests: 25,
  message: 'Too many messages sent at once. Please wait a few seconds before sending again.',
});

// Customer Support Endpoints
// POST /api/support/conversations (get or create conversation)
router.post('/conversations', optionalAuth, supportController.getOrCreateConversation);

// GET /api/support/conversations (alias to retrieve conversation)
router.get('/conversations', optionalAuth, supportController.getOrCreateConversation);

// POST /api/support/messages
router.post('/messages', optionalAuth, supportSubmitRateLimit, supportController.sendMessage);

// POST /api/support/contact (validated contact inquiry)
router.post('/contact', optionalAuth, supportSubmitRateLimit, supportController.submitContactInquiry);

// Admin / Agent Support Console Endpoints (strictly protected)
router.get('/admin/conversations', authenticateUser, requireRole(Role.ADMIN), supportController.listConversations);
router.get('/admin/conversations/:id', authenticateUser, requireRole(Role.ADMIN), supportController.getConversationById);
router.post('/admin/conversations/:id/reply', authenticateUser, requireRole(Role.ADMIN), supportController.replyToConversation);
router.patch('/admin/conversations/:id/status', authenticateUser, requireRole(Role.ADMIN), supportController.updateStatus);
router.get('/admin/stats', authenticateUser, requireRole(Role.ADMIN), supportController.getStats);

export default router;
