import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, ShieldCheck, Zap, Send, CheckCircle2, AlertCircle, Headphones, Star } from 'lucide-react';
import { Button } from '../ui/Button';
import { openCustomerServiceChat } from '../common/CustomerServiceChat';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { useLanguage } from '../../context/LanguageContext';
import { useSecretAdminTap } from '../common/SecretAdminLoginModal';

export const Footer: React.FC = () => {
  const { t } = useLanguage();
  const handleSecretAdminTap = useSecretAdminTap(3, 3000);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@') || !email.includes('.')) {
      setStatus('error');
      setMessage('Please enter a valid email address.');
      return;
    }
    setStatus('success');
    setMessage('Successfully subscribed! Check your inbox for exclusive deals.');
    setEmail('');
    setTimeout(() => {
      setStatus('idle');
      setMessage('');
    }, 5000);
  };

  return (
    <footer className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-850 pt-16 pb-12 mt-auto transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-12 border-b border-slate-200 dark:border-slate-850">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="flex items-center gap-3 inline-block group">
              <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-center p-1 group-hover:border-[#2563EB]/50 group-hover:shadow-md group-hover:scale-105 transition-all duration-300">
                <img src="/logo.svg" alt="AllCardStatus Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
              </div>
              <div className="flex flex-col justify-center">
                <div className="flex items-center">
                  <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white leading-none">
                    All<span className="text-[#2563EB] dark:text-blue-400">Card</span>Status
                  </span>
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-blue-400 ml-0.5 -mt-2 animate-pulse" />
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-[10px] font-extrabold text-[#2563EB] dark:text-blue-400 uppercase tracking-widest leading-none">
                    {t('brand.subtitle')}
                  </span>
                </div>
              </div>
            </Link>

            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
              {t('footer.desc')}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <a
                href="https://www.trustpilot.com/review/allcardstatus.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs hover:border-[#00B67A] dark:hover:border-[#00B67A] transition-colors group cursor-pointer"
              >
                <Star className="w-4 h-4 text-[#00B67A] fill-[#00B67A]" />
                <span className="font-semibold text-slate-700 dark:text-slate-300 group-hover:text-[#00B67A]">{t('footer.trustpilot')}</span>
              </a>
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs">
                <ShieldCheck className="w-4 h-4 text-[#86A98D]" />
                <span>{t('footer.sslEncrypted')}</span>
              </div>
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs">
                <Zap className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                <span>{t('hero.instantEdelivery')}</span>
              </div>
            </div>

            {/* Newsletter Subscription Box */}
            <div className="pt-4 max-w-md">
              <h5 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white mb-2">
                {t('footer.subscribeTitle')}
              </h5>
              <form onSubmit={handleSubscribe} className="flex gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('footer.emailPlaceholder')}
                  className="bg-white dark:bg-slate-900 text-sm text-[#1E293B] dark:text-white placeholder-slate-400 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2563EB] shadow-xs flex-1"
                />
                <Button type="submit" variant="primary" size="sm" className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold px-4">
                  {t('footer.join')}
                </Button>
              </form>
              {status === 'success' && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-[#86A98D] animate-in fade-in font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{message}</span>
                </div>
              )}
              {status === 'error' && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 animate-in fade-in font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{message}</span>
                </div>
              )}
            </div>
          </div>

          {/* Marketplace Column */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white mb-4">
              {t('footer.marketplace')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/gift-cards" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.browseAllCards')}
                </Link>
              </li>
              <li>
                <Link to="/gift-cards?category=Gaming" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.gamingCards')}
                </Link>
              </li>
              <li>
                <Link to="/gift-cards?category=Shopping" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.shoppingRetail')}
                </Link>
              </li>
              <li>
                <Link to="/gift-cards?category=Entertainment" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.streamingEnt')}
                </Link>
              </li>
              <li>
                <Link to="/swap" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('nav.swapCard')}
                </Link>
              </li>
              <li>
                <Link to="/validate" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('nav.checkStatus')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Platform */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white mb-4">
              {t('footer.company')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/about" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.aboutUs')}
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.howItWorks')}
                </Link>
              </li>
              <li>
                <Link to="/faq" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.frequentlyAsked')}
                </Link>
              </li>
              <li>
                <button
                  onClick={openCustomerServiceChat}
                  className="text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] dark:hover:text-blue-300 font-semibold transition-colors flex items-center gap-1.5 cursor-pointer text-left"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>{t('footer.liveChat')}</span>
                </button>
              </li>
              <li>
                <Link to="/contact" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.contactSupport')}
                </Link>
              </li>
              <li>
                <Link to="/sitemap" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.sitemapDir')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Trust */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white mb-4">
              {t('footer.legalTrust')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/legal" className="text-[#1E293B] dark:text-white font-semibold hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors flex items-center gap-1.5">
                  <span>{t('footer.legalHub')}</span>
                </Link>
              </li>
              <li>
                <Link to="/legal?tab=privacy" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.privacyGdpr')}
                </Link>
              </li>
              <li>
                <Link to="/legal?tab=terms" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.termsService')}
                </Link>
              </li>
              <li>
                <Link to="/legal?tab=security" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.securityEnc')}
                </Link>
              </li>
              <li>
                <Link to="/legal?tab=compliance" className="text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
                  {t('footer.amlFraud')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Disclaimer for search engines and consumer protection */}
        <div className="pt-6 pb-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 border-b border-slate-200/60 dark:border-slate-800/60 text-center sm:text-left space-y-1.5">
          <p>
            <strong>Consumer Protection & Entity Disclaimer:</strong> AllCardStatus is an independent digital gift card marketplace and validation platform for retail and gaming e-gift vouchers (Apple, Steam, Amazon, Xbox, PlayStation). AllCardStatus is not a government agency, voter registration portal, or banking entity, and does not process government voter ID cards, national identification records, or credit/debit banking cards.
          </p>
          <p>
            AllCardStatus is an independent digital gift card marketplace and is not affiliated with, endorsed by, or connected to prepaidcardstatus, government agencies, or financial institutions. All third-party trademarks and brand logos displayed belong exclusively to their respective owners.
          </p>
        </div>

        {/* Bottom copyright & language selector */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p onClick={handleSecretAdminTap} className="select-none">{t('footer.rights')}</p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <span className="text-slate-500 dark:text-slate-400 font-medium">{t('brand.enterprise')}</span>
            <LanguageSwitcher variant="footer" id="footer-language-switcher" />
          </div>
        </div>
      </div>
    </footer>
  );
};
