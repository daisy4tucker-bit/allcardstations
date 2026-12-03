import { resolveTelegramConfig } from './telegramService.js';
import { db } from '../database/store.js';
import { SenderType } from '../models/types.js';
import { broadcastConversationMessage } from './realtimeSupportWs.js';
import {
  isSupabaseConfigured,
  loadSystemSettingFromSupabase,
  saveSystemSettingToSupabase,
} from './supabaseService.js';

interface TelegramSupportState {
  lastUpdateId: number;
  msgToConv: Record<string, string>; // telegram message_id -> conversationId
  lastActiveConversationId?: string;
}

let inMemoryState: TelegramSupportState = {
  lastUpdateId: 0,
  msgToConv: {},
};

const processedTelegramMsgIds = new Set<number>();
let syncInFlight: Promise<number> | null = null;
let lastSyncAt = 0;
let webhookDetected = false;

export function getTicketCodeFromConversationId(conversationId: string): string {
  const clean = String(conversationId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  const suffix = clean.slice(0, 6) || '000000';
  return `CS-${suffix}`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function loadSupportState(): Promise<TelegramSupportState> {
  if (isSupabaseConfigured()) {
    try {
      const cloud = await loadSystemSettingFromSupabase<TelegramSupportState>('telegram_support_state');
      if (cloud && typeof cloud === 'object') {
        inMemoryState = {
          lastUpdateId: Number(cloud.lastUpdateId || 0),
          msgToConv: { ...(cloud.msgToConv || {}), ...inMemoryState.msgToConv },
          lastActiveConversationId: inMemoryState.lastActiveConversationId || cloud.lastActiveConversationId,
        };
      }
    } catch {
      // Fallback to in-memory state
    }
  }
  return inMemoryState;
}

async function persistSupportState(): Promise<void> {
  // Trim msgToConv map to newest 150 entries to stay lightweight
  const keys = Object.keys(inMemoryState.msgToConv);
  if (keys.length > 150) {
    const trimmed: Record<string, string> = {};
    for (const k of keys.slice(-150)) {
      trimmed[k] = inMemoryState.msgToConv[k];
    }
    inMemoryState.msgToConv = trimmed;
  }

  if (isSupabaseConfigured()) {
    await saveSystemSettingToSupabase('telegram_support_state', inMemoryState).catch(() => {});
  }
}

function dataUrlToBlob(dataUrl: string, index: number): { blob: Blob; filename: string } | null {
  try {
    const matches = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!matches) return null;
    const mimeType = matches[1].toLowerCase();
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, 'base64');
    const rawExt = mimeType.split('/')[1] || 'jpeg';
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const blob = new Blob([buffer], { type: mimeType });
    return { blob, filename: `chat_photo_${index + 1}.${ext}` };
  } catch {
    return null;
  }
}

async function downloadTelegramFileAsDataUrl(botToken: string, fileId: string): Promise<string | null> {
  try {
    const fileRes = await fetch(
      `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    const fileData = (await fileRes.json()) as any;
    const filePath = fileData?.result?.file_path;
    if (!fileData?.ok || typeof filePath !== 'string' || !filePath) {
      return null;
    }

    const downloadRes = await fetch(`https://api.telegram.org/file/bot${botToken}/${filePath}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!downloadRes.ok) return null;

    const arrayBuffer = await downloadRes.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > 2_500_000) {
      return null;
    }

    const lowerPath = filePath.toLowerCase();
    let mimeType = downloadRes.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() || '';
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/.test(mimeType)) {
      if (lowerPath.endsWith('.png')) mimeType = 'image/png';
      else if (lowerPath.endsWith('.webp')) mimeType = 'image/webp';
      else if (lowerPath.endsWith('.gif')) mimeType = 'image/gif';
      else mimeType = 'image/jpeg';
    }
    if (mimeType === 'image/jpg') mimeType = 'image/jpeg';

    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return `data:${mimeType};base64,${base64}`;
  } catch (err) {
    console.warn('[Telegram Support Bridge] Failed to fetch Telegram photo:', err);
    return null;
  }
}

/**
 * Forwards a visitor's Customer Service chat message (and optional attached photos)
 * to the connected Telegram bot so support staff can reply directly in real time.
 */
