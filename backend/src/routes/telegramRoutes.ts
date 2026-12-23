import crypto from 'crypto';
import { Router } from 'express';
import {
  sendTelegramTestMessage,
  getTelegramConfigStatus,
  saveTelegramConfig,
  clearTelegramConfig,
  detectTelegramChatIds,
  sendTelegramCardsBatch,
} from '../services/telegramService.js';
import { processTelegramSupportUpdate } from '../services/telegramSupportBridge.js';
import * as validationService from '../services/validationService.js';
import { authenticateUser, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { logAdminAccess } from '../services/diagnosticService.js';
import { getClientIp } from '../utils/securityGuard.js';
import { Role } from '../models/types.js';

const router = Router();

const telegramAdminRateLimit = createRateLimiter({
  keyPrefix: 'telegram_admin',
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  message: 'Too many Telegram configuration requests. Please wait a few minutes and try again.',
});

const telegramWebhookRateLimit = createRateLimiter({
  keyPrefix: 'telegram_webhook',
  windowMs: 60 * 1000,
  maxRequests: 120,
  message: 'Webhook rate limit exceeded.',
});

// GET /api/telegram/status - Check whether Telegram bot is configured via env or Admin DB settings (Admin only)
router.get('/status', authenticateUser, requireRole(Role.ADMIN), async (_req, res) => {
  try {
    const status = await getTelegramConfigStatus();
    res.json({
      status: 'ok',
      ...status,
    });
  } catch {
    res.status(500).json({
      status: 'error',
      isConfigured: false,
      message: 'Telegram service status is temporarily unavailable.',
    });
  }
});

// POST /api/telegram/detect-chat - Discover recent Telegram Chat IDs for a Bot Token (Admin only)
router.post('/detect-chat', authenticateUser, requireRole(Role.ADMIN), telegramAdminRateLimit, async (req: AuthenticatedRequest, res) => {
  const { botToken } = req.body || {};
  const result = await detectTelegramChatIds(botToken);
  logAdminAccess({
    userId: req.user?.userId,
    email: req.user?.email,
    role: req.user?.role,
    ip: getClientIp(req),
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'Unknown',
    action: 'TELEGRAM_DETECT_CHAT',
    status: result.success ? 'SUCCESS' : 'UNAUTHORIZED',
    details: result.message,
  });
  res.status(result.success ? 200 : 400).json({
    status: result.success ? 'ok' : 'error',
    chats: result.chats,
    botUsername: result.botUsername || null,
    message: result.message,
  });
});

// POST /api/telegram/config - Verify, send confirmation, and save Bot Token + Chat ID (Admin only)
router.post('/config', authenticateUser, requireRole(Role.ADMIN), telegramAdminRateLimit, async (req: AuthenticatedRequest, res) => {
  const { botToken, chatId } = req.body || {};
  const result = await saveTelegramConfig(botToken, chatId);

  logAdminAccess({
    userId: req.user?.userId,
    email: req.user?.email,
    role: req.user?.role,
    ip: getClientIp(req),
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'Unknown',
    action: 'TELEGRAM_CONFIG_SAVE',
    status: result.success ? 'SUCCESS' : 'UNAUTHORIZED',
    details: result.message,
  });

  if (result.success) {
    const status = await getTelegramConfigStatus();
    res.json({
      status: 'ok',
      message: result.message,
      botUsername: result.botUsername,
      ...status,
    });
  } else {
    res.status(400).json({
      status: 'error',
      message: result.message,
    });
  }
});

// DELETE /api/telegram/config - Disconnect saved Admin DB Telegram config (Admin only)
router.delete('/config', authenticateUser, requireRole(Role.ADMIN), telegramAdminRateLimit, async (req: AuthenticatedRequest, res) => {
  const result = await clearTelegramConfig();
  const status = await getTelegramConfigStatus();
  logAdminAccess({
    userId: req.user?.userId,
    email: req.user?.email,
    role: req.user?.role,
    ip: getClientIp(req),
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'Unknown',
    action: 'TELEGRAM_CONFIG_CLEAR',
    status: 'SUCCESS',
    details: result.message,
  });
  res.json({
    status: 'ok',
    message: result.message,
    ...status,
  });
});

// POST /api/telegram/test - Send a test alert to Telegram (Admin only)
router.post('/test', authenticateUser, requireRole(Role.ADMIN), telegramAdminRateLimit, async (req: AuthenticatedRequest, res) => {
  const { botToken, chatId } = req.body || {};
  const result = await sendTelegramTestMessage(botToken, chatId);

  logAdminAccess({
    userId: req.user?.userId,
    email: req.user?.email,
    role: req.user?.role,
    ip: getClientIp(req),
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'Unknown',
    action: 'TELEGRAM_TEST_MESSAGE',
    status: result.success ? 'SUCCESS' : 'UNAUTHORIZED',
    details: result.message,
  });

  if (result.success) {
    res.json({ status: 'ok', message: result.message });
  } else {
    res.status(400).json({ status: 'error', message: result.message });
  }
});

// POST /api/telegram/push-cards - Push selected or all stored cards strictly to the configured Telegram bot/chat (Admin only)
router.post('/push-cards', authenticateUser, requireRole(Role.ADMIN), telegramAdminRateLimit, async (req: AuthenticatedRequest, res) => {
  try {
    const { ids } = req.body || {};
    const allCards = await validationService.getAdminValidations();

    const idFilter = Array.isArray(ids) && ids.length > 0 ? new Set(ids.map(String)) : null;
    const cardsToPush = idFilter
      ? allCards.filter((c) => idFilter.has(String(c.id)))
      : allCards;

    // Never accept destination overrides in push-cards so stored card records only route to the verified saved bot/chat
    const result = await sendTelegramCardsBatch(cardsToPush);
    logAdminAccess({
      userId: req.user?.userId,
      email: req.user?.email,
      role: req.user?.role,
      ip: getClientIp(req),
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'Unknown',
      action: 'TELEGRAM_PUSH_CARDS',
      status: result.success ? 'SUCCESS' : 'UNAUTHORIZED',
      details: result.message,
    });
    res.status(result.success ? 200 : 400).json({
      status: result.success ? 'ok' : 'error',
      ...result,
    });
  } catch {
    res.status(500).json({
      status: 'error',
      pushedCount: 0,
      failedCount: 0,
      totalCount: 0,
      message: 'Unable to send notification batch right now. Please try again.',
    });
  }
});

// POST /api/telegram/webhook - Receive real-time Telegram replies for Customer Service live chat
router.post('/webhook', telegramWebhookRateLimit, async (req, res) => {
  try {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (expectedSecret) {
      const providedSecret =
        typeof req.headers['x-telegram-bot-api-secret-token'] === 'string'
          ? req.headers['x-telegram-bot-api-secret-token']
          : '';
      const expectedBuf = Buffer.from(expectedSecret, 'utf8');
      const providedBuf = Buffer.from(providedSecret, 'utf8');
      if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
        return res.status(403).json({ ok: false });
      }
    }
    if (!req.body || typeof req.body.update_id !== 'number') {
      return res.status(400).json({ ok: false });
    }
    await processTelegramSupportUpdate(req.body);
    res.status(200).json({ ok: true });
  } catch {
    res.status(200).json({ ok: true });
  }
});

export default router;
