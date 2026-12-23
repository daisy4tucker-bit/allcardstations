import type { Server as HttpServer, IncomingMessage } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { Message } from '../models/types.js';

interface TrackedSocket {
  ws: WebSocket;
  conversationId?: string;
  visitorId?: string;
}

const MAX_TOTAL_SOCKETS = 500;
const MAX_SOCKETS_PER_IP = 10;
const VALID_SOCKET_ID = /^[a-zA-Z0-9_-]{3,80}$/;

const clients = new Set<TrackedSocket>();
const ipCounts = new Map<string, number>();
let wss: WebSocketServer | null = null;

function getUpgradeClientIp(request: IncomingMessage): string {
  const fwd = request.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().replace(/^::ffff:/, '').slice(0, 45);
  }
  return (request.socket?.remoteAddress || 'unknown').replace(/^::ffff:/, '').slice(0, 45);
}

function isAllowedWsOrigin(request: IncomingMessage): boolean {
  const origin = request.headers.origin;
  if (!origin || typeof origin !== 'string') return true;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const hostname = parsed.hostname.toLowerCase();
    const reqHost = ((request.headers['x-forwarded-host'] as string) || request.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase()
      .replace(/:\d{1,5}$/, '');
    if (reqHost && hostname === reqHost) return true;
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    if (hostname === 'allcardstatus.com' || hostname.endsWith('.allcardstatus.com')) return true;
    if (hostname.endsWith('.run.app') || hostname.endsWith('.vercel.app')) return true;
    if (hostname === 'aistudio.google.com') return true;
    return false;
  } catch {
    return false;
  }
}

export function initRealtimeSupportWebSocket(server: HttpServer): void {
  if (wss) return;

  wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 });
  wss.on('error', (err) => {
    console.warn('[RealtimeSupportWS] WebSocket server error:', err?.message || err);
  });

  server.on('upgrade', (request: IncomingMessage, socket, head) => {
    socket.on('error', () => {
      // Ignore client upgrade socket reset errors
    });
    try {
      const url = new URL(request.url || '/', 'http://localhost');
      if (url.pathname !== '/ws/support') {
        return;
      }

      if (!isAllowedWsOrigin(request)) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }

      const clientIp = getUpgradeClientIp(request);
      const currentForIp = ipCounts.get(clientIp) || 0;
      if (clients.size >= MAX_TOTAL_SOCKETS || currentForIp >= MAX_SOCKETS_PER_IP) {
        socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
        socket.destroy();
        return;
      }

      wss?.handleUpgrade(request, socket, head, (ws) => {
        wss?.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
    const clientIp = getUpgradeClientIp(request);
    ipCounts.set(clientIp, (ipCounts.get(clientIp) || 0) + 1);
    const decrementIp = () => {
      const next = (ipCounts.get(clientIp) || 1) - 1;
      if (next <= 0) ipCounts.delete(clientIp);
      else ipCounts.set(clientIp, next);
    };

    let conversationId = '';
    let visitorId = '';

    try {
      const url = new URL(request.url || '/', 'http://localhost');
      const rawConv = (url.searchParams.get('conversationId') || '').trim();
      const rawVis = (url.searchParams.get('visitorId') || '').trim();
      if (VALID_SOCKET_ID.test(rawConv)) conversationId = rawConv;
      if (VALID_SOCKET_ID.test(rawVis)) visitorId = rawVis;
    } catch {
      // Ignore query parse failures
    }

    const tracked: TrackedSocket = {
      ws,
      conversationId: conversationId || undefined,
      visitorId: visitorId || undefined,
    };
    clients.add(tracked);

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'connected',
          conversationId: tracked.conversationId || null,
          visitorId: tracked.visitorId || null,
        })
      );
    }

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString());
        if (parsed?.type === 'subscribe') {
          if (typeof parsed.conversationId === 'string') {
            const candidate = parsed.conversationId.trim();
            if (VALID_SOCKET_ID.test(candidate)) {
              tracked.conversationId = candidate;
            }
          }
          if (typeof parsed.visitorId === 'string') {
            const candidate = parsed.visitorId.trim();
            if (VALID_SOCKET_ID.test(candidate)) {
              tracked.visitorId = candidate;
            }
          }
        } else if (parsed?.type === 'ping' && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      clients.delete(tracked);
      decrementIp();
    });

    ws.on('error', () => {
      clients.delete(tracked);
      decrementIp();
    });
  });
}

export function broadcastConversationMessage(
  conversationId: string,
  visitorId: string | undefined,
  message: Message
): void {
  const payload = JSON.stringify({
    type: 'message:new',
    conversationId,
    visitorId: visitorId || null,
    message,
  });

  for (const client of clients) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;

    const matchesConv = Boolean(client.conversationId && client.conversationId === conversationId);
    const matchesVisitor = Boolean(visitorId && client.visitorId && client.visitorId === visitorId);
    if (matchesConv || matchesVisitor) {
      try {
        client.ws.send(payload);
      } catch {
        // Ignore closed socket errors
      }
    }
  }
}

export function getActiveSupportSocketCount(): number {
  let count = 0;
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) count++;
  }
  return count;
}
