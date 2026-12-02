import React, { useState, useEffect } from 'react';
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Bot,
  Shield,
  ExternalLink,
  Copy,
  Check,
  X,
  Search,
  PlugZap,
  Unplug,
} from 'lucide-react';
import { Button } from '../ui/Button';

interface TelegramIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TelegramStatusState {
  isConfigured: boolean;
  source?: 'env' | 'database' | 'none';
  botUsername?: string | null;
  maskedToken?: string | null;
  chatIdHint?: string | null;
}

function getAuthHeaders(): HeadersInit {
  const token =
    localStorage.getItem('allcardstatus_token') ||
    localStorage.getItem('allcardvault_token') ||
    localStorage.getItem('allcardstation_token');

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const TelegramIntegrationModal: React.FC<TelegramIntegrationModalProps> = ({ isOpen, onClose }) => {
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pushingCards, setPushingCards] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusInfo, setStatusInfo] = useState<TelegramStatusState>({ isConfigured: false, source: 'none' });
  const [detectedChats, setDetectedChats] = useState<Array<{ id: string; label: string; type: string }>>([]);
  const [detectedBotUsername, setDetectedBotUsername] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadStatus = () => {
    setStatusLoading(true);
    fetch('/api/telegram/status', { headers: getAuthHeaders() })
      .then((res) => res.json())
      .then((data) => {
        setStatusInfo({
          isConfigured: Boolean(data.isConfigured),
          source: data.source || 'none',
          botUsername: data.botUsername || null,
          maskedToken: data.maskedToken || null,
          chatIdHint: data.chatIdHint || null,
        });
      })
      .catch(() => {
        setStatusInfo({ isConfigured: false, source: 'none' });
      })
      .finally(() => setStatusLoading(false));
  };

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    setDetectedChats([]);
    setDetectedBotUsername(null);
    loadStatus();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveAndConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/telegram/config', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          botToken: botToken.trim() || undefined,
          chatId: chatId.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({
          type: 'success',
          message: data.message || 'Telegram Bot connected and saved!',
        });
        setStatusInfo({
          isConfigured: true,
          source: data.source || 'database',
          botUsername: data.botUsername || null,
          maskedToken: data.maskedToken || null,
          chatIdHint: data.chatIdHint || null,
        });
      } else {
        setFeedback({
          type: 'error',
          message: data.message || data.error?.message || 'Could not connect Telegram bot.',
        });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Network error connecting to Telegram backend.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestNotification = async () => {
    setLoading(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          botToken: botToken.trim() || undefined,
          chatId: chatId.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({
          type: 'success',
          message: data.message || 'Test message successfully sent to Telegram!',
        });
      } else {
        setFeedback({
          type: 'error',
          message: data.message || data.error?.message || 'Failed to send test message to Telegram.',
        });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Network error connecting to Telegram backend.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePushAllCards = async () => {
    setPushingCards(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/telegram/push-cards', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          botToken: botToken.trim() || undefined,
          chatId: chatId.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({
          type: 'success',
          message: data.message || `Pushed ${data.pushedCount || 0} card(s) to Telegram!`,
        });
      } else {
        setFeedback({
          type: 'error',
          message: data.message || data.error?.message || 'Failed to push stored cards to Telegram.',
        });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Network error pushing cards to Telegram.',
      });
    } finally {
      setPushingCards(false);
    }
  };

  const handleDetectChatIds = async () => {
    setDetecting(true);
    setFeedback(null);
    setDetectedChats([]);

    try {
      const res = await fetch('/api/telegram/detect-chat', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          botToken: botToken.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.botUsername) {
        setDetectedBotUsername(String(data.botUsername));
      }
      if (res.ok && data.status === 'ok') {
        const chats = Array.isArray(data.chats) ? data.chats : [];
        setDetectedChats(chats);
        if (chats.length === 1) {
          setChatId(chats[0].id);
        }
        setFeedback({
          type: chats.length > 0 ? 'success' : 'error',
          message: data.message,
        });
      } else {
        setFeedback({
          type: 'error',
          message: data.message || data.error?.message || 'Unable to detect Telegram chats.',
        });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to query Telegram updates.',
      });
    } finally {
      setDetecting(false);
    }
  };

  const handleDisconnect = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/telegram/config', {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      setFeedback({
        type: 'success',
        message: data.message || 'Saved Telegram settings cleared.',
      });
      setStatusInfo({
        isConfigured: Boolean(data.isConfigured),
        source: data.source || 'none',
        botUsername: data.botUsername || null,
        maskedToken: data.maskedToken || null,
        chatIdHint: data.chatIdHint || null,
      });
    } catch {
      setFeedback({ type: 'error', message: 'Failed to clear Telegram configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const sampleEnvText = `TELEGRAM_BOT_TOKEN=${botToken.trim() || '123456789:ABCdefGHIjklMNOpqrsTUVwxyz'}\nTELEGRAM_CHAT_ID=${chatId.trim() || '-100123456789'}`;

  const copyEnvSample = () => {
    navigator.clipboard.writeText(sampleEnvText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 bg-[#2563EB] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Telegram Bot Instant Alerts</h3>
              <p className="text-xs text-blue-100">
                Receive every uploaded gift card, code, PIN, photo, and payment proof in Telegram
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-700 dark:text-slate-300">
          {/* Status Badge */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-[#2563EB] shrink-0" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white text-xs">Telegram Connection Status</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {statusLoading
                    ? 'Checking server & saved Admin Telegram settings...'
                    : statusInfo.isConfigured
                    ? `Connected via ${statusInfo.source === 'env' ? 'Vercel Environment Variables' : 'Saved Admin Config'}${
                        statusInfo.botUsername ? ` (@${statusInfo.botUsername})` : ''
                      }${statusInfo.chatIdHint ? ` · Chat ${statusInfo.chatIdHint}` : ''}`
                    : 'Not connected yet — enter your Bot Token & Chat ID below or set them in Vercel'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  statusInfo.isConfigured
                    ? 'bg-[#86A98D]/20 text-[#86A98D] border border-[#86A98D]/30'
                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                }`}
              >
                {statusInfo.isConfigured ? 'Active' : 'Action Required'}
              </span>
              {statusInfo.source === 'database' && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={saving}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center gap-1 cursor-pointer"
                  title="Disconnect saved Telegram credentials"
                >
                  <Unplug className="w-3 h-3" />
                  <span>Disconnect</span>
                </button>
              )}
            </div>
          </div>

          {/* Setup Guide */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
              Quick Setup (Vercel + Instant Connect)
            </h4>
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-600 dark:text-slate-400 pl-1 leading-relaxed">
              <li>
                Open Telegram, message <strong className="text-[#2563EB] dark:text-blue-400">@BotFather</strong> with{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#2563EB] font-mono">/newbot</code>{' '}
                (or copy your existing Bot Token via <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">/mybots</code>).
              </li>
              <li>
                Open your bot in Telegram and send it any message (or add it to your private Telegram alerts group).
              </li>
              <li>
                Paste the Bot Token below and click <strong>Detect Chat ID</strong> (or paste your numeric Chat ID), then click{' '}
                <strong>Save &amp; Connect Bot</strong>.
              </li>
              <li>
                For permanent alerts across future Vercel redeployments on <strong>allcardstatus.com</strong>, also add{' '}
                <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#2563EB] font-mono">TELEGRAM_BOT_TOKEN</code>{' '}
                and{' '}
                <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#2563EB] font-mono">TELEGRAM_CHAT_ID</code>{' '}
                in <strong>Vercel → Project Settings → Environment Variables</strong>.
              </li>
            </ol>
          </div>

          {/* Connect & Test Form */}
          <form
            onSubmit={handleSaveAndConnect}
            className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-4"
          >
            <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
              Connect &amp; Verify Telegram Bot
            </h4>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Telegram Bot Token {statusInfo.maskedToken ? `(Current: ${statusInfo.maskedToken})` : ''}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    placeholder="e.g. 123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                    className="flex-1 px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-[#2563EB] dark:text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleDetectChatIds}
                    disabled={detecting}
                    className="px-3 py-2 rounded-lg text-xs font-bold bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  >
                    {detecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>Detect Chat ID</span>
                  </button>
                </div>
              </div>

              {detectedChats.length > 0 && (
                <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 space-y-1.5">
                  <div className="text-[11px] font-bold text-blue-800 dark:text-blue-200">
                    Click a detected chat to auto-fill Chat ID:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detectedChats.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setChatId(c.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                          chatId === c.id
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-[#2563EB]'
                        }`}
                      >
                        {c.label} ({c.id})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Telegram Chat ID or Channel ID {statusInfo.chatIdHint ? `(Current: ${statusInfo.chatIdHint})` : ''}
                </label>
                <input
                  type="text"
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  placeholder="e.g. 987654321, -100123456789, or @channelname"
                  className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-[#2563EB] dark:text-white font-mono"
                />
                <div className="mt-2 p-2.5 rounded-lg bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/80 text-[11px] text-slate-600 dark:text-slate-400 space-y-1.5">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    Can&apos;t find your Chat ID? Two instant ways:
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {detectedBotUsername && (
                      <a
                        href={`https://t.me/${detectedBotUsername}?start=connect`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-[11px] transition-colors"
                      >
                        <span>Open @{detectedBotUsername} in Telegram → Press Start</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <a
                      href="https://t.me/userinfobot"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-semibold text-[11px] transition-colors"
                    >
                      <span>Open @userinfobot to see your numeric ID</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <p className="text-[10.5px] opacity-90">
                    After pressing <strong>Start</strong> on your bot (or sending any message to it), click <strong>Detect Chat ID</strong> above to auto-fill it.
                  </p>
                </div>
              </div>
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                  feedback.type === 'success'
                    ? 'bg-[#86A98D]/20 text-[#86A98D] border border-[#86A98D]/30'
                    : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={copyEnvSample}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#86A98D]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied Env Vars!' : 'Copy Vercel Env Vars'}</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={handlePushAllCards}
                  disabled={pushingCards || loading || saving}
                  variant="outline"
                  className="text-xs px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                >
                  {pushingCards ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{pushingCards ? 'Pushing...' : 'Push All Cards'}</span>
                </Button>

                <Button
                  type="button"
                  onClick={handleTestNotification}
                  disabled={loading || saving || pushingCards}
                  variant="outline"
                  className="text-xs px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Send Test</span>
                </Button>

                <Button
                  type="submit"
                  disabled={saving || loading || pushingCards}
                  className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs px-4 py-2 rounded-lg shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlugZap className="w-3.5 h-3.5" />}
                  <span>Save &amp; Connect Bot</span>
                </Button>
              </div>
            </div>
          </form>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <a
            href="https://core.telegram.org/bots"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 font-medium"
          >
            <span>Official Telegram Bot API Documentation</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <Button onClick={onClose} variant="outline" size="sm">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TelegramIntegrationModal;
