import { Router, Request, Response } from 'express';
import {
  getEmailConfig,
  sendTestEmailNotification,
  isEmailNotificationsEnabled,
  setEmailNotificationsEnabled,
  setAdminNotificationEmail,
} from '../services/emailService.js';

const router = Router();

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
  const { enabled, adminEmail } = req.body;
  const newStatus = enabled !== undefined ? setEmailNotificationsEnabled(Boolean(enabled)) : isEmailNotificationsEnabled();
  const updatedEmail = typeof adminEmail === 'string' && adminEmail.trim()
    ? setAdminNotificationEmail(adminEmail)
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
  const customRecipient = req.body.recipientEmail || req.body.recipient;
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
  } catch (err: any) {
    res.status(500).json({
      status: 'error',
      message: err?.message || 'Failed to trigger test email',
    });
  }
});

export default router;
