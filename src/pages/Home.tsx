import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowRight, 
  Sparkles, 
  ShieldCheck, 
  Zap, 
  CheckCircle2, 
  Lock, 
  ChevronRight,
  TrendingUp,
  Search,
  ShoppingBag,
  Activity,
  Tag,
  Gift,
  Star,
  ArrowLeftRight
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { SectionHeading } from '../components/ui/SectionHeading';
import { GiftCardCard } from '../components/cards/GiftCardCard';
import { StatsCard } from '../components/cards/StatsCard';
import { FeatureCard } from '../components/cards/FeatureCard';
import { CustomerReviews } from '../components/home/CustomerReviews';
import { LiveActivityTicker } from '../components/ui/LiveActivityTicker';
import { HeroLiveCardShowcase } from '../components/cards/HeroLiveCardShowcase';
import { PromotionalBanner } from '../components/common/PromotionalBanner';
import { SEO } from '../components/common/SEO';
import { SEO_CONFIG } from '../config/seo';
import { GIFT_CARDS } from '../data/brands';
import { FEATURES } from '../data/features';
import { CategoryType } from '../types/giftCard';
import { useLanguage } from '../context/LanguageContext';
import { TrustBadgeMarquee } from '../components/common/TrustBadgeMarquee';

export const Home: React.FC = () => {
  const navigate = useNavigate();
  const { t, translatePhrase } = useLanguage();

  // Dynamic live random numbers for Gift Cards Purchased and Verified (All-Time vs Today)
  const [giftCardsPurchased, setGiftCardsPurchased] = useState<number>(() => {
    return 384500 + Math.floor(Math.random() * 4500);
  });

  const [todayCardsPurchased, setTodayCardsPurchased] = useState<number>(() => {
    return 300 + Math.floor(Math.random() * 251);
  });

  const [giftCardsVerified, setGiftCardsVerified] = useState<number>(() => {
    return 248200 + Math.floor(Math.random() * 3200);
  });

  const [todayCardsVerified, setTodayCardsVerified] = useState<number>(() => {
    return 300 + Math.floor(Math.random() * 251);
  });

  // Stats timescale view state
  const [statsView, setStatsView] = useState<'comparison' | 'overall' | 'today'>('comparison');

  // Hero search bar state
  const [heroSearch, setHeroSearch] = useState<string>('');
  const [showHeroSuggestions, setShowHeroSuggestions] = useState<boolean>(false);


  // Home category tab filter for preview grid
  const [activeCategoryTab, setActiveCategoryTab] = useState<CategoryType>('All');

  // Live increment timer for orders and checks with 4-second interval
  useEffect(() => {
    const liveUpdateInterval = setInterval(() => {
      // Increment orders live count every 4 seconds
      const orderInc = Math.random() > 0.35 ? 1 : 2;
      setGiftCardsPurchased((prev) => prev + orderInc);
      setTodayCardsPurchased((prev) => prev + orderInc);

      // Increment verified checks live count every 4 seconds
      const checkInc = Math.random() > 0.4 ? 1 : 2;
      setGiftCardsVerified((prev) => prev + checkInc);
      setTodayCardsVerified((prev) => prev + checkInc);
    }, 4000);

    return () => {
      clearInterval(liveUpdateInterval);
    };
  }, []);

  // Quick categories for the Hero bar
  const heroCategories: { label: string; value: CategoryType; icon: string }[] = [
    { label: t('catalog.allCategories'), value: 'All', icon: '✨' },
    { label: t('catalog.gaming'), value: 'Gaming', icon: '🎮' },
    { label: t('catalog.shopping'), value: 'Shopping', icon: '🛍️' },
    { label: t('catalog.entertainment'), value: 'Entertainment', icon: '🎬' },
    { label: t('catalog.food'), value: 'Food', icon: '🍔' },
    { label: t('catalog.technology'), value: 'Technology', icon: '💻' },
    { label: t('catalog.fashion'), value: 'Fashion', icon: '👔' },
    { label: t('catalog.travel'), value: 'Travel', icon: '✈️' },
  ];

  // Search auto-suggestions
  const filteredSuggestions = useMemo(() => {
    if (!heroSearch.trim()) return [];
    const query = heroSearch.toLowerCase().trim();
    return GIFT_CARDS.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.category.toLowerCase().includes(query) ||
        c.tagline.toLowerCase().includes(query)
    ).slice(0, 5);
  }, [heroSearch]);

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (heroSearch.trim()) {
      navigate(`/gift-cards?search=${encodeURIComponent(heroSearch.trim())}`);
    } else {
      navigate('/gift-cards');
    }
  };

  // Filtered popular cards for the showcase section
  const displayedCards = useMemo(() => {
    if (activeCategoryTab === 'All') {
      return GIFT_CARDS.slice(0, 8);
    }
    return GIFT_CARDS.filter((c) => c.category === activeCategoryTab).slice(0, 8);
  }, [activeCategoryTab]);

  return (
    <div className="flex flex-col min-h-screen">
      <SEO
        title="AllCardStatus – Buy, Swap & Check Gift Card Status"
        description="Buy digital gift cards, swap gift cards for another brand, or check gift card balance & status for Apple, Steam, Amazon & Visa with instant delivery."
        canonicalPath="/"
        keywords={[
          'swap gift card',
          'exchange gift card online',
          'trade gift card for another brand',
          'swap card',
          'check gift card status',
          'gift card balance checker',
          'verify gift card pin',
          'buy digital gift cards online',
          'apple gift card balance check',
          'steam wallet gift card',
          'amazon gift card digital',
          'visa vanilla balance check',
          'allcardstatus',
        ]}
        structuredData={[
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "AllCardStatus",
            "url": "https://allcardstatus.com",
            "description": "Buy digital gift cards, swap gift cards between brands with email delivery, or check gift card balance and activation status across 25+ global brands.",
            "potentialAction": {
              "@type": "SearchAction",
              "target": "https://allcardstatus.com/gift-cards?search={search_term_string}",
              "query-input": "required name=search_term_string"
            }
          },
          SEO_CONFIG.organizationSchema,
          {
            "@context": "https://schema.org",
            "@type": "Store",
            "name": "AllCardStatus Digital Marketplace",
            "url": "https://allcardstatus.com",
            "description": "Buy digital gift cards, swap cards between brands, and check card balance and authenticity status for Apple, Steam, Amazon, PlayStation, Xbox, and Visa with instant email delivery.",
            "paymentAccepted": "Credit Card, Debit Card, Electronic Payment",
            "currenciesAccepted": "USD, EUR, GBP, CAD, AUD"
          },
          {
            "@context": "https://schema.org",
            "@type": "Service",
            "name": "AllCardStatus Gift Card Swap",
            "serviceType": "Gift Card Exchange & Brand Swap",
            "url": "https://allcardstatus.com/swap",
            "description": "Swap your existing Apple, Steam, Amazon, PlayStation, Xbox, or Visa gift card for another preferred gift card brand and amount with direct email delivery."
          }
        ]}
      />
      {/* HERO SECTION */}
      <section className="relative bg-[#F5F7FA] dark:bg-slate-950 text-[#1E293B] dark:text-white pt-4 pb-8 sm:pt-8 sm:pb-12 lg:pt-10 lg:pb-16 border-b border-slate-200/80 dark:border-slate-800 transition-colors">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8 lg:space-y-10">
          
          {/* Top Live Ticker Ribbon */}
          <div>
            <LiveActivityTicker
              giftCardsPurchased={giftCardsPurchased}
              giftCardsVerified={giftCardsVerified}
              todayPurchased={todayCardsPurchased}
              todayVerified={todayCardsVerified}
            />
          </div>

          {/* Carousel & Featured Display of Cards Showcase */}
          <div className="space-y-3 sm:space-y-4 max-w-4xl mx-auto">
            {/* Micro Trust & Gold Review Button Header Row */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 text-slate-700 dark:text-slate-300 font-medium">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 text-xs sm:text-sm">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500 shrink-0" />
                <span>{t('hero.instantEdelivery')}</span>
              </div>
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 text-xs sm:text-sm">
                <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#2563EB] shrink-0" />
                <span>{t('hero.encrypted')}</span>
              </div>
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 text-xs sm:text-sm">
                <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 shrink-0" />
                <span>{t('hero.zeroFees')}</span>
              </div>
              <button
                type="button"
                id="hero-client-reviews-badge-btn"
                onClick={() => {
                  document.getElementById('customer-reviews-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-amber-300 dark:border-amber-500/80 bg-amber-50/90 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-bold text-xs sm:text-sm transition-all shadow-2xs cursor-pointer hover:scale-105 active:scale-95"
              >
                <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-amber-500 text-amber-500 shrink-0" />
                <span>{t('hero.clientReviews')}</span>
              </button>
            </div>

            {/* Interactive Carousel */}
            <HeroLiveCardShowcase />
          </div>

          {/* Main Hero Header with Distinct Visual Hierarchy */}
          <div className="text-center max-w-3xl mx-auto space-y-2 sm:space-y-3">
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/60 select-none"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{t('hero.badge')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-4xl font-extrabold tracking-tight text-[#1E293B] dark:text-white leading-tight sm:leading-tight">
              {t('hero.title')}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
              {t('hero.subtitle')}
            </p>
          </div>

          {/* MAIN CHOICE CARDS CONTAINER */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 max-w-6xl mx-auto">
            
            {/* OPTION 1: BUY A GIFT CARD */}
            <div className="rounded-2xl sm:rounded-3xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between shadow-2xs hover:shadow-md transition-all">
              <div className="space-y-3 sm:space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl sm:rounded-2xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#2563EB] dark:text-blue-400 shrink-0 shadow-2xs">
                    <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <span className="inline-block text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-blue-400 font-mono">{t('hero.option1')}</span>
                    <h2 className="text-lg sm:text-xl font-black text-[#1E293B] dark:text-white leading-snug">{t('hero.buyTitle')}</h2>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t('hero.buyDesc')}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {['Apple', 'Amazon', 'PlayStation', 'Xbox', 'Steam', 'Target'].map((brand) => (
                    <span key={brand} className="text-xs px-2.5 py-1 rounded-lg bg-[#F5F7FA] dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                      {brand}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 sm:pt-5 mt-4 sm:mt-5 border-t border-slate-100 dark:border-slate-800">
                <Link
                  to="/gift-cards"
                  id="hero-buy-gift-card-btn"
                  className="w-full min-h-[44px] py-3 px-4 rounded-xl sm:rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs hover:shadow-md"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t('hero.browseBuyBtn')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* OPTION 2 (CENTER): SWAP CARD */}
            <div className="rounded-2xl sm:rounded-3xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between shadow-2xs hover:shadow-md transition-all">
              <div className="space-y-3 sm:space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl sm:rounded-2xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0 shadow-2xs">
                    <ArrowLeftRight className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <span className="inline-block text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 font-mono">{t('hero.option2')}</span>
                    <h2 className="text-lg sm:text-xl font-black text-[#1E293B] dark:text-white leading-snug">{t('hero.swapTitle')}</h2>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t('hero.swapDesc')}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[t('hero.tagAnyBrand'), t('hero.tagPickDesired'), t('hero.tagEmailDelivery'), t('hero.tagInstant')].map((tag) => (
                    <span key={tag} className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-medium">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 sm:pt-5 mt-4 sm:mt-5 border-t border-slate-100 dark:border-slate-800">
                <Link
                  to="/swap"
                  id="hero-swap-card-btn"
                  className="w-full min-h-[44px] py-3 px-4 rounded-xl sm:rounded-2xl bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-600 hover:from-amber-700 hover:via-amber-600 hover:to-yellow-700 active:scale-[0.99] text-white font-['Space_Grotesk',sans-serif] font-bold tracking-wide text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs shadow-amber-600/25 hover:shadow-md [text-shadow:0_1px_1px_rgba(120,53,15,0.35)]"
                >
                  <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-green-400 border-2 border-red-600 shadow-[0_0_6px_rgba(220,38,38,0.65)]" />
                  </span>
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>{t('hero.swapBtn')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* OPTION 3: VALIDATE A CARD */}
            <div className="rounded-2xl sm:rounded-3xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between shadow-2xs hover:shadow-md transition-all">
              <div className="space-y-3 sm:space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl sm:rounded-2xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#2563EB] dark:text-blue-400 shrink-0 shadow-2xs">
                    <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <span className="inline-block text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-blue-400 font-mono">{t('hero.option3')}</span>
                    <h2 className="text-lg sm:text-xl font-black text-[#1E293B] dark:text-white leading-snug">{t('hero.checkTitle')}</h2>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t('hero.checkDesc')}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[t('hero.tagBalance'), t('hero.tagAuthenticity'), t('hero.tagPhoto'), t('hero.tagInstant')].map((tag) => (
                    <span key={tag} className="text-xs px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 font-medium">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 sm:pt-5 mt-4 sm:mt-5 border-t border-slate-100 dark:border-slate-800">
                <Link
                  to="/validate"
                  id="hero-validate-card-btn"
                  className="w-full min-h-[44px] py-3 px-4 rounded-xl sm:rounded-2xl border-2 border-[#2563EB] dark:border-blue-500 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/40 active:scale-[0.99] text-[#2563EB] dark:text-blue-400 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs hover:shadow-md"
                >
                  <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                  <span>{t('card.checkCardStatus')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

          </div>

          {/* Quick Search & Showcase Row */}
          <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-center pt-2 sm:pt-3">
            
            {/* Search Bar */}
            <div className="lg:col-span-7">
              <div className="relative">
                <form onSubmit={handleHeroSearchSubmit} className="relative flex items-center">
                  <div className="relative w-full">
                    <div className="absolute inset-y-0 left-0 pl-3.5 sm:pl-4 flex items-center pointer-events-none text-slate-400">
                      <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                    </div>
                    <input
                      type="text"
                      id="hero-search-input"
                      value={heroSearch}
                      onChange={(e) => {
                        setHeroSearch(e.target.value);
                        setShowHeroSuggestions(true);
                      }}
                      onFocus={() => setShowHeroSuggestions(true)}
                      placeholder={t('hero.searchPlaceholder')}
                      className="w-full pl-10 sm:pl-11 pr-24 sm:pr-28 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm md:text-base text-[#1E293B] dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-all shadow-2xs"
                    />
                    <button
                      type="submit"
                      id="hero-search-submit-btn"
                      className="absolute right-1.5 top-1.5 bottom-1.5 px-3.5 sm:px-5 rounded-lg sm:rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs min-h-[36px]"
                    >
                      <span>{t('hero.searchBtn')}</span>
                    </button>
                  </div>
                </form>

                {/* Suggestions Dropdown */}
                {showHeroSuggestions && filteredSuggestions.length > 0 && (
                  <div 
                    className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden z-30 p-2 text-left"
                    onMouseLeave={() => setShowHeroSuggestions(false)}
                  >
                    <div className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
                      {t('hero.matchingCards')}
                    </div>
                    <div className="py-1">
                      {filteredSuggestions.map((item) => (
                        <Link
                          key={item.id}
                          to={`/gift-cards/${item.slug}`}
                          onClick={() => setShowHeroSuggestions(false)}
                          className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-bold text-[#1E293B] dark:text-white">{item.name}</span>
                            <span className="text-[10px] sm:text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-md font-mono">
                              {item.category}
                            </span>
                          </div>
                          <span className="text-xs sm:text-sm font-bold text-[#2563EB] dark:text-blue-400 font-mono">
                            From ${item.startingPrice}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Micro Trust Indicators (with Sage Green Checkmarks) */}
            <div className="lg:col-span-5 flex flex-wrap items-center justify-center lg:justify-end gap-3 sm:gap-4 text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#86A98D] shrink-0" />
                <span className="text-[#1E293B] dark:text-slate-300">{t('hero.instantDelivery')}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="text-[#1E293B] dark:text-slate-300">{t('hero.secure256')}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  document.getElementById('customer-reviews-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-amber-300 dark:border-amber-500/80 bg-amber-50/90 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 cursor-pointer font-bold transition-all shadow-xs"
              >
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0" />
                <span>{t('hero.reviewsShort')}</span>
              </button>
            </div>

          </div>

          {/* 3 Ultra-Simple Visual Steps for Any User */}
          <div className="max-w-4xl mx-auto pt-4 sm:pt-6 border-t border-slate-200/80 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <div className="p-4 sm:p-4.5 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 text-left shadow-2xs">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center font-black text-[#2563EB] dark:text-blue-400 text-sm sm:text-base shrink-0">
                  1
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#1E293B] dark:text-white">{t('hero.step1Title')}</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">{t('hero.step1Desc')}</div>
                </div>
              </div>

              <div className="p-4 sm:p-4.5 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 text-left shadow-2xs">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center font-black text-[#2563EB] dark:text-blue-400 text-sm sm:text-base shrink-0">
                  2
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#1E293B] dark:text-white">{t('hero.step2Title')}</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">{t('hero.step2Desc')}</div>
                </div>
              </div>

              <div className="p-4 sm:p-4.5 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 text-left shadow-2xs">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#86A98D]/15 dark:bg-[#86A98D]/25 flex items-center justify-center font-black text-[#86A98D] text-sm sm:text-base shrink-0">
                  3
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#1E293B] dark:text-white">{t('hero.step3Title')}</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">{t('hero.step3Desc')}</div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* TRUST & REAL-TIME STATS SECTION */}
      <section className="relative py-6 sm:py-10 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          
          {/* Timescale Selector Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-6 pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <h3 className="text-xs sm:text-sm uppercase font-mono tracking-wider text-[#2563EB] dark:text-blue-400 font-bold">
                  {t('stats.heading')}
                </h3>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('stats.subheading')}
              </p>
            </div>

            {/* Interactive Timescale View Switcher */}
            <div className="flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700/80 self-stretch sm:self-auto gap-1 sm:gap-0">
              <button
                type="button"
                onClick={() => setStatsView('comparison')}
                className={`flex-1 sm:flex-none text-center px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statsView === 'comparison'
                    ? 'bg-[#2563EB] text-white font-extrabold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {t('stats.overallVsToday')}
              </button>
              <button
                type="button"
                onClick={() => setStatsView('overall')}
                className={`flex-1 sm:flex-none text-center px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statsView === 'overall'
                    ? 'bg-[#2563EB] text-white font-extrabold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {t('stats.allTimeTotal')}
              </button>
              <button
                type="button"
                onClick={() => setStatsView('today')}
                className={`flex-1 sm:flex-none text-center px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statsView === 'today'
                    ? 'bg-[#2563EB] text-white font-extrabold shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t('stats.today24h')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            
            {/* Stat 1: Gift Cards Purchased (All-Time vs Today) */}
            <StatsCard
              stat={{
                id: 'stat-purchased',
                value: statsView === 'today' 
                  ? `${todayCardsPurchased.toLocaleString()}` 
                  : `${giftCardsPurchased.toLocaleString()}+`,
                label: statsView === 'today' 
                  ? t('stats.purchasedToday') 
                  : statsView === 'overall' 
                  ? t('stats.totalPurchased') 
                  : t('stats.giftCardsPurchased'),
                description: statsView === 'today'
                  ? 'Active orders completed in the last 24 hours with instant electronic code distribution'
                  : 'Cumulative gift cards purchased electronically since inception with instant delivery',
                iconName: 'ShoppingBag',
              }}
              badge={statsView === 'today' ? '+34 this hour' : `+${todayCardsPurchased} today`}
              badgeType="indigo"
              isLive={true}
              timeframeBreakdown={statsView === 'comparison' ? {
                overallLabel: t('stats.totalPurchased'),
                overallValue: `${giftCardsPurchased.toLocaleString()}+`,
                todayLabel: t('stats.purchasedToday'),
                todayValue: `+${todayCardsPurchased}`,
              } : undefined}
            />

            {/* Stat 2: Gift Cards Verified (All-Time vs Today) */}
            <StatsCard
              stat={{
                id: 'stat-verified',
                value: statsView === 'today'
                  ? `${todayCardsVerified.toLocaleString()}`
                  : `${giftCardsVerified.toLocaleString()}+`,
                label: statsView === 'today'
                  ? t('stats.verifiedToday')
                  : statsView === 'overall'
                  ? t('stats.totalVerified')
                  : t('stats.giftCardsVerified'),
                description: statsView === 'today'
                  ? 'Card cryptographic validations and balance checks performed within the past 24 hours'
                  : 'Cumulative digital codes authenticated across global merchant security protocols',
                iconName: 'ShieldCheck',
              }}
              badge={statsView === 'today' ? '99.98% authentic' : `+${todayCardsVerified} today`}
              badgeType="sage"
              isLive={true}
              timeframeBreakdown={statsView === 'comparison' ? {
                overallLabel: t('stats.allTimeTotal'),
                overallValue: `${giftCardsVerified.toLocaleString()}+`,
                todayLabel: t('stats.verifiedToday'),
                todayValue: `+${todayCardsVerified}`,
              } : undefined}
            />

            {/* Stat 3: 50+ Brands */}
            <StatsCard
              stat={{
                id: 'stat-brands',
                value: t('stats.topBrands'),
                label: t('stats.authorizedIssuers'),
                description: 'Direct relationships with premier gaming, entertainment & retail platforms',
                iconName: 'Layers',
              }}
              badge={t('stats.globalCatalog')}
              badgeType="indigo"
            />

            {/* Stat 4: Digital Delivery */}
            <StatsCard
              stat={{
                id: 'stat-delivery',
                value: t('stats.lessThan30s'),
                label: t('hero.instantDelivery'),
                description: 'High-speed automated distribution pipeline available 24/7/365',
                iconName: 'Zap',
              }}
              badge={t('stats.automated')}
              badgeType="amber"
            />

          </div>
        </div>
      </section>

      {/* FEATURED PROMOTIONAL BANNER SECTION */}
      <section className="py-4 sm:py-6 bg-slate-100/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <PromotionalBanner
            variant="full"
            badgeText={`🔥 ${t('promo.badge')}`}
            title={t('promo.title')}
            description={t('promo.desc')}
            discountCode="VAULT15"
            discountPercentage={15}
            ctaText={t('promo.cta')}
            ctaLink="/gift-cards"
            secondaryCtaText={t('promo.secondaryCta')}
            secondaryCtaLink="/validate"
            expiresInHours={12}
            dismissible={false}
          />
        </div>
      </section>

      {/* POPULAR GIFT CARDS MARKETPLACE PREVIEW */}
      <section className="py-6 sm:py-12 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-4 sm:mb-6 gap-3 sm:gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 mb-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{t('catalog.featuredBadge')}</span>
              </div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {t('catalog.popularTitle')}
              </h2>
              <p className="mt-1 text-slate-600 dark:text-slate-300 text-xs sm:text-sm max-w-xl">
                {t('catalog.popularDesc')}
              </p>
            </div>

            <Link to="/gift-cards" className="shrink-0">
              <Button variant="outline" size="sm" rightIcon={<ChevronRight className="w-3.5 h-3.5" />}>
                {t('catalog.viewAll')}
              </Button>
            </Link>
          </div>

          {/* Home Category Filter Bar */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar scroll-smooth -mx-3 px-3 sm:mx-0 sm:px-0 pb-2 mb-4 sm:mb-6">
            {heroCategories.map((cat) => {
              const isSelected = activeCategoryTab === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setActiveCategoryTab(cat.value)}
                  className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-accent shrink-0 ${
                    isSelected
                      ? 'bg-accent text-white shadow-md shadow-[var(--accent-primary)]/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-extrabold hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300/80 dark:border-slate-700'
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Cards Grid: 2 cols on mobile, 3 on md, 4 on lg */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5">
            {displayedCards.map((card) => (
              <GiftCardCard key={card.id} giftCard={card} />
            ))}
          </div>

          <div className="mt-6 sm:mt-8 text-center">
            <Link to="/gift-cards">
              <Button size="md" variant="primary" rightIcon={<ArrowRight className="w-4 h-4" />}>
                {t('catalog.exploreFull')} ({GIFT_CARDS.length})
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* QUICK VALIDATE CALLOUT BANNER */}
      <section className="py-6 sm:py-10 bg-blue-900 dark:bg-slate-900 text-white relative overflow-hidden border-y border-blue-800 dark:border-slate-800">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(37,99,235,0.25),transparent_70%)]" />
        <div className="relative max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4 sm:gap-6 p-4 sm:p-6 bg-blue-950/60 dark:bg-slate-900/90 rounded-2xl border border-blue-500/30 backdrop-blur-md">
            <div className="space-y-1.5 text-center lg:text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#86A98D]">
                <ShieldCheck className="w-4 h-4" />
                <span>{t('callout.badge')}</span>
              </div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-extrabold text-white">
                {t('callout.title')}
              </h3>
              <p className="text-blue-100 dark:text-slate-300 text-xs sm:text-sm max-w-xl">
                {t('callout.desc')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2.5 shrink-0 w-full lg:w-auto">
              <Link to="/validate" className="w-full sm:w-auto">
                <Button size="md" variant="primary" className="w-full sm:w-auto bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold" leftIcon={<ShieldCheck className="w-4 h-4" />}>
                  {t('card.checkCardStatus')}
                </Button>
              </Link>
              <Link to="/swap" className="w-full sm:w-auto">
                <Button size="md" variant="amber" className="w-full sm:w-auto" leftIcon={<ArrowLeftRight className="w-4 h-4" />}>
                  {t('hero.swapBtn')}
                </Button>
              </Link>
              <Link to="/how-it-works" className="w-full sm:w-auto">
                <Button size="md" variant="outline" className="w-full sm:w-auto bg-transparent hover:bg-blue-800/50 text-white border-blue-300/40 font-bold">
                  {t('nav.howItWorks')}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section className="py-8 sm:py-14 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            tag={t('features.tag')}
            title={t('features.title')}
            subtitle={t('features.subtitle')}
            align="center"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {FEATURES.map((feature) => (
              <FeatureCard
                key={feature.id}
                feature={{
                  ...feature,
                  title: translatePhrase(feature.title),
                  description: translatePhrase(feature.description),
                }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* CUSTOMER REVIEWS & SOCIAL PROOF */}
      <CustomerReviews />

      {/* HOW IT WORKS TEASER */}
      <section className="py-8 sm:py-14 bg-[#F5F7FA] dark:bg-slate-950 text-[#1E293B] dark:text-white relative overflow-hidden border-t border-slate-200 dark:border-slate-800">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-6 sm:mb-10">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-100 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300 border border-blue-200 dark:border-blue-800 mb-2">
              {t('hiw.badge')}
            </span>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-[#1E293B] dark:text-white">
              {t('hiw.title')}
            </h2>
            <p className="mt-1.5 text-slate-600 dark:text-slate-400 text-xs sm:text-sm">
              {t('hiw.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                step: '01',
                title: t('hiw.step1Title'),
                desc: t('hiw.step1Desc'),
              },
              {
                step: '02',
                title: t('hiw.step2Title'),
                desc: t('hiw.step2Desc'),
              },
              {
                step: '03',
                title: t('hiw.step3Title'),
                desc: t('hiw.step3Desc'),
              },
              {
                step: '04',
                title: t('hiw.step4Title'),
                desc: t('hiw.step4Desc'),
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className="relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 hover:border-[#2563EB]/50 transition-colors shadow-2xs"
              >
                <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[#2563EB] dark:text-blue-400 mb-2">
                  {item.step}
                </div>
                <h3 className="text-base font-bold text-[#1E293B] dark:text-white mb-1">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 sm:mt-8 text-center">
            <Link to="/how-it-works">
              <Button
                variant="outline"
                size="sm"
                className="border-blue-300 dark:border-blue-800 text-[#2563EB] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950 font-bold"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                {t('hiw.learnMore')}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* SUPPORTED BRANDS, SWAP PAIRS & QUICK VALIDATION DIRECTORY (SEO Internal Linking) */}
      <section className="py-8 sm:py-10 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#1E293B] dark:text-white tracking-tight">
                Digital Gift Card Catalog, Brand Swap &amp; Balance Verification Directory
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                Jump directly to any brand storefront for instant digital delivery, swap cards between brands, or open the encrypted card status checker.
              </p>
            </div>
            <Link to="/sitemap" className="text-xs font-bold text-[#2563EB] dark:text-blue-400 hover:underline shrink-0">
              Full Directory →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {GIFT_CARDS.map((brand) => (
              <div
                key={brand.id}
                className="flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 text-xs"
              >
                <Link
                  to={`/gift-cards/${brand.slug}`}
                  className="font-bold text-slate-800 dark:text-slate-200 hover:text-[#2563EB] dark:hover:text-blue-400 truncate"
                >
                  {brand.name} Gift Card
                </Link>
                <Link
                  to={`/validate?card=${brand.slug}`}
                  title={`Check ${brand.name} gift card status`}
                  className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline shrink-0"
                >
                  Check
                </Link>
              </div>
            ))}
          </div>

          {/* Popular Swap Card Internal Links */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 mr-1">
              Popular Card Swaps:
            </span>
            {[
              { label: 'Swap Apple → Amazon', from: 'apple', to: 'amazon' },
              { label: 'Swap Steam → Visa', from: 'steam', to: 'visa-gift' },
              { label: 'Swap Amazon → Apple', from: 'amazon', to: 'apple' },
              { label: 'Swap Visa → Amazon', from: 'visa-vanilla', to: 'amazon' },
              { label: 'Swap PlayStation → Xbox', from: 'playstation', to: 'xbox' },
              { label: 'Swap Razer Gold → Steam', from: 'razer-gold', to: 'steam' },
            ].map((pair) => (
              <Link
                key={pair.label}
                to={`/swap?from=${pair.from}&to=${pair.to}`}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-50/90 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/60 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
              >
                {pair.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Badge & Secure Encryption Partner Logo Marquee */}
      <TrustBadgeMarquee />

      {/* CTA BANNER */}
      <section className="py-8 sm:py-14 bg-gradient-to-r from-blue-700 via-blue-600 to-[#1D4ED8] text-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight mb-2 text-white">
              {t('cta.title')}
            </h2>
            <p className="text-blue-100 text-xs sm:text-sm mb-5 leading-relaxed">
              {t('cta.subtitle')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3">
              <Link to="/gift-cards" className="w-full sm:w-auto">
                <Button size="md" variant="primary" className="w-full sm:w-auto bg-white hover:bg-slate-100 text-[#1E293B] font-extrabold shadow-md border border-slate-200">
                  {t('cta.browseMarketplace')}
                </Button>
              </Link>
              <Link to="/swap" className="w-full sm:w-auto">
                <Button size="md" variant="amber" className="w-full sm:w-auto shadow-md" leftIcon={<ArrowLeftRight className="w-4 h-4" />}>
                  {t('hero.swapBtn')}
                </Button>
              </Link>
              <Link to="/validate" className="w-full sm:w-auto">
                <Button size="md" variant="outline" className="w-full sm:w-auto bg-[#1D4ED8] hover:bg-blue-700 text-white border-blue-300/40 font-bold">
                  {t('cta.checkValidity')}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