export async function forwardVisitorMessageToTelegram(params: {
  conversationId: string;
  visitorId: string;
  message: string;
  attachments?: string[];
  visitorName?: string;
  visitorEmail?: string;
  pagePath?: string;
}): Promise<{ success: boolean; telegramMessageId?: number; ticketCode: string }> {
  const ticketCode = getTicketCodeFromConversationId(params.conversationId);
  const { botToken, chatId } = await resolveTelegramConfig();

  if (!botToken || !chatId) {
    return { success: false, ticketCode };
  }

  const visitorLabel = params.visitorName?.trim()
    ? `${params.visitorName.trim()}${params.visitorEmail?.trim() ? ` (${params.visitorEmail.trim()})` : ''}`
    : params.visitorEmail?.trim() || `Guest (${params.visitorId.slice(0, 12)})`;

  const attachments = Array.isArray(params.attachments) ? params.attachments.slice(0, 4) : [];
  const messageBody = params.message.trim() || (attachments.length > 0 ? `[Sent ${attachments.length} image attachment${attachments.length > 1 ? 's' : ''}]` : '');

  const htmlText =
    `<b>💬 CUSTOMER SERVICE CHAT [#${escapeHtml(ticketCode)}]</b>\n\n` +
    `<b>👤 Visitor:</b> ${escapeHtml(visitorLabel)}\n` +
    (params.pagePath ? `<b>🌐 Page:</b> <code>${escapeHtml(params.pagePath)}</code>\n` : '') +
    `\n<b>📩 Message:</b>\n${escapeHtml(messageBody)}\n\n` +
    `<i>↩️ Reply directly to this message in Telegram to answer the customer live (or type /reply ${escapeHtml(ticketCode)} your message).</i>`;

  const plainText =
    `💬 CUSTOMER SERVICE CHAT [#${ticketCode}]\n\n` +
    `Visitor: ${visitorLabel}\n` +
    (params.pagePath ? `Page: ${params.pagePath}\n` : '') +
    `\nMessage:\n${messageBody}\n\n` +
    `Reply directly to this message in Telegram to answer the customer live (or type /reply ${ticketCode} your message).`;

  const recordMessageIds = async (ids: number[]) => {
    for (const mid of ids) {
      if (mid) inMemoryState.msgToConv[String(mid)] = params.conversationId;
    }
    inMemoryState.lastActiveConversationId = params.conversationId;
    await persistSupportState();
  };

  try {
    if (attachments.length > 0) {
      const recordedIds: number[] = [];

      // Telegram captions have a 1024-char limit; if long text, send full text message first
      if (htmlText.length > 960) {
        const textRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: htmlText.slice(0, 3900),
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(5000),
        });
        const textData = (await textRes.json()) as any;
        if (textData.ok && textData.result?.message_id) {
          recordedIds.push(Number(textData.result.message_id));
        }
      }

      const shortHtmlCaption =
        htmlText.length <= 960
          ? htmlText
          : `<b>📎 Visitor Photo [#${escapeHtml(ticketCode)}]</b> — ${escapeHtml(visitorLabel)}`;
      const shortPlainCaption =
        plainText.length <= 960
          ? plainText
          : `📎 Visitor Photo [#${ticketCode}] — ${visitorLabel}`;

      // Try sending 2..4 images as a single album via sendMediaGroup
      if (attachments.length >= 2) {
        const mediaForm = new FormData();
        mediaForm.append('chat_id', chatId);
        const mediaItems: Array<{ type: string; media: string; caption?: string; parse_mode?: string }> = [];

        attachments.forEach((img, idx) => {
          const parsedBlob = img.startsWith('data:') ? dataUrlToBlob(img, idx) : null;
          if (parsedBlob) {
            const fieldName = `photo_${idx}`;
            mediaForm.append(fieldName, parsedBlob.blob, parsedBlob.filename);
            mediaItems.push({
              type: 'photo',
              media: `attach://${fieldName}`,
              ...(idx === 0 ? { caption: shortHtmlCaption, parse_mode: 'HTML' } : {}),
            });
          } else if (img.startsWith('https://')) {
            mediaItems.push({
              type: 'photo',
              media: img,
              ...(idx === 0 ? { caption: shortHtmlCaption, parse_mode: 'HTML' } : {}),
            });
          }
        });

        if (mediaItems.length >= 2) {
          mediaForm.append('media', JSON.stringify(mediaItems));
          const groupRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMediaGroup`, {
            method: 'POST',
            body: mediaForm,
            signal: AbortSignal.timeout(10000),
          });
          const groupData = (await groupRes.json()) as any;
          if (groupData.ok && Array.isArray(groupData.result)) {
            for (const item of groupData.result) {
              if (item?.message_id) recordedIds.push(Number(item.message_id));
            }
            if (recordedIds.length > 0) {
              await recordMessageIds(recordedIds);
              return { success: true, telegramMessageId: recordedIds[0], ticketCode };
            }
          }
        }
      }

      // Single image (or fallback per-photo send)
      for (let i = 0; i < attachments.length; i++) {
        const img = attachments[i];
        const captionHtml = i === 0 ? shortHtmlCaption : `<b>📎 Photo ${i + 1} [#${escapeHtml(ticketCode)}]</b>`;
        const captionPlain = i === 0 ? shortPlainCaption : `📎 Photo ${i + 1} [#${ticketCode}]`;

        if (img.startsWith('data:')) {
          const parsedBlob = dataUrlToBlob(img, i);
          if (!parsedBlob) continue;

          const form = new FormData();
          form.append('chat_id', chatId);
          form.append('caption', captionHtml);
          form.append('parse_mode', 'HTML');
          form.append('photo', parsedBlob.blob, parsedBlob.filename);

          let photoRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(8000),
          });
          let photoData = (await photoRes.json()) as any;

          if (!photoData.ok) {
            const plainForm = new FormData();
            plainForm.append('chat_id', chatId);
            plainForm.append('caption', captionPlain);
            plainForm.append('photo', parsedBlob.blob, parsedBlob.filename);
            photoRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
              method: 'POST',
              body: plainForm,
              signal: AbortSignal.timeout(8000),
            });
            photoData = (await photoRes.json()) as any;
          }

          if (photoData.ok && photoData.result?.message_id) {
            recordedIds.push(Number(photoData.result.message_id));
          }
        } else if (img.startsWith('https://')) {
          const photoRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              photo: img,
              caption: captionHtml,
              parse_mode: 'HTML',
            }),
            signal: AbortSignal.timeout(8000),
          });
          const photoData = (await photoRes.json()) as any;
          if (photoData.ok && photoData.result?.message_id) {
            recordedIds.push(Number(photoData.result.message_id));
          }
        }
      }

      if (recordedIds.length > 0) {
        await recordMessageIds(recordedIds);
        return { success: true, telegramMessageId: recordedIds[0], ticketCode };
      }
    }

    let res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: htmlText.slice(0, 3900),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(5000),
    });

    let data = (await res.json()) as any;
    if (!data.ok) {
      res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: plainText.slice(0, 3900),
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(5000),
      });
      data = (await res.json()) as any;
    }

    if (data.ok && data.result?.message_id) {
      const telegramMessageId = Number(data.result.message_id);
      await recordMessageIds([telegramMessageId]);
      return { success: true, telegramMessageId, ticketCode };
    }
  } catch (err) {
    console.warn('[Telegram Support Bridge] Failed to forward visitor message:', err);
  }

  return { success: false, ticketCode };
}

