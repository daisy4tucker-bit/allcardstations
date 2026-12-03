import type { Server as HttpServer, IncomingMessage } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { Message } from '../models/types.js';

interface TrackedSocket {
  ws: WebSocket;
  conversationId?: string;
  visitorId?: string;
}

const clients = new Set<TrackedSocket>();
let wss: WebSocketServer | null = null;

export function initRealtimeSupportWebSocket(server: HttpServer): void {
  if (wss) return;

  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request: IncomingMessage, socket, head) => {
    try {
      const url = new URL(request.url || '/', 'http://localhost');
      if (url.pathname !== '/ws/support') {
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
    let conversationId = '';
    let visitorId = '';

    try {
      const url = new URL(request.url || '/', 'http://localhost');
      conversationId = (url.searchParams.get('conversationId') || '').trim();
      visitorId = (url.searchParams.get('visitorId') || '').trim();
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
          if (typeof parsed.conversationId === 'string' && parsed.conversationId.trim()) {
            tracked.conversationId = parsed.conversationId.trim();
          }
          if (typeof parsed.visitorId === 'string' && parsed.visitorId.trim()) {
            tracked.visitorId = parsed.visitorId.trim();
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
    });

    ws.on('error', () => {
      clients.delete(tracked);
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
