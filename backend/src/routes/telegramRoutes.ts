import { Router } from 'express';
import {
  sendTelegramTestMessage,
  getTelegramConfigStatus,
  saveTelegramConfig,
  clearTelegramConfig,
  detectTelegramChatIds,
} from '../services/telegramService.js';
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
  } catch (err: any) {
    res.status(500).json({
      status: 'error',
      isConfigured: false,
      message: err?.message || 'Failed to read Telegram status',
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

export default router;