/**
 * Processes a single Telegram Update object (works from both Webhook POST and getUpdates polling).
 */
export async function processTelegramSupportUpdate(update: any): Promise<boolean> {
  const msg = update?.message;
  if (!msg || !msg.chat || msg.from?.is_bot) return false;

  const telegramMsgId = Number(msg.message_id);
  if (!telegramMsgId || processedTelegramMsgIds.has(telegramMsgId)) {
    return false;
  }

  const rawText = typeof msg.text === 'string' ? msg.text : typeof msg.caption === 'string' ? msg.caption : '';
  const trimmedText = rawText.trim();

  // Detect optional photo or image document attached by the support agent in Telegram
  let incomingPhotoFileId: string | null = null;
  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    if (largest?.file_id) {
      incomingPhotoFileId = String(largest.file_id);
    }
  } else if (
    msg.document?.file_id &&
    typeof msg.document?.mime_type === 'string' &&
    msg.document.mime_type.startsWith('image/')
  ) {
    incomingPhotoFileId = String(msg.document.file_id);
  }

  if (!trimmedText && !incomingPhotoFileId) return false;

  // Ignore non-reply bot commands
  if (trimmedText.startsWith('/') && !/^\/reply\b/i.test(trimmedText)) {
    return false;
  }

  const { botToken, chatId: authorizedChatId } = await resolveTelegramConfig();
  if (!authorizedChatId || String(msg.chat.id) !== String(authorizedChatId)) {
    return false;
  }

  await loadSupportState();

  // Ignore stale updates older than 6 hours when running stateless polling without Supabase
  if (typeof msg.date === 'number' && Date.now() - msg.date * 1000 > 6 * 60 * 60 * 1000) {
    return false;
  }

  let targetConversationId: string | null = null;
  let explicitTicketRequested = false;
  let replyContent = trimmedText;

  // 1. Check explicit /reply CS-XXXXXX message format
  const explicitMatch = trimmedText.match(/^\/reply\s+#?(CS-[A-Z0-9]{4,12})(?:\s+([\s\S]+))?$/i);
  if (explicitMatch) {
    explicitTicketRequested = true;
    const ticketCode = explicitMatch[1].toUpperCase();
    replyContent = (explicitMatch[2] || '').trim();
    const conv = await db.findConversationByTicketOrId(ticketCode);
    if (conv) {
      targetConversationId = conv.id;
    }
  }

  // 2. Check Telegram swipe-reply (reply_to_message)
  if (!targetConversationId && !explicitTicketRequested && msg.reply_to_message) {
    const repliedMsgId = String(msg.reply_to_message.message_id || '');
    if (repliedMsgId && inMemoryState.msgToConv[repliedMsgId]) {
      targetConversationId = inMemoryState.msgToConv[repliedMsgId];
    }

    if (!targetConversationId) {
      const parentText = String(msg.reply_to_message.text || msg.reply_to_message.caption || '');
      const ticketMatch = parentText.match(/#(CS-[A-Z0-9]{4,12})/i);
      if (ticketMatch) {
        explicitTicketRequested = true;
        const conv = await db.findConversationByTicketOrId(ticketMatch[1].toUpperCase());
        if (conv) {
          targetConversationId = conv.id;
        }
      }
    }
  }

  // 3. Fallback to most recently active open visitor conversation ONLY when no explicit ticket was targeted
  if (!targetConversationId && !explicitTicketRequested && inMemoryState.lastActiveConversationId) {
    const existing = await db.getConversationById(inMemoryState.lastActiveConversationId);
    if (existing && existing.status !== 'CLOSED') {
      targetConversationId = existing.id;
    }
  }

  if (!targetConversationId && !explicitTicketRequested) {
    const latestOpen = await db.getLatestOpenConversation();
    if (latestOpen) {
      targetConversationId = latestOpen.id;
    }
  }

  let incomingAttachments: string[] = [];
  if (incomingPhotoFileId && botToken) {
    const dataUrl = await downloadTelegramFileAsDataUrl(botToken, incomingPhotoFileId);
    if (dataUrl) {
      incomingAttachments = [dataUrl];
    }
  }

  if (!targetConversationId || (!replyContent && incomingAttachments.length === 0)) {
    return false;
  }

  const deterministicMessageId = `tg_${telegramMsgId}`;
  const savedMessage = await db.addMessage(
    targetConversationId,
    SenderType.SUPPORT_AGENT,
    replyContent,
    deterministicMessageId,
    incomingAttachments
  );

  processedTelegramMsgIds.add(telegramMsgId);

  if (savedMessage) {
    const conv = await db.getConversationById(targetConversationId);
    if (conv) {
      inMemoryState.lastActiveConversationId = conv.id;
      if (isSupabaseConfigured()) {
        await saveSystemSettingToSupabase(`support_conv_${conv.visitorId}`, conv).catch(() => {});
      }
      broadcastConversationMessage(conv.id, conv.visitorId, savedMessage);
    }
    await persistSupportState();
    return true;
  }

  return false;
}

/**
 * Syncs incoming replies from Telegram Bot API (short poll timeout=0 so it never blocks or conflicts).
 */
export async function syncTelegramSupportReplies(force = false): Promise<number> {
  if (webhookDetected) return 0;

  const now = Date.now();
  if (!force && now - lastSyncAt < 1200) {
    return 0;
  }

  if (syncInFlight) {
    return syncInFlight;
  }

  syncInFlight = (async () => {
    lastSyncAt = Date.now();
    try {
      const { botToken } = await resolveTelegramConfig();
      if (!botToken) return 0;

      await loadSupportState();

      // On stateless Vercel without Supabase, don't advance Telegram's server offset
      // so any serverless instance can still see recent replies; deduplication uses deterministic id `tg_<id>`.
      const isStatelessVercel = process.env.VERCEL === '1' && !isSupabaseConfigured();
      const offsetParam = !isStatelessVercel && inMemoryState.lastUpdateId > 0
        ? `&offset=${inMemoryState.lastUpdateId + 1}`
        : '';

      const url = `https://api.telegram.org/bot${botToken}/getUpdates?limit=30&timeout=0${offsetParam}&allowed_updates=${encodeURIComponent(JSON.stringify(['message']))}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      const data = (await res.json()) as any;

      if (!data.ok) {
        if (String(data.description || '').toLowerCase().includes('webhook')) {
          webhookDetected = true;
        }
        return 0;
      }

      const updates = Array.isArray(data.result) ? data.result : [];
      let processedCount = 0;
      let maxUpdateId = inMemoryState.lastUpdateId;

      for (const upd of updates) {
        if (typeof upd.update_id === 'number' && upd.update_id > maxUpdateId) {
          maxUpdateId = upd.update_id;
        }
        const handled = await processTelegramSupportUpdate(upd);
        if (handled) {
          processedCount++;
        }
      }

      if (!isStatelessVercel && maxUpdateId > inMemoryState.lastUpdateId) {
        inMemoryState.lastUpdateId = maxUpdateId;
        await persistSupportState();
      }

      return processedCount;
    } catch {
      return 0;
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}
