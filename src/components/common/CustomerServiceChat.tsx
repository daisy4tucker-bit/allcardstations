import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Send,
  X,
  User,
  AlertCircle,
  Loader2,
  RefreshCw,
  ImagePlus,
  Download,
  Maximize2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { apiRequest } from '../../services/api';
import { maskErrorMessage } from '../../utils/errorMasker';

const OPEN_EVENT = 'allcardstatus:open-customer-service-chat';
const VISITOR_ID_KEY = 'allcardstatus_support_visitor_id';
const VISITOR_META_KEY = 'allcardstatus_support_visitor_meta';
const LAST_SEEN_COUNT_KEY = 'allcardstatus_support_seen_count';
const MAX_ATTACHMENTS_PER_MSG = 4;

interface ChatMessage {
  id: string;
  conversationId: string;
  senderType: 'CUSTOMER' | 'SUPPORT_AGENT' | 'AI_ASSISTANT';
  message: string;
  attachments?: string[];
  createdAt: string;
}

interface SupportConversation {
  id: string;
  visitorId: string;
  status: 'OPEN' | 'WAITING' | 'CLOSED';
  ticketCode?: string;
  messages: ChatMessage[];
}

function isSafeImageSrc(src: unknown): src is string {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  return (
    /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) ||
    /^https:\/\/[^\s<>"']+$/i.test(trimmed)
  );
}

async function compressChatImageFile(file: File): Promise<string> {
  const readAsDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected image.'));
      reader.readAsDataURL(blob);
    });

  const rawDataUrl = await readAsDataUrl(file);

  // Keep compact GIF animations untouched if reasonably small
  if (file.type === 'image/gif' && file.size <= 550 * 1024) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      let { width, height } = img;

      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Use JPEG compression for photos/screenshots so multi-image uploads stay fast
      const compressed = canvas.toDataURL('image/jpeg', 0.84);
      resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return `vis_${Date.now()}`;
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.trim()) return existing.trim();
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `vis_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
        : `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VISITOR_ID_KEY, generated);
    return generated;
  } catch {
    return `vis_${Date.now().toString(36)}`;
  }
}

function loadVisitorMeta(): { name: string; email: string } {
  if (typeof window === 'undefined') return { name: '', email: '' };
  try {
    const raw = localStorage.getItem(VISITOR_META_KEY);
    if (!raw) return { name: '', email: '' };
    const parsed = JSON.parse(raw);
    return {
      name: typeof parsed?.name === 'string' ? parsed.name : '',
      email: typeof parsed?.email === 'string' ? parsed.email : '',
    };
  } catch {
    return { name: '', email: '' };
  }
}

function mergeMessages(existing: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const m of existing) {
    byId.set(m.id, m);
  }
  for (const m of incoming) {
    byId.set(m.id, m);
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

function formatMessageTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const openCustomerServiceChat = () => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_EVENT));
};

