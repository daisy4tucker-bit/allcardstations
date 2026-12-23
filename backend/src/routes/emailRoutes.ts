import { Router, Request, Response } from 'express';
import {
  getEmailConfig,
  sendTestEmailNotification,
  isEmailNotificationsEnabled,
  setEmailNotificationsEnabled,
  setAdminNotificationEmail,
} from '../services/emailService.js';
import { authenticateUser, requireRole } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { Role } from '../models/types.js';

const router = Router();

const emailAdminRateLimit = createRateLimiter({
  keyPrefix: 'email_admin',
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  message: 'Too many email configuration requests. Please wait a few minutes and try again.',
});

// Restrict admin email configuration and test alerts to authenticated admins
router.use(authenticateUser);
router.use(requireRole(Role.ADMIN));
router.use(emailAdminRateLimit);

/**
 * GET /api/email/status
 * Returns current admin email notification configuration status.
 */
router.get('/status', (req: Request, res: Response) => {
  const { adminEmail, smtpHost, smtpPort, smtpUser, isSmtpConfigured } = getEmailConfig();
  const enabled = isEmailNotificationsEnabled();

  res.json({
    status: 'ok',
    enabled,
    adminEmail,
    isSmtpConfigured,
    smtpHost,
    smtpPort,
    smtpUser,
    deliveryMode: !enabled
      ? 'DISABLED (Notifications Turned Off)'
      : isSmtpConfigured
        ? `Direct SMTP Delivery (${smtpHost})`
        : `Server Log Fallback (${smtpHost}:${smtpPort} waiting for SMTP_PASS)`,
  });
});

/**
 * POST /api/email/toggle
 * Enable or disable admin email notifications (and optionally update recipient email).
 */
router.post('/toggle', (req: Request, res: Response) => {
  const { enabled, adminEmail } = req.body || {};
  const newStatus = enabled !== undefined ? setEmailNotificationsEnabled(Boolean(enabled)) : isEmailNotificationsEnabled();
  const cleanedAdminEmail =
    typeof adminEmail === 'string' ? adminEmail.replace(/[\r\n]/g, '').trim() : '';
  const updatedEmail = cleanedAdminEmail
    ? setAdminNotificationEmail(cleanedAdminEmail)
    : getEmailConfig().adminEmail;

  res.json({
    status: 'ok',
    enabled: newStatus,
    adminEmail: updatedEmail,
    message: newStatus ? 'Admin email notifications enabled.' : 'Admin email notifications disabled.',
  });
});

/**
 * POST /api/email/test
 * Sends a live test email notification to Admin.
 */
router.post('/test', async (req: Request, res: Response) => {
  const rawRecipient =
    typeof req.body?.recipientEmail === 'string'
      ? req.body.recipientEmail
      : typeof req.body?.recipient === 'string'
      ? req.body.recipient
      : undefined;
  const customRecipient = rawRecipient ? rawRecipient.replace(/[\r\n]/g, '').trim() : undefined;

  try {
    const result = await sendTestEmailNotification(customRecipient);
    if (result.success) {
      res.json({
        status: 'ok',
        deliveryMode: result.mode,
        message: result.message,
      });
    } else {
      res.status(400).json({
        status: 'error',
        message: result.message,
      });
    }
  } catch {
    res.status(500).json({
      status: 'error',
      message: 'Unable to send test email right now. Please try again shortly.',
    });
  }
});

export default router;
