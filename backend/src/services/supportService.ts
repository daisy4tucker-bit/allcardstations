import { db } from '../database/store.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { Conversation, Message, SenderType, ConversationStatus } from '../models/types.js';
import { broadcastConversationMessage } from './realtimeSupportWs.js';
import {
  forwardVisitorMessageToTelegram,
  getTicketCodeFromConversationId,
  syncTelegramSupportReplies,
} from './telegramSupportBridge.js';
import {
  isSupabaseConfigured,
  loadSystemSettingFromSupabase,
  saveSystemSettingToSupabase,
} from './supabaseService.js';

function mergeConversationMessages(local: Conversation, cloud?: Conversation | null): Conversation {
  if (!cloud || !Array.isArray(cloud.messages) || cloud.messages.length === 0) {
    return local;
  }

  const byId = new Map<string, Message>();
  for (const m of local.messages || []) {
    byId.set(m.id, m);
  }
  for (const m of cloud.messages || []) {
    if (!byId.has(m.id)) {
      byId.set(m.id, m);
    }
  }

  const mergedMessages = Array.from(byId.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  return {
    ...local,
    messages: mergedMessages,
  };
}

export async function getOrCreateSupportConversation(
  visitorId: string,
  userId?: string | null,
  options?: { syncTelegram?: boolean }
): Promise<Conversation & { ticketCode: string }> {
  if (typeof visitorId !== 'string' || !visitorId.trim() || visitorId.trim().length > 120) {
    throw new BadRequestError('A valid visitorId is required.');
  }
  const safeVisitorId = visitorId.trim();

  if (options?.syncTelegram) {
    await syncTelegramSupportReplies().catch(() => {});
  }

  let conv = await db.getOrCreateConversation(safeVisitorId, userId);

  if (isSupabaseConfigured()) {
    const cloudConv = await loadSystemSettingFromSupabase<Conversation>(`support_conv_${conv.visitorId}`).catch(() => null);
    if (cloudConv && Array.isArray(cloudConv.messages)) {
      // Persist any cloud-only replies into local DB so future writes stay synced
      const localIds = new Set((conv.messages || []).map((m) => m.id));
      for (const cm of cloudConv.messages) {
        if (!localIds.has(cm.id)) {
          await db.addMessage(conv.id, cm.senderType, cm.message, cm.id, cm.attachments).catch(() => {});
        }
      }
      conv = mergeConversationMessages(conv, cloudConv);
    }
  }

  return {
    ...conv,
    ticketCode: getTicketCodeFromConversationId(conv.id),
  };
}

export async function sendSupportMessage(data: {
  conversationId: string;
  senderType?: SenderType;
  message?: string;
  attachments?: string[];
  visitorName?: string;
  visitorEmail?: string;
  pagePath?: string;
}): Promise<Message & { ticketCode: string; telegramDelivered?: boolean }> {
  if (typeof data.conversationId !== 'string' || !data.conversationId.trim()) {
    throw new BadRequestError('conversationId is required.');
  }

  const trimmedMessage = typeof data.message === 'string' ? data.message.trim().slice(0, 4000) : '';
  const attachments = Array.isArray(data.attachments)
    ? data.attachments.filter((item) => typeof item === 'string' && item.trim().length > 0).slice(0, 4)
    : [];

  if (!trimmedMessage && attachments.length === 0) {
    throw new BadRequestError('Message text or an attached image is required.');
  }

  const senderType = data.senderType || SenderType.CUSTOMER;
  const msg = await db.addMessage(data.conversationId, senderType, trimmedMessage, undefined, attachments);
  if (!msg) {
    throw new NotFoundError('Conversation not found.');
  }

  const conv = await db.getConversationById(data.conversationId);
  const ticketCode = getTicketCodeFromConversationId(data.conversationId);

  if (conv) {
    if (isSupabaseConfigured()) {
      await saveSystemSettingToSupabase(`support_conv_${conv.visitorId}`, conv).catch(() => {});
    }
    broadcastConversationMessage(conv.id, conv.visitorId, msg);
  }

  let telegramDelivered = false;
  if (senderType === SenderType.CUSTOMER && conv) {
    const tgResult = await forwardVisitorMessageToTelegram({
      conversationId: conv.id,
      visitorId: conv.visitorId,
      message: trimmedMessage,
      attachments: msg.attachments,
      visitorName: data.visitorName,
      visitorEmail: data.visitorEmail,
      pagePath: data.pagePath,
    }).catch(() => ({ success: false, ticketCode }));
    telegramDelivered = tgResult.success;
  }

  return {
    ...msg,
    ticketCode,
    telegramDelivered,
  };
}

export async function listAllConversations(status?: string) {
  return db.getAllConversations(status as ConversationStatus);
}

export async function getConversationDetails(conversationId: string) {
  const conv = await db.getConversationById(conversationId);
  if (!conv) {
    throw new NotFoundError('Conversation not found.');
  }
  return conv;
}

export async function updateConversationStatus(conversationId: string, status: string) {
  const validStatuses = ['OPEN', 'WAITING', 'CLOSED'];
  if (!validStatuses.includes(status)) {
    throw new BadRequestError(`Invalid status '${status}'. Must be one of: ${validStatuses.join(', ')}`);
  }
  const updated = await db.updateConversationStatus(conversationId, status as ConversationStatus);
  if (!updated) {
    throw new NotFoundError('Conversation not found.');
  }
  return updated;
}

export async function getAdminSupportStats() {
  return db.getSystemStats();
}