export const CustomerServiceChat: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);
  const [visitorId] = useState<string>(() => getOrCreateVisitorId());
  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const initialMeta = useMemo(() => loadVisitorMeta(), []);
  const [visitorName, setVisitorName] = useState(initialMeta.name);
  const [visitorEmail, setVisitorEmail] = useState(initialMeta.email);
  const [showProfileBar, setShowProfileBar] = useState(false);

  const isOpenRef = useRef(isOpen);
  const conversationIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    conversationIdRef.current = conversation?.id || null;
  }, [conversation?.id]);

  // Pre-fill visitor contact info from authenticated account if empty
  useEffect(() => {
    if (!user) return;
    const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    if (fullName && !visitorName) {
      setVisitorName(fullName);
    }
    if (user.email && !visitorEmail) {
      setVisitorEmail(user.email);
    }
  }, [user, visitorName, visitorEmail]);

  // Persist optional guest name/email locally
  useEffect(() => {
    try {
      localStorage.setItem(
        VISITOR_META_KEY,
        JSON.stringify({ name: visitorName.trim(), email: visitorEmail.trim() })
      );
    } catch {
      // Ignore storage failures
    }
  }, [visitorName, visitorEmail]);

  // Listen for global open triggers (Footer, Contact page, ValidateCard Help button)
  useEffect(() => {
    const handleOpen = () => {
      setIsOpen(true);
      setUnreadCount(0);
    };
    window.addEventListener(OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_EVENT, handleOpen);
  }, []);

  const syncConversation = useCallback(
    async (withTelegramSync: boolean, showSpinner = false) => {
      if (showSpinner) {
        setIsLoading(true);
      }
      try {
        const query = `/support/conversations?visitorId=${encodeURIComponent(visitorId)}${
          withTelegramSync ? '&sync=1' : ''
        }`;
        const data = await apiRequest<{ conversation: SupportConversation }>(query, {
          method: 'GET',
        });
        const conv = data.conversation;
        if (!conv) return;

        setConversation(conv);
        setErrorMsg(null);

        const incoming = Array.isArray(conv.messages) ? conv.messages : [];
        setMessages((prev) => {
          const merged = mergeMessages(prev, incoming);

          if (!isOpenRef.current) {
            const seenCount = Number(localStorage.getItem(LAST_SEEN_COUNT_KEY) || '0');
            const agentMsgs = merged.filter((m) => m.senderType === 'SUPPORT_AGENT');
            if (agentMsgs.length > seenCount) {
              setUnreadCount(agentMsgs.length - seenCount);
            }
          } else {
            const agentCount = merged.filter((m) => m.senderType === 'SUPPORT_AGENT').length;
            try {
              localStorage.setItem(LAST_SEEN_COUNT_KEY, String(agentCount));
            } catch {
              // Ignore
            }
            setUnreadCount(0);
          }

          return merged;
        });
      } catch (err) {
        if (showSpinner) {
          setErrorMsg(
            maskErrorMessage(
              err,
              'Unable to reach Customer Service right now. Please retry.'
            )
          );
        }
      } finally {
        if (showSpinner) {
          setIsLoading(false);
        }
      }
    },
    [visitorId]
  );

  // Load initial conversation when drawer opens, or silently once on mount if visitor previously chatted
  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      syncConversation(true, messages.length === 0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 80);
    } else {
      const hasCustomerMsg = messages.some((m) => m.senderType === 'CUSTOMER');
      if (!conversation && localStorage.getItem(VISITOR_ID_KEY)) {
        if (hasCustomerMsg) {
          syncConversation(true, false);
        }
      }
    }
  }, [isOpen, syncConversation]);

  // Real-time WebSocket subscription (works on persistent Node/Express server)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hasCustomerHistory = messages.some((m) => m.senderType === 'CUSTOMER');
    if (!isOpen && !hasCustomerHistory) return;

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let heartbeatTimer: number | null = null;
    let attempts = 0;
    let everConnected = false;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const convIdParam = conversationIdRef.current
        ? `&conversationId=${encodeURIComponent(conversationIdRef.current)}`
        : '';
      const wsUrl = `${protocol}//${window.location.host}/ws/support?visitorId=${encodeURIComponent(
        visitorId
      )}${convIdParam}`;

      try {
        const socket = new WebSocket(wsUrl);
        wsRef.current = socket;

        socket.onopen = () => {
          everConnected = true;
          attempts = 0;
          setWsConnected(true);
          socket.send(
            JSON.stringify({
              type: 'subscribe',
              visitorId,
              conversationId: conversationIdRef.current || undefined,
            })
          );
          if (heartbeatTimer) window.clearInterval(heartbeatTimer);
          heartbeatTimer = window.setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'ping' }));
            }
          }, 25000);
        };

        socket.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data);
            if (
              payload?.type === 'message:new' &&
              payload.message &&
              typeof payload.message.id === 'string' &&
              typeof payload.message.message === 'string'
            ) {
              const incomingMsg = payload.message as ChatMessage;
              setMessages((prev) => mergeMessages(prev, [incomingMsg]));
              if (!isOpenRef.current && incomingMsg.senderType === 'SUPPORT_AGENT') {
                setUnreadCount((c) => c + 1);
              } else if (isOpenRef.current && incomingMsg.senderType === 'SUPPORT_AGENT') {
                setMessages((curr) => {
                  const agentCount = curr.filter((m) => m.senderType === 'SUPPORT_AGENT').length;
                  try {
                    localStorage.setItem(LAST_SEEN_COUNT_KEY, String(agentCount));
                  } catch {
                    // Ignore
                  }
                  return curr;
                });
              }
            }
          } catch {
            // Ignore malformed socket messages
          }
        };

        socket.onclose = () => {
          setWsConnected(false);
          if (heartbeatTimer) {
            window.clearInterval(heartbeatTimer);
            heartbeatTimer = null;
          }
          if (!cancelled) {
            // If running on serverless (e.g. Vercel) where WebSockets aren't available, fall back quietly to HTTP live sync
            if (!everConnected && attempts >= 1) {
              return;
            }
            const delay = Math.min(10000, 1500 * Math.pow(2, attempts));
            attempts += 1;
            reconnectTimer = window.setTimeout(connect, delay);
          }
        };

        socket.onerror = () => {
          setWsConnected(false);
        };
      } catch {
        setWsConnected(false);
      }
    };

    connect();

    return () => {
      cancelled = true;
      setWsConnected(false);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore
        }
        wsRef.current = null;
      }
    };
  }, [isOpen, visitorId, conversation?.id]);

  // Keep WebSocket subscription updated once conversationId is resolved
  useEffect(() => {
    if (
      wsRef.current &&
      wsRef.current.readyState === WebSocket.OPEN &&
      conversation?.id
    ) {
      wsRef.current.send(
        JSON.stringify({
          type: 'subscribe',
          visitorId,
          conversationId: conversation.id,
        })
      );
    }
  }, [conversation?.id, visitorId]);

  // Fallback / serverless live sync (ensures real-time Telegram replies arrive on serverless hosts like Vercel too)
  useEffect(() => {
    const hasCustomerMsg = messages.some((m) => m.senderType === 'CUSTOMER');
    if (!isOpen && !hasCustomerMsg) return;

    const intervalMs = isOpen ? (wsConnected ? 4500 : 2500) : 8000;
    const timer = window.setInterval(() => {
      syncConversation(true, false);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isOpen, wsConnected, messages, syncConversation]);

  // Auto-scroll to latest message (including when mobile virtual keyboard resizes visualViewport)
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length, pendingImages.length]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || !window.visualViewport) return;
    const handleViewportResize = () => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    };
    window.visualViewport.addEventListener('resize', handleViewportResize);
    return () => window.visualViewport?.removeEventListener('resize', handleViewportResize);
  }, [isOpen]);

  const processSelectedFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setErrorMsg('Please select image files (PNG, JPG, WebP, or GIF).');
      return;
    }

    const remainingSlots = MAX_ATTACHMENTS_PER_MSG - pendingImages.length;
    if (remainingSlots <= 0) {
      setErrorMsg(`You can attach up to ${MAX_ATTACHMENTS_PER_MSG} images per message.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    setIsProcessingImages(true);
    setErrorMsg(null);

    try {
      const processed: string[] = [];
      for (const file of toProcess) {
        if (file.size > 15 * 1024 * 1024) {
          setErrorMsg('One or more images exceed the 15MB limit.');
          continue;
        }
        const dataUrl = await compressChatImageFile(file);
        if (isSafeImageSrc(dataUrl)) {
          processed.push(dataUrl);
        }
      }

      if (processed.length > 0) {
        setPendingImages((prev) => [...prev, ...processed].slice(0, MAX_ATTACHMENTS_PER_MSG));
      }
    } catch {
      setErrorMsg('Failed to process selected image. Please try another photo.');
    } finally {
      setIsProcessingImages(false);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processSelectedFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imageFiles.push(f);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await processSelectedFiles(imageFiles);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      await processSelectedFiles(e.dataTransfer.files);
    }
  };

  const removePendingImage = (idx: number) => {
    setPendingImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
    const attachmentsToSend = [...pendingImages];
    if ((!text && attachmentsToSend.length === 0) || isSending || isProcessingImages) return;

    setIsSending(true);
    setErrorMsg(null);

    try {
      let activeConvId = conversation?.id;
      if (!activeConvId) {
        const initData = await apiRequest<{ conversation: SupportConversation }>(
          `/support/conversations?visitorId=${encodeURIComponent(visitorId)}`,
          { method: 'GET' }
        );
        if (initData.conversation) {
          setConversation(initData.conversation);
          activeConvId = initData.conversation.id;
          setMessages((prev) => mergeMessages(prev, initData.conversation.messages || []));
        }
      }

      if (!activeConvId) {
        throw new Error('Could not start support session. Please try again.');
      }

      const res = await apiRequest<{
        message: ChatMessage & { ticketCode?: string; telegramDelivered?: boolean };
      }>('/support/messages', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId,
          senderType: 'CUSTOMER',
          message: text,
          attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
          visitorName: visitorName.trim() || undefined,
          visitorEmail: visitorEmail.trim() || undefined,
          pagePath: typeof window !== 'undefined' ? window.location.pathname : '/',
        }),
      });

      if (res.message) {
        setMessages((prev) => mergeMessages(prev, [res.message]));
      }
      setDraft('');
      setPendingImages([]);
    } catch (err) {
      setErrorMsg(
        maskErrorMessage(err, 'Message could not be sent right now. Please try again.')
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const ticketLabel =
    conversation?.ticketCode ||
    (conversation?.id
      ? `CS-${conversation.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}`
      : null);

  const canSend = Boolean(draft.trim() || pendingImages.length > 0) && !isSending && !isProcessingImages;

  return (
    <>
      {/* Compact Floating 24/7 Support Badge Launcher */}
      {!isOpen && (
        <button
          type="button"
          id="customer-service-launcher-btn"
          onClick={() => {
            setIsOpen(true);
            setUnreadCount(0);
          }}
          title="24/7 Customer Service"
          aria-label="Open 24/7 Customer Service chat"
          className="group fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 sm:bottom-5 sm:right-5 z-40 w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] rounded-full bg-white hover:scale-105 active:scale-95 border-[2.5px] border-[#06B6D4] shadow-lg shadow-slate-900/20 flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] focus-visible:ring-offset-2"
        >
          <svg
            viewBox="0 0 64 64"
            className="w-[44px] h-[44px] sm:w-[48px] sm:h-[48px] pointer-events-none select-none"
            aria-hidden="true"
          >
            {/* Headset headband */}
            <path
              d="M15 32 C15 19, 22 12, 32 12 C42 12, 49 19, 49 32"
              fill="none"
              stroke="#1E293B"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* Left earcup */}
            <rect x="11.5" y="27" width="5.5" height="10" rx="2.75" fill="#1E293B" />
            {/* Right earcup */}
            <rect x="47" y="27" width="5.5" height="10" rx="2.75" fill="#1E293B" />
            {/* Microphone boom */}
            <path
              d="M49.5 36.5 C48.5 45, 43 49.5, 36.5 50"
              fill="none"
              stroke="#1E293B"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="35.5" cy="50" r="2.3" fill="#1E293B" />

            {/* Speech bubble */}
            <path
              d="M32 17 C23.2 17 17.5 22.7 17.5 30.2 C17.5 34.4 19.3 37.8 22.1 40.1 L19.8 46.8 L27.2 43.2 C28.7 43.6 30.3 43.8 32 43.8 C40.8 43.8 46.5 38.1 46.5 30.2 C46.5 22.7 40.8 17 32 17 Z"
              fill="#0891B2"
            />

            {/* 24/7 Support crisp centered label */}
            <text
              x="32"
              y="30"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10.5"
              fontWeight="800"
              fontStyle="italic"
              fontFamily="system-ui, -apple-system, sans-serif"
              letterSpacing="-0.4"
            >
              24/7
            </text>
            <text
              x="32"
              y="38.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="6.5"
              fontWeight="700"
              fontStyle="italic"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Support
            </text>
          </svg>

          {/* Live Online Status Dot (Bottom-Right) */}
          <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white shadow-xs" />
          </span>

          {/* Unread Reply Count Badge (Top-Right) */}
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-none flex items-center justify-center border-2 border-white shadow-sm tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Real-Time Customer Service Chat Drawer (Full mobile sheet -> Docked desktop popover) */}
      {isOpen && (
        <section
          id="customer-service-chat-drawer"
          aria-label="Customer Service Live Chat"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) setIsDraggingOver(false);
          }}
          onDrop={handleDrop}
          className={`fixed inset-0 sm:inset-auto sm:bottom-5 sm:right-5 z-50 w-full sm:w-[390px] md:w-[410px] h-[100dvh] sm:h-[min(600px,calc(100dvh-2.5rem))] sm:max-h-[calc(100dvh-2.5rem)] flex flex-col rounded-none sm:rounded-2xl bg-white dark:bg-slate-900 border-0 sm:border shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-150 ${
            isDraggingOver
              ? 'sm:border-[#2563EB] ring-2 ring-[#2563EB]/40'
              : 'sm:border-slate-200 sm:dark:border-slate-800'
          }`}
        >
          {/* Header */}
          <header className="bg-slate-900 dark:bg-slate-950 text-white px-3.5 sm:px-4 pt-[calc(0.875rem+env(safe-area-inset-top))] pb-3.5 sm:py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <h2 className="text-sm font-bold text-white leading-tight truncate">
                    Customer Service
                  </h2>
                  {ticketLabel && (
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
                      #{ticketLabel}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                      wsConnected ? 'bg-emerald-400' : 'bg-blue-400'
                    }`}
                  />
                  <span className="truncate">
                    {wsConnected ? 'Live Agent Desk' : t('footer.liveChat')}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowProfileBar((v) => !v)}
                title="Your contact info"
                aria-label="Toggle your contact details"
                className={`min-w-[38px] min-h-[38px] p-2 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  showProfileBar
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <User className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => syncConversation(true, false)}
                title="Refresh messages"
                aria-label="Refresh messages"
                className="min-w-[38px] min-h-[38px] p-2 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                id="customer-service-close-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close Customer Service chat"
                className="min-w-[38px] min-h-[38px] p-2 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Optional Visitor Details Strip */}
          {showProfileBar && (
            <div className="px-3.5 sm:px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Optional contact details (shared with support)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Your name"
                  className="px-2.5 py-2 sm:py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                <input
                  type="email"
                  value={visitorEmail}
                  onChange={(e) => setVisitorEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="px-2.5 py-2 sm:py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>
          )}

          {/* Message Feed */}
          <div className="relative flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
            {isDraggingOver && (
              <div className="absolute inset-2 z-10 rounded-xl border-2 border-dashed border-[#2563EB] bg-blue-50/90 dark:bg-slate-900/90 flex flex-col items-center justify-center gap-1.5 pointer-events-none">
                <ImagePlus className="w-6 h-6 text-[#2563EB]" />
                <span className="text-xs font-bold text-[#2563EB]">
                  Drop images or screenshots to attach
                </span>
              </div>
            )}

            {isLoading && messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-2 py-8">
                <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
                <span className="text-xs font-medium">Connecting to Customer Service...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-8 px-4 space-y-1.5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Start a conversation with Customer Service
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Send messages, screenshots, or card photos directly to our live support desk.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isVisitor = msg.senderType === 'CUSTOMER';
                const safeImages = Array.isArray(msg.attachments)
                  ? msg.attachments.filter(isSafeImageSrc)
                  : [];

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isVisitor ? 'items-end' : 'items-start'}`}
                  >
                    {!isVisitor && (
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 px-1">
                        Customer Service
                      </span>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl overflow-hidden ${
                        safeImages.length > 0 && !msg.message
                          ? isVisitor
                            ? 'bg-[#2563EB] p-1.5 rounded-br-sm'
                            : 'bg-white dark:bg-slate-800 p-1.5 border border-slate-200 dark:border-slate-700 rounded-bl-sm shadow-2xs'
                          : isVisitor
                          ? 'bg-[#2563EB] text-white px-3.5 py-2.5 rounded-br-sm'
                          : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-bl-sm shadow-2xs'
                      }`}
                    >
                      {safeImages.length > 0 && (
                        <div
                          className={`grid gap-1.5 ${
                            safeImages.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                          } ${msg.message ? 'mb-2' : ''}`}
                        >
                          {safeImages.map((src, idx) => (
                            <button
                              key={`${msg.id}_img_${idx}`}
                              type="button"
                              onClick={() => setLightboxImage(src)}
                              aria-label="View attached image full size"
                              className="group relative block rounded-xl overflow-hidden bg-slate-900/10 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                            >
                              <img
                                src={src}
                                alt={`Attachment ${idx + 1}`}
                                className={`w-full object-cover ${
                                  safeImages.length === 1 ? 'max-h-56' : 'h-24'
                                }`}
                              />
                              <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-950/65 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                <Maximize2 className="w-3 h-3" />
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {msg.message && (
                        <div className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                          {msg.message}
                        </div>
                      )}
                    </div>

                    <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 px-1 tabular-nums">
                      {formatMessageTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })
            )}

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span className="truncate">{errorMsg}</span>
                </span>
                <button
                  type="button"
                  onClick={() => syncConversation(true, true)}
                  className="text-[11px] font-bold underline shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Pending Image Previews Strip */}
          {(pendingImages.length > 0 || isProcessingImages) && (
            <div className="px-3 pt-2.5 pb-1.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto shrink-0">
              {pendingImages.map((src, idx) => (
                <div
                  key={`pending_${idx}`}
                  className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800"
                >
                  <img
                    src={src}
                    alt={`Pending attachment ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePendingImage(idx)}
                    aria-label="Remove attached image"
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-900/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {isProcessingImages && (
                <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                </div>
              )}
            </div>
          )}

          {/* Message Input Composer */}
          <form
            onSubmit={handleSendMessage}
            className="px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-end gap-2 shrink-0"
          >
            <input
              ref={fileInputRef}
              id="customer-service-image-input"
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />
            <button
              type="button"
              id="customer-service-attach-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSending || pendingImages.length >= MAX_ATTACHMENTS_PER_MSG}
              title="Attach image or pic (up to 4)"
              aria-label="Attach image or photo"
              className="h-[42px] w-[42px] sm:h-[40px] sm:w-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <textarea
              ref={inputRef}
              id="customer-service-message-input"
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={
                pendingImages.length > 0 ? 'Add a caption (optional)...' : 'Write a message or attach pic...'
              }
              className="flex-1 min-h-[42px] sm:min-h-[40px] max-h-[112px] resize-none px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <button
              type="submit"
              id="customer-service-send-btn"
              disabled={!canSend}
              aria-label="Send message"
              className="h-[42px] px-3.5 sm:h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </form>
        </section>
      )}

      {/* Full-Size Image Lightbox */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Attached image preview"
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[60] bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[92dvh] flex flex-col items-center gap-3"
          >
            <div className="flex items-center justify-end gap-2 w-full">
              <a
                href={lightboxImage}
                download={`customer-service-image-${Date.now()}.jpg`}
                className="px-3 py-2 sm:py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Close image preview"
                className="min-w-[38px] min-h-[38px] p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxImage}
              alt="Full-size attachment"
              className="max-w-full max-h-[75dvh] rounded-xl object-contain shadow-2xl border border-slate-800"
            />
          </div>
        </div>
      )}
    </>
  );
};

export default CustomerServiceChat;
