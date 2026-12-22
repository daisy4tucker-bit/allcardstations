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
import { authenticateUser, requireRole } from '../middleware/authMiddleware.js';
import { Role } from '../models/types.js';

const router = Router();

// GET /api/telegram/status - Check whether Telegram bot is configured via env or Admin DB settings
router.get('/status', async (_req, res) => {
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
router.post('/detect-chat', authenticateUser, requireRole(Role.ADMIN), async (req, res) => {
  const { botToken } = req.body || {};
  const result = await detectTelegramChatIds(botToken);
  res.status(result.success ? 200 : 400).json({
    status: result.success ? 'ok' : 'error',
    chats: result.chats,
    botUsername: result.botUsername || null,
    message: result.message,
  });
});

// POST /api/telegram/config - Verify, send confirmation, and save Bot Token + Chat ID (Admin only)
router.post('/config', authenticateUser, requireRole(Role.ADMIN), async (req, res) => {
  const { botToken, chatId } = req.body || {};
  const result = await saveTelegramConfig(botToken, chatId);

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
router.delete('/config', authenticateUser, requireRole(Role.ADMIN), async (_req, res) => {
  const result = await clearTelegramConfig();
  const status = await getTelegramConfigStatus();
  res.json({
    status: 'ok',
    message: result.message,
    ...status,
  });
});

// POST /api/telegram/test - Send a test alert to Telegram (Admin only)
router.post('/test', authenticateUser, requireRole(Role.ADMIN), async (req, res) => {
  const { botToken, chatId } = req.body || {};
  const result = await sendTelegramTestMessage(botToken, chatId);

  if (result.success) {
    res.json({ status: 'ok', message: result.message });
  } else {
    res.status(400).json({ status: 'error', message: result.message });
  }
});

// POST /api/telegram/push-cards - Push selected or all stored cards to Telegram (Admin only)
router.post('/push-cards', authenticateUser, requireRole(Role.ADMIN), async (req, res) => {
  try {
    const { ids, botToken, chatId } = req.body || {};
    const allCards = await validationService.getAdminValidations();

    const idFilter = Array.isArray(ids) && ids.length > 0 ? new Set(ids.map(String)) : null;
    const cardsToPush = idFilter
      ? allCards.filter((c) => idFilter.has(String(c.id)))
      : allCards;

    const result = await sendTelegramCardsBatch(cardsToPush, botToken, chatId);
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
router.post('/webhook', async (req, res) => {
  try {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (expectedSecret) {
      const providedSecret = req.headers['x-telegram-bot-api-secret-token'];
      if (providedSecret !== expectedSecret) {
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
