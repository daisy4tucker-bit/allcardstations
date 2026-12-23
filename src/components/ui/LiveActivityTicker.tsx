import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, ShieldCheck, ArrowRight, ArrowLeftRight, Activity, CheckCircle2, Lock } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface LiveEvent {
  id: string;
  type: 'purchased' | 'verified' | 'swapped';
  brand: string;
  amount: string;
  location: string;
  timeAgo: string;
  swapTarget?: string;
}

const INITIAL_EVENTS: LiveEvent[] = [
  { id: '1', type: 'purchased', brand: 'Apple Store Gift Card', amount: '$50 USD', location: 'California, US', timeAgo: '12s ago' },
  { id: '2', type: 'swapped', brand: 'Steam Wallet Card', amount: '$100 USD', location: 'London, UK', timeAgo: '18s ago', swapTarget: 'Amazon eGift Card' },
  { id: '3', type: 'verified', brand: 'PlayStation Network Card', amount: '$100 USD', location: 'London, UK', timeAgo: '28s ago' },
  { id: '4', type: 'purchased', brand: 'Xbox Digital Gift Card', amount: '$25 USD', location: 'Texas, US', timeAgo: '41s ago' },
  { id: '5', type: 'swapped', brand: 'Apple Gift Card', amount: '$200 USD', location: 'Sydney, AU', timeAgo: '50s ago', swapTarget: 'Visa Prepaid Card' },
  { id: '6', type: 'verified', brand: 'Amazon eGift Card', amount: '$100 USD', location: 'Toronto, CA', timeAgo: '55s ago' },
  { id: '7', type: 'purchased', brand: 'Steam Wallet Card', amount: '$20 USD', location: 'Berlin, DE', timeAgo: '1m ago' },
  { id: '8', type: 'swapped', brand: 'Google Play Gift Card', amount: '$50 USD', location: 'Paris, FR', timeAgo: '1m ago', swapTarget: 'PlayStation Network' },
  { id: '9', type: 'verified', brand: 'Target GiftCard', amount: '$50 USD', location: 'New York, US', timeAgo: '1m ago' },
  { id: '10', type: 'purchased', brand: 'Netflix Subscription Card', amount: '$30 USD', location: 'Sydney, AU', timeAgo: '2m ago' },
  { id: '11', type: 'swapped', brand: 'Razer Gold ePin', amount: '$150 USD', location: 'Tokyo, JP', timeAgo: '2m ago', swapTarget: 'Steam Wallet' },
  { id: '12', type: 'verified', brand: 'Google Play Gift Card', amount: '$50 USD', location: 'Frankfurt, DE', timeAgo: '2m ago' },
];

export interface LiveActivityTickerProps {
  giftCardsPurchased: number;
  giftCardsVerified: number;
  todayPurchased?: number;
  todayVerified?: number;
  showButtons?: boolean;
}

