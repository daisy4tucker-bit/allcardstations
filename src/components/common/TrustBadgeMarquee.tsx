import React from 'react';
import { ShieldCheck, Lock, Award, CheckCircle2, Zap, Globe, Sparkles } from 'lucide-react';

export const TrustBadgeMarquee: React.FC = () => {
  const securityPartners = [
    { name: '256-Bit SSL Secure', icon: Lock, desc: 'Bank-Grade Encryption' },
    { name: 'Trustpilot Verified', icon: Award, desc: '4.9/5 Rating (1,420+ Reviews)' },
    { name: 'Instant eDelivery', icon: Zap, desc: 'Direct Inbox Transfer' },
    { name: 'Encrypted Vault', icon: ShieldCheck, desc: 'Zero Knowledge Protocol' },
    { name: 'Global Compliance', icon: Globe, desc: 'ISO/IEC 27001 Standard' },
    { name: 'Automated Validator', icon: CheckCircle2, desc: 'Real-Time Pin Verification' },
  ];

  return (
    <div className="w-full bg-white dark:bg-slate-900 border-y border-slate-200/80 dark:border-slate-800 py-6 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-4 text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/70 mb-1">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Certified Secure Exchange &amp; Encryption Partners</span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          All gift card validations, brand swaps, and digital purchases are protected by military-grade 256-bit encryption.
        </p>
      </div>

      <div className="relative w-full overflow-hidden">
        <div className="flex items-center justify-around gap-6 sm:gap-10 flex-wrap px-4 max-w-6xl mx-auto">
          {securityPartners.map((partner, idx) => {
            const Icon = partner.icon;
            return (
              <div
                key={idx}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 shadow-xs hover:border-blue-500/40 transition-all shrink-0"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200/70 dark:border-blue-800/70">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900 dark:text-white leading-tight">
                    {partner.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {partner.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