export const LiveActivityTicker: React.FC<LiveActivityTickerProps> = ({
  giftCardsPurchased,
  giftCardsVerified,
  todayPurchased = 300 + Math.floor(Math.random() * 251),
  todayVerified = 300 + Math.floor(Math.random() * 251),
  showButtons = true,
}) => {
  const { t } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [fade, setFade] = useState(true);

  // Live update flash animations
  const [purchasedFlash, setPurchasedFlash] = useState(false);
  const [verifiedFlash, setVerifiedFlash] = useState(false);

  useEffect(() => {
    setPurchasedFlash(true);
    const timer = setTimeout(() => setPurchasedFlash(false), 1200);
    return () => clearTimeout(timer);
  }, [todayPurchased, giftCardsPurchased]);

  useEffect(() => {
    setVerifiedFlash(true);
    const timer = setTimeout(() => setVerifiedFlash(false), 1200);
    return () => clearTimeout(timer);
  }, [todayVerified, giftCardsVerified]);

  useEffect(() => {
    if (isPaused) return;

    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % INITIAL_EVENTS.length);
        setFade(true);
      }, 150);
    }, 4000);

    return () => clearInterval(interval);
  }, [isPaused]);

  const playSwapBeep = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1180, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
      osc.onended = () => {
        ctx.close().catch(() => {});
      };
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  };

  const currentEvent = INITIAL_EVENTS[currentIndex];

  return (
    <div 
      id="live-activity-ticker-container"
      className="w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 sm:p-4 text-slate-900 dark:text-white shadow-xs dark:shadow-none space-y-2.5 transition-all"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Top Bar: Live Status + Daily Metrics + Primary Actions */}
      <div className="flex flex-col gap-2.5">
        {/* Mobile & Tablet (< lg): LIVE TODAY badge + 2x2 grid with Swap Card at the intersection */}
        <div className="lg:hidden space-y-2.5">
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px] shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="font-mono uppercase font-bold tracking-wider">{t('ticker.liveToday')}</span>
            </div>
          </div>

          {showButtons ? (
            <div className="relative grid grid-cols-2 gap-x-2.5 gap-y-6">
              {/* Top-Left: Today's Orders Counter */}
              <div className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border transition-colors ${
                purchasedFlash
                  ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700'
                  : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
              }`}>
                <ShoppingBag className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
                <span className="text-slate-500 dark:text-slate-400 font-medium text-xs">Orders:</span>
                <span className="font-bold text-slate-900 dark:text-white font-mono text-xs sm:text-sm">
                  {todayPurchased.toLocaleString()}
                </span>
              </div>

              {/* Top-Right: Today's Checks Counter */}
              <div className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border transition-colors ${
                verifiedFlash
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700'
                  : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
              }`}>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-slate-500 dark:text-slate-400 font-medium text-xs">Checks:</span>
                <span className="font-bold text-[#2563EB] dark:text-blue-400 font-mono text-xs sm:text-sm">
                  {todayVerified.toLocaleString()}
                </span>
              </div>

              {/* Bottom-Left: Buy Gift Card */}
              <Link
                to="/gift-cards"
                id="ticker-buy-gift-card-mobile-btn"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-95 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0 text-white" />
                <span>{t('card.buyGiftCard')}</span>
              </Link>

              {/* Bottom-Right: Check Card Status */}
              <Link
                to="/validate"
                id="ticker-validate-card-mobile-btn"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-white" />
                <span>{t('card.checkCardStatus')}</span>
              </Link>

              {/* Center Intersection Point: Warm Amber/Gold Swap Card Now Button with Beep Effect */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-amber-400/65 animate-ping pointer-events-none"
                />
                <Link
                  to="/swap"
                  id="ticker-swap-card-intersection-btn"
                  onClick={playSwapBeep}
                  className="relative inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-600 hover:from-amber-700 hover:via-amber-600 hover:to-yellow-700 active:scale-95 text-white font-['Space_Grotesk',sans-serif] font-bold tracking-wide text-[11px] sm:text-xs border-2 border-white dark:border-slate-900 shadow-lg shadow-amber-600/35 transition-all cursor-pointer whitespace-nowrap [text-shadow:0_1px_1px_rgba(120,53,15,0.35)]"
                >
                  <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-green-400 border-2 border-red-600 shadow-[0_0_6px_rgba(220,38,38,0.65)]" />
                  </span>
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0 text-white" />
                  <span>{t('hero.swapBtn')}</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                purchasedFlash
                  ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700'
                  : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
              }`}>
                <ShoppingBag className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
                <span className="text-slate-500 dark:text-slate-400 font-medium text-xs">Orders:</span>
                <span className="font-bold text-slate-900 dark:text-white font-mono text-xs sm:text-sm">
                  {todayPurchased.toLocaleString()}
                </span>
              </div>
              <div className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                verifiedFlash
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700'
                  : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
              }`}>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-slate-500 dark:text-slate-400 font-medium text-xs">Checks:</span>
                <span className="font-bold text-[#2563EB] dark:text-blue-400 font-mono text-xs sm:text-sm">
                  {todayVerified.toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Desktop (lg+): Horizontal Bar with Swap Card situated at center */}
        <div className="hidden lg:flex items-center justify-between gap-3">
          {/* Left: Live Indicator & Daily Metrics */}
          <div className="flex items-center gap-3 text-xs">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px] shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="font-mono uppercase font-bold tracking-wider">{t('ticker.liveToday')}</span>
            </div>

            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border transition-colors ${
              purchasedFlash
                ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
            }`}>
              <ShoppingBag className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
              <span className="text-slate-500 dark:text-slate-400 font-medium text-xs">Orders:</span>
              <span className="font-bold text-slate-900 dark:text-white font-mono text-sm">
                {todayPurchased.toLocaleString()}
              </span>
            </div>

            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border transition-colors ${
              verifiedFlash
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
            }`}>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-slate-500 dark:text-slate-400 font-medium text-xs">Checks:</span>
              <span className="font-bold text-[#2563EB] dark:text-blue-400 font-mono text-sm">
                {todayVerified.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Right: Action Buttons with Swap Card centered at intersection */}
          {showButtons && (
            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/gift-cards"
                id="ticker-buy-gift-card-btn"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-95 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0 text-white" />
                <span>{t('card.buyGiftCard')}</span>
              </Link>

              <div className="relative inline-flex">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-amber-400/60 animate-ping pointer-events-none"
                />
                <Link
                  to="/swap"
                  id="ticker-swap-card-btn"
                  onClick={playSwapBeep}
                  className="relative inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-600 hover:from-amber-700 hover:via-amber-600 hover:to-yellow-700 active:scale-95 text-white font-['Space_Grotesk',sans-serif] font-bold tracking-wide text-xs shadow-md shadow-amber-600/30 hover:shadow-lg transition-all cursor-pointer whitespace-nowrap [text-shadow:0_1px_1px_rgba(120,53,15,0.35)]"
                >
                  <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-green-400 border-2 border-red-600 shadow-[0_0_6px_rgba(220,38,38,0.65)]" />
                  </span>
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0 text-white" />
                  <span>{t('hero.swapBtn')}</span>
                </Link>
              </div>

              <Link
                to="/validate"
                id="ticker-validate-card-btn"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-white" />
                <span>{t('card.checkCardStatus')}</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Bar: Streamlined Modest Live Card Transaction Feed */}
      <div className="rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 p-2 sm:px-3 flex items-center justify-between gap-2 text-xs">
        
        {/* Stream event */}
        <div className="w-full flex items-center gap-2 overflow-hidden">
          <div className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
            <Activity className="w-3 h-3 text-amber-500 animate-pulse" />
            <span className="hidden sm:inline">Stream:</span>
          </div>

          <div 
            className={`w-full flex items-center justify-between gap-1.5 transition-all duration-300 min-w-0 ${
              fade ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              {currentEvent.type === 'purchased' ? (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-[#2563EB] dark:text-blue-200 font-bold text-[10px] shrink-0">
                  PURCHASED
                </span>
              ) : currentEvent.type === 'swapped' ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/50 font-bold text-[10px] shrink-0">
                  <span>SWAPPED</span>
                  <ArrowRight className="w-2.5 h-2.5" />
                  <span className="truncate max-w-[110px]">{currentEvent.swapTarget}</span>
                </span>
              ) : (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] shrink-0">
                  VERIFIED
                </span>
              )}

              <span className="font-semibold text-slate-800 dark:text-slate-100 text-xs truncate">
                {currentEvent.type === 'swapped' ? `From ${currentEvent.brand}` : currentEvent.brand}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 font-mono font-bold text-xs shrink-0">
                {currentEvent.amount}
              </span>

              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono shrink-0">
                {currentEvent.timeAgo}
              </span>
            </div>
          </div>
        </div>

        {/* Reassurance tags on larger displays */}
        <div className="hidden lg:flex items-center gap-3 text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3 h-3" />
            {t('hero.instantEdelivery')}
          </span>
          <span className="flex items-center gap-1">
            <Lock className="w-3 h-3 text-[#2563EB]" />
            {t('hero.encrypted')}
          </span>
        </div>

      </div>
    </div>
  );
};
