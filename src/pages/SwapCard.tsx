import React, { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Search,
  Lock,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Eye,
  EyeOff,
  Camera,
  Trash2,
  Plus,
  RotateCcw,
  HelpCircle,
  Copy,
  Check,
  CreditCard,
  Sparkles,
  Loader2,
  Tag,
  Calendar,
  ArrowRight,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { SEO } from '../components/common/SEO';
import { ScanGiftCardModal } from '../components/validation/ScanGiftCardModal';
import { openCustomerServiceChat } from '../components/common/CustomerServiceChat';
import { VALIDATE_BRANDS, ValidationBrand } from './ValidateCard';
import { GIFT_CARDS } from '../data/brands';
import { getBrandRequirement, CardValidationRequirement } from '../data/cardValidationRequirements';
import { apiRequest } from '../services/api';
import { maskErrorMessage } from '../utils/errorMasker';
import { useAuth } from '../context/AuthContext';
import {
  resolveCardRequirementRule,
  normalizeCardCodeInput,
  validateBrandCardRequirements,
} from '../utils/cardRequirementValidator';

interface SwapSubmissionResult {
  swapId: string;
  brand: string;
  swapToBrand: string;
  swapToCurrency: string;
  swapToAmount: number;
  deliveryEmail: string;
  currency: string;
  cardAmount: number;
  status: string;
  result: string;
  imagesCount: number;
  createdAt: string;
}

const CURRENCIES = ['USD', 'CAD', 'GBP', 'EUR', 'AUD'];
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  CAD: 'CA$',
  GBP: '£',
  EUR: '€',
  AUD: 'A$',
};
const QUICK_AMOUNTS = ['25', '50', '100', '200', '500'];

function sanitizeAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('').slice(0, 2)}`;
}

export const SwapCard: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const isAdmin = user?.role === 'ADMIN' || user?.email?.toLowerCase() === 'daisy4tucker@gmail.com';

  // Target catalog combining VALIDATE_BRANDS and any extra GIFT_CARDS
  const allBrands = useMemo<ValidationBrand[]>(() => {
    const map = new Map<string, ValidationBrand>();
    for (const b of VALIDATE_BRANDS) {
      map.set(b.id, b);
    }
    for (const gc of GIFT_CARDS) {
      if (!map.has(gc.slug)) {
        map.set(gc.slug, {
          id: gc.slug,
          name: gc.name,
          category: gc.category,
          image: gc.image || '/cards/visa-blue.svg',
          sampleCode: '•••• •••• •••• ••••',
          samplePin: '',
          defaultDenomination: gc.startingPrice || 50,
          redeemUrl: 'https://allcardstatus.com',
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  // Source ("Have") Card state
  const [sourceSearch, setSourceSearch] = useState('');
  const [selectedSourceBrand, setSelectedSourceBrand] = useState<ValidationBrand | null>(
    () => VALIDATE_BRANDS.find((b) => b.id === 'apple') || VALIDATE_BRANDS[0]
  );
  const [isCustomSourceBrand, setIsCustomSourceBrand] = useState(false);
  const [customSourceBrandName, setCustomSourceBrandName] = useState('');

  const [sourceCurrency, setSourceCurrency] = useState('USD');
  const [cardAmount, setCardAmount] = useState('');
  const [cardCode, setCardCode] = useState('');
  const [securityPin, setSecurityPin] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('08');
  const [expiryYear, setExpiryYear] = useState('2028');
  const [showPin, setShowPin] = useState(false);
  const [showCvv, setShowCvv] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);

  // Preferred Target ("Want") Card state
  const [targetSearch, setTargetSearch] = useState('');
  const [selectedTargetBrand, setSelectedTargetBrand] = useState<ValidationBrand | null>(
    () => VALIDATE_BRANDS.find((b) => b.id === 'amazon') || VALIDATE_BRANDS[1] || VALIDATE_BRANDS[0]
  );

  // Pre-select source/target brands when arriving via deep SEO swap links (?from=apple&to=amazon)
  useEffect(() => {
    const fromParam = searchParams.get('from')?.trim().toLowerCase();
    const toParam = searchParams.get('to')?.trim().toLowerCase();
    if (fromParam) {
      const matchedFrom = allBrands.find(
        (b) => b.id.toLowerCase() === fromParam || b.name.toLowerCase().includes(fromParam)
      );
      if (matchedFrom) {
        setSelectedSourceBrand(matchedFrom);
        setIsCustomSourceBrand(false);
      }
    }
    if (toParam) {
      const matchedTo = allBrands.find(
        (b) => b.id.toLowerCase() === toParam || b.name.toLowerCase().includes(toParam)
      );
      if (matchedTo) {
        setSelectedTargetBrand(matchedTo);
        setIsCustomTargetBrand(false);
      }
    }
  }, [searchParams, allBrands]);
  const [isCustomTargetBrand, setIsCustomTargetBrand] = useState(false);
  const [customTargetBrandName, setCustomTargetBrandName] = useState('');
  const [targetCurrency, setTargetCurrency] = useState('USD');
  const [swapToAmount, setSwapToAmount] = useState('');

  // Delivery email & optional note
  const [deliveryEmail, setDeliveryEmail] = useState(user?.email || '');
  const [swapNote, setSwapNote] = useState('');

  // Submission & validation UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [swapResult, setSwapResult] = useState<SwapSubmissionResult | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [formErrors, setFormErrors] = useState<{
    sourceBrand?: string;
    amount?: string;
    code?: string;
    pin?: string;
    cvv?: string;
    expiry?: string;
    targetBrand?: string;
    swapToAmount?: string;
    email?: string;
  }>({});

  const activeRequirement: CardValidationRequirement = useMemo(() => {
    if (isCustomSourceBrand) {
      return {
        title: 'Custom Gift Card Details',
        codeLabel: 'Card Number / Redemption Code',
        codeLengthRule: 'Any valid format',
        codePlaceholder: 'Enter card number or claim code',
        codeHelperText: 'Enter the full code shown on your card or receipt',
        codeRegexDescription: 'Flexible format',
        scratchInstruction: 'Check card back for claim code.',
        pinRequired: true,
        pinLabel: 'PIN / Security Code (if applicable)',
        pinLength: 'Optional',
        pinPlaceholder: 'PIN (optional)',
        pinDescription: 'Optional security PIN if printed on card.',
        cvvRequired: true,
        cvvLabel: 'CVV (if applicable)',
        cvvPlaceholder: 'CVV (optional)',
        expiryRequired: true,
        quickCheckTips: [],
      };
    }
    return getBrandRequirement(selectedSourceBrand?.id || 'generic');
  }, [isCustomSourceBrand, selectedSourceBrand]);

  const filteredSourceBrands = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    if (!q) return allBrands;
    return allBrands.filter(
      (b) => b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q)
    );
  }, [allBrands, sourceSearch]);

  const filteredTargetBrands = useMemo(() => {
    const q = targetSearch.trim().toLowerCase();
    if (!q) return allBrands;
    return allBrands.filter(
      (b) => b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q)
    );
  }, [allBrands, targetSearch]);

  const effectiveSourceBrandName = isCustomSourceBrand
    ? customSourceBrandName.trim() || 'Custom Gift Card'
    : selectedSourceBrand?.name || 'Gift Card';

  const effectiveTargetBrandName = isCustomTargetBrand
    ? customTargetBrandName.trim() || 'Preferred Gift Card'
    : selectedTargetBrand?.name || 'Gift Card';

  const activeBrandLookup = isCustomSourceBrand
    ? customSourceBrandName.trim()
    : selectedSourceBrand?.id || selectedSourceBrand?.name || '';

  const liveRule = useMemo(
    () => resolveCardRequirementRule(activeBrandLookup, isCustomSourceBrand),
    [activeBrandLookup, isCustomSourceBrand]
  );

  const normalizedEnteredCode = normalizeCardCodeInput(cardCode);
  const cleanEnteredPin = securityPin.replace(/[\s-]+/g, '').trim();
  const cleanEnteredCvv = cardCvv.replace(/\s+/g, '').trim();

  const liveCodeCheck = useMemo(
    () =>
      validateBrandCardRequirements({
        brandIdOrName: activeBrandLookup,
        isCustomBrand: isCustomSourceBrand,
        cardCode,
        pin: securityPin,
        cvv: cardCvv,
        expiryDate: activeRequirement.expiryRequired ? `${expiryMonth}/${expiryYear}` : undefined,
        hasImages: uploadedImages.length > 0,
      }),
    [
      activeBrandLookup,
      isCustomSourceBrand,
      cardCode,
      securityPin,
      cardCvv,
      activeRequirement.expiryRequired,
      expiryMonth,
      expiryYear,
      uploadedImages.length,
    ]
  );

  const handleScanAppliedData = (data: {
    code?: string;
    pin?: string;
    amount?: number;
    currency?: string;
    images?: string[];
  }) => {
    if (data.code) {
      setCardCode(data.code);
      setFormErrors((prev) => ({ ...prev, code: undefined }));
    }
    if (data.pin) {
      setSecurityPin(data.pin);
      setFormErrors((prev) => ({ ...prev, pin: undefined }));
    }
    if (data.amount && data.amount > 0) {
      setCardAmount(data.amount.toFixed(2));
    }
    if (data.currency) {
      setSourceCurrency(data.currency);
    }
    if (data.images) {
      setUploadedImages(data.images);
    }
  };

  const handleCopyRef = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleResetSwap = () => {
    setSwapResult(null);
    setApiError(null);
    setFormErrors({});
    setCardCode('');
    setSecurityPin('');
    setCardCvv('');
    setCardAmount('');
    setSwapToAmount('');
    setUploadedImages([]);
    setSwapNote('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: typeof formErrors = {};
    const hasImages = uploadedImages.length > 0;

    if (isCustomSourceBrand && !customSourceBrandName.trim()) {
      errors.sourceBrand = 'Please enter the brand name of the card you have.';
    } else if (!isCustomSourceBrand && !selectedSourceBrand) {
      errors.sourceBrand = 'Please select the card brand you currently have.';
    }

    const trimmedAmount = cardAmount.trim();
    const parsedSourceAmount = trimmedAmount ? parseFloat(trimmedAmount) : NaN;
    if (!trimmedAmount && !hasImages) {
      errors.amount = 'Please enter the card value / amount or attach card photos.';
    } else if (
      trimmedAmount &&
      (!Number.isFinite(parsedSourceAmount) || parsedSourceAmount <= 0 || parsedSourceAmount > 100000)
    ) {
      errors.amount = 'Please enter a valid card amount between 1 and 100,000.';
    }

    const cardRequirementCheck = validateBrandCardRequirements({
      brandIdOrName: activeBrandLookup,
      isCustomBrand: isCustomSourceBrand,
      cardCode,
      pin: securityPin,
      cvv: cardCvv,
      expiryDate: activeRequirement.expiryRequired ? `${expiryMonth}/${expiryYear}` : undefined,
      hasImages,
    });

    if (!cardRequirementCheck.valid) {
      if (cardRequirementCheck.errors.code) errors.code = cardRequirementCheck.errors.code;
      if (cardRequirementCheck.errors.pin) errors.pin = cardRequirementCheck.errors.pin;
      if (cardRequirementCheck.errors.cvv) errors.cvv = cardRequirementCheck.errors.cvv;
      if (cardRequirementCheck.errors.expiry) errors.expiry = cardRequirementCheck.errors.expiry;
    }

    if (isCustomTargetBrand && !customTargetBrandName.trim()) {
      errors.targetBrand = 'Please enter the preferred card name you want to swap to.';
    } else if (!isCustomTargetBrand && !selectedTargetBrand) {
      errors.targetBrand = 'Please choose the preferred card you want to swap to.';
    }

    const trimmedSwapToAmount = swapToAmount.trim();
    const parsedDesiredAmount = trimmedSwapToAmount ? parseFloat(trimmedSwapToAmount) : NaN;
    if (
      trimmedSwapToAmount &&
      (!Number.isFinite(parsedDesiredAmount) || parsedDesiredAmount <= 0 || parsedDesiredAmount > 100000)
    ) {
      errors.swapToAmount = 'Please enter a valid desired amount between 1 and 100,000.';
    }

    const emailClean = deliveryEmail.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailClean || !emailRegex.test(emailClean)) {
      errors.email = 'Please enter a valid email address to receive your desired card.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      if (errors.code || errors.pin || errors.cvv) {
        const el = document.getElementById('swap-card-code-input');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setFormErrors({});
    setApiError(null);
    setIsSubmitting(true);

    try {
      const safeAmount =
        Number.isFinite(parsedSourceAmount) && parsedSourceAmount > 0 ? parsedSourceAmount : 0;
      const safeSwapToAmount =
        Number.isFinite(parsedDesiredAmount) && parsedDesiredAmount > 0
          ? parsedDesiredAmount
          : safeAmount > 0
          ? safeAmount
          : undefined;
      const formattedExpiry =
        activeRequirement.expiryRequired && expiryMonth && expiryYear
          ? `${expiryMonth}/${expiryYear}`
          : undefined;

      const submittedCardNumber = cardCode.trim()
        ? cardCode.trim()
        : `[Swap Photo Verification - ${uploadedImages.length} Photo${uploadedImages.length > 1 ? 's' : ''}]`;

      const res = await apiRequest<any>('/validation/swap', {
        method: 'POST',
        body: JSON.stringify({
          brand: effectiveSourceBrandName,
          cardNumber: submittedCardNumber,
          pin: securityPin.trim() || undefined,
          cvv: cardCvv.trim() || undefined,
          expiryDate: formattedExpiry,
          expiryMonth: activeRequirement.expiryRequired ? expiryMonth : undefined,
          expiryYear: activeRequirement.expiryRequired ? expiryYear : undefined,
          images: uploadedImages,
          currency: sourceCurrency,
          cardAmount: safeAmount,
          swapToBrand: effectiveTargetBrandName,
          swapToCurrency: targetCurrency,
          swapToAmount: safeSwapToAmount,
          deliveryEmail: emailClean,
          notes: swapNote.trim() || undefined,
        }),
      });

      const record = res?.data && typeof res.data === 'object' ? res.data : res;
      if (record && (record.swapId || record.validationId || record.id)) {
        const resultSourceAmount =
          typeof record.cardAmount === 'number' ? record.cardAmount : safeAmount;
        const resultTargetAmount =
          typeof record.swapToAmount === 'number'
            ? record.swapToAmount
            : safeSwapToAmount ?? resultSourceAmount;
        setSwapResult({
          swapId: record.swapId || record.validationId || record.id,
          brand: record.brand || effectiveSourceBrandName,
          swapToBrand: record.swapToBrand || effectiveTargetBrandName,
          swapToCurrency: record.swapToCurrency || targetCurrency,
          swapToAmount: resultTargetAmount,
          deliveryEmail: record.deliveryEmail || emailClean,
          currency: record.currency || sourceCurrency,
          cardAmount: resultSourceAmount,
          status: record.status || 'PENDING',
          result: record.result || 'Swap request pending',
          imagesCount: typeof record.imagesCount === 'number' ? record.imagesCount : uploadedImages.length,
          createdAt: record.createdAt || new Date().toISOString(),
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setApiError(
          maskErrorMessage(
            res?.error?.message || res?.error,
            'We could not submit your card swap right now. Please try again.'
          )
        );
      }
    } catch (err: any) {
      setApiError(
        maskErrorMessage(err, 'Service is temporarily busy. Please try again in a moment.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="swap-card-page" className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-14 transition-colors">
      <SEO
        title="Swap Gift Card Online – Exchange Cards"
        description="Swap your gift card for Apple, Amazon, Steam, PlayStation, Xbox or Visa online. Enter card details, pick your desired card & amount, and receive by email."
        canonicalPath="/swap"
        keywords={[
          'swap gift card',
          'swap card',
          'exchange gift card online',
          'trade gift card for another brand',
          'convert gift card to amazon',
          'swap apple gift card',
          'swap steam gift card',
          'swap visa gift card',
          'gift card exchange platform',
          'allcardstatus swap card',
        ]}
        structuredData={[
          {
            "@context": "https://schema.org",
            "@type": "Service",
            "name": "AllCardStatus Gift Card Swap",
            "serviceType": "Online Gift Card Exchange & Brand Swap",
            "url": "https://allcardstatus.com/swap",
            "provider": {
              "@type": "Organization",
              "name": "AllCardStatus",
              "url": "https://allcardstatus.com"
            },
            "description": "Exchange unused Apple, Amazon, Steam, PlayStation, Xbox, Visa, or Razer Gold gift cards for any preferred brand and amount with encrypted verification and direct email delivery."
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
              {
                "@type": "Question",
                "name": "How does Swap Card work on AllCardStatus?",
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": "Enter the brand, currency, amount, and card code (or photos) of the gift card you have, pick the preferred gift card brand and desired amount you want to swap to, and enter the email address where your desired card will be sent."
                }
              },
              {
                "@type": "Question",
                "name": "Which gift cards can be swapped?",
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": "Visitors can swap Apple, Amazon, Steam, PlayStation, Xbox, Visa, Vanilla Visa, Razer Gold, Sephora, Roblox, Google Play, and custom retail or gaming cards."
                }
              }
            ]
          }
        ]}
      />

      <PageContainer breadcrumbs={[{ label: 'Swap Card' }]}>
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/70">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Instant Card Swap Desk</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Swap Gift Card for Any Brand
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Enter the card details you currently have, select the preferred gift card you want to swap to, and enter your delivery email to receive your desired card.
            </p>
          </div>

          {swapResult ? (
            /* SWAP CONFIRMATION RECEIPT */
            <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-lg space-y-6 animate-in fade-in zoom-in-95 duration-200">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Swap Request Submitted
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  We have received your card details. Once verified, your desired{' '}
                  <strong className="text-slate-800 dark:text-slate-200">{swapResult.swapToBrand}</strong>{' '}
                  card will be delivered to{' '}
                  <strong className="text-[#2563EB] dark:text-blue-400">{swapResult.deliveryEmail}</strong>.
                </p>
              </div>

              {/* Card-to-card visual swap banner */}
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 p-4 flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0 flex items-center gap-2.5">
                  <img
                    src={selectedSourceBrand?.image || '/cards/visa-blue.svg'}
                    alt={swapResult.brand}
                    referrerPolicy="no-referrer"
                    className="w-14 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Card Submitted
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate block">
                      {swapResult.brand}
                    </span>
                  </div>
                </div>

                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <ArrowRight className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0 flex items-center justify-end gap-2.5 text-right">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                      Swap To
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate block">
                      {swapResult.swapToBrand}
                    </span>
                  </div>
                  <img
                    src={selectedTargetBrand?.image || '/cards/amazon.svg'}
                    alt={swapResult.swapToBrand}
                    referrerPolicy="no-referrer"
                    className="w-14 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                </div>
              </div>

              {/* Details table */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-blue-500" />
                    Reference ID
                  </span>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate">
                      {swapResult.swapId}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyRef(swapResult.swapId)}
                      className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      title="Copy Swap Reference ID"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <CreditCard className="w-3.5 h-3.5 text-blue-500" />
                    Card Amount
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {swapResult.cardAmount > 0
                      ? `${swapResult.currency} ${CURRENCY_SYMBOLS[swapResult.currency] || '$'}${swapResult.cardAmount.toFixed(2)}`
                      : `${swapResult.currency} (Photo Attached)`}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-blue-500" />
                    Desired Card
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white text-right">
                    {swapResult.swapToBrand} ({swapResult.swapToCurrency}
                    {swapResult.swapToAmount > 0
                      ? ` ${CURRENCY_SYMBOLS[swapResult.swapToCurrency] || '$'}${swapResult.swapToAmount.toFixed(2)}`
                      : ''}
                    )
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-blue-500" />
                    Delivery Email
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-[#2563EB] dark:text-blue-400 break-all text-right">
                    {swapResult.deliveryEmail}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-blue-500" />
                    Submitted
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {new Date(swapResult.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleResetSwap}
                  className="w-full py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Swap Another Card</span>
                </button>

                <button
                  type="button"
                  onClick={openCustomerServiceChat}
                  className="w-full py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs sm:text-sm border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Customer Service Help</span>
                </button>

                {isAdmin && (
                  <Link
                    to="/admin"
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <span>📊</span>
                    <span>View in Admin Table</span>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            /* MAIN SWAP CARD FORM + LIVE SUMMARY */
            <form onSubmit={handleSubmitSwap} className="flex flex-col lg:grid lg:grid-cols-12 gap-6 items-start">
              {/* LIVE SUMMARY COLUMN - First on mobile for easy mobile view */}
              <div className="order-first lg:order-last lg:col-span-5 lg:sticky lg:top-24 space-y-4 w-full">
                <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-3 sm:space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>Swap Summary</span>
                    </h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/70">
                      Live Preview
                    </span>
                  </div>

                  {/* Side-by-side preview */}
                  <div className="grid grid-cols-11 items-center gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                    <div className="col-span-5 text-center space-y-1.5">
                      <div className="aspect-16/10 rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <img
                          src={selectedSourceBrand?.image || '/cards/visa-blue.svg'}
                          alt={effectiveSourceBrandName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        You Have
                      </span>
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white block truncate">
                        {effectiveSourceBrandName}
                      </span>
                    </div>

                    <div className="col-span-1 flex justify-center">
                      <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    <div className="col-span-5 text-center space-y-1.5">
                      <div className="aspect-16/10 rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700">
                        <img
                          src={selectedTargetBrand?.image || '/cards/amazon.svg'}
                          alt={effectiveTargetBrandName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                        Swap To
                      </span>
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white block truncate">
                        {effectiveTargetBrandName}
                      </span>
                    </div>
                  </div>

                  {/* Summary lines */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Your Card</span>
                      <span className="font-bold text-slate-900 dark:text-white text-right">
                        {effectiveSourceBrandName} ({sourceCurrency}
                        {cardAmount.trim()
                          ? ` ${CURRENCY_SYMBOLS[sourceCurrency] || '$'}${cardAmount.trim()}`
                          : ' — Enter amount'}
                        )
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Desired Card</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 text-right">
                        {effectiveTargetBrandName} ({targetCurrency}
                        {swapToAmount.trim()
                          ? ` ${CURRENCY_SYMBOLS[targetCurrency] || '$'}${swapToAmount.trim()}`
                          : cardAmount.trim()
                          ? ` ${CURRENCY_SYMBOLS[targetCurrency] || '$'}${cardAmount.trim()}`
                          : ''}
                        )
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Delivery Email</span>
                      <span className="font-semibold text-[#2563EB] dark:text-blue-400 truncate max-w-[200px] text-right">
                        {deliveryEmail.trim() || 'Not entered yet'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <span>
                      Your submitted card is verified immediately, and the swapped{' '}
                      <strong>{effectiveTargetBrandName}</strong> digital code is dispatched to your email.
                    </span>
                  </div>
                </div>
              </div>

              {/* LEFT / MAIN FORM COLUMN */}
              <div className="order-last lg:order-first lg:col-span-7 space-y-5 w-full">
                {apiError && (
                  <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs sm:text-sm text-red-700 dark:text-red-300 font-medium flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{apiError}</span>
                  </div>
                )}

                {/* SECTION 1: CARD YOU HAVE */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div>
                        <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                          Card You Have
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                          Choose your current card brand and enter its details
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomSourceBrand(!isCustomSourceBrand);
                        setFormErrors((prev) => ({
                          ...prev,
                          sourceBrand: undefined,
                          code: undefined,
                          pin: undefined,
                          cvv: undefined,
                          expiry: undefined,
                        }));
                      }}
                      className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                        isCustomSourceBrand
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {isCustomSourceBrand ? 'Choose from List' : '+ Custom Brand'}
                    </button>
                  </div>

                  {isCustomSourceBrand ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Your Card Brand / Merchant Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Best Buy, Walmart, Vanilla Visa..."
                        value={customSourceBrandName}
                        onChange={(e) => {
                          setCustomSourceBrandName(e.target.value);
                          if (formErrors.sourceBrand) setFormErrors((p) => ({ ...p, sourceBrand: undefined }));
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={sourceSearch}
                          onChange={(e) => setSourceSearch(e.target.value)}
                          placeholder="Filter the card you have (e.g. Apple, Steam, Visa)..."
                          className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-48 overflow-y-auto pr-1">
                        {filteredSourceBrands.map((brand) => {
                          const isSelected = selectedSourceBrand?.id === brand.id;
                          return (
                            <button
                              key={`src-${brand.id}`}
                              type="button"
                              onClick={() => {
                                setSelectedSourceBrand(brand);
                                setIsCustomSourceBrand(false);
                                setFormErrors((p) => ({
                                  ...p,
                                  sourceBrand: undefined,
                                  code: undefined,
                                  pin: undefined,
                                  cvv: undefined,
                                  expiry: undefined,
                                }));
                              }}
                              className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                                isSelected
                                  ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 ring-2 ring-blue-500/30'
                                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-700'
                              }`}
                            >
                              <div className="w-full aspect-16/10 rounded-lg overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/70">
                                <img
                                  src={brand.image}
                                  alt={brand.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate w-full text-center">
                                {brand.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {formErrors.sourceBrand && (
                    <p className="text-xs text-red-500 font-medium">{formErrors.sourceBrand}</p>
                  )}

                  {/* Currency & Card Amount */}
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="swap-source-currency" className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Card Currency
                        </label>
                        <select
                          id="swap-source-currency"
                          value={sourceCurrency}
                          onChange={(e) => setSourceCurrency(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                        >
                          {CURRENCIES.map((cur) => (
                            <option key={cur} value={cur}>
                              {cur}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="swap-card-amount" className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Card Value / Amount
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-xs sm:text-sm pointer-events-none">
                            {CURRENCY_SYMBOLS[sourceCurrency] || '$'}
                          </span>
                          <input
                            id="swap-card-amount"
                            type="text"
                            inputMode="decimal"
                            placeholder="Enter amount (e.g. 100.00)"
                            value={cardAmount}
                            onChange={(e) => {
                              const val = sanitizeAmountInput(e.target.value);
                              setCardAmount(val);
                              setSwapToAmount(val);
                              if (formErrors.amount) setFormErrors((p) => ({ ...p, amount: undefined }));
                            }}
                            className={`w-full ${
                              (CURRENCY_SYMBOLS[sourceCurrency] || '$').length > 1 ? 'pl-12' : 'pl-8'
                            } pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border text-xs sm:text-sm font-semibold text-slate-900 dark:text-white placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                              formErrors.amount ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'
                            }`}
                          />
                        </div>
                        {formErrors.amount && (
                          <p className="text-xs text-red-500 mt-1 font-medium">{formErrors.amount}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 mr-1">
                        Quick amount:
                      </span>
                      {QUICK_AMOUNTS.map((amt) => {
                        const active = cardAmount === amt || cardAmount === `${amt}.00`;
                        return (
                          <button
                            key={`src-amt-${amt}`}
                            type="button"
                            onClick={() => {
                              setCardAmount(amt);
                              setSwapToAmount(amt);
                              if (formErrors.amount) setFormErrors((p) => ({ ...p, amount: undefined }));
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                            }`}
                          >
                            {CURRENCY_SYMBOLS[sourceCurrency] || '$'}
                            {amt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card Code / Number */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <label htmlFor="swap-card-code-input" className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                        <span>{activeRequirement.codeLabel}</span>
                        {uploadedImages.length > 0 && (
                          <span className="ml-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
                            Optional with photos
                          </span>
                        )}
                      </label>

                      <div className="flex items-center gap-1.5">
                        {normalizedEnteredCode.length > 0 ? (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              !liveCodeCheck.errors.code
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : liveRule.requiredPrefixes &&
                                  !liveRule.requiredPrefixes.some((p) => normalizedEnteredCode.startsWith(p))
                                ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                            }`}
                          >
                            {normalizedEnteredCode.length}
                            {liveRule.exactLengths
                              ? `/${liveRule.exactLengths.join(' or ')}`
                              : `/${liveRule.maxLength}`}{' '}
                            {!liveCodeCheck.errors.code ? '✓ Valid' : 'chars'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                            {liveRule.codeRuleSummary}
                          </span>
                        )}
                      </div>
                    </div>
                    <input
                      id="swap-card-code-input"
                      type="text"
                      placeholder={
                        uploadedImages.length > 0
                          ? `${activeRequirement.codePlaceholder} (Optional - photos attached)`
                          : activeRequirement.codePlaceholder
                      }
                      value={cardCode}
                      onChange={(e) => {
                        setCardCode(e.target.value.toUpperCase());
                        if (formErrors.code) setFormErrors((p) => ({ ...p, code: undefined }));
                      }}
                      className={`w-full px-4 py-3 font-mono uppercase rounded-xl bg-slate-50 dark:bg-slate-800/80 border text-sm text-slate-900 dark:text-white tracking-wide focus:outline-none focus:ring-2 ${
                        formErrors.code
                          ? 'border-red-500 focus:ring-red-500'
                          : normalizedEnteredCode.length > 0 && !liveCodeCheck.errors.code
                          ? 'border-emerald-500 focus:ring-emerald-500'
                          : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'
                      }`}
                    />
                    {formErrors.code ? (
                      <p className="text-xs text-red-500 mt-1 font-semibold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{formErrors.code}</span>
                      </p>
                    ) : normalizedEnteredCode.length > 0 && liveCodeCheck.errors.code ? (
                      <p
                        className={`text-[11px] mt-1 font-semibold ${
                          liveRule.requiredPrefixes &&
                          !liveRule.requiredPrefixes.some((p) => normalizedEnteredCode.startsWith(p))
                            ? 'text-red-500'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {liveCodeCheck.errors.code}
                      </p>
                    ) : normalizedEnteredCode.length > 0 && !liveCodeCheck.errors.code ? (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
                        ✓ Format verified ({liveRule.codeRuleSummary})
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 font-medium">
                        {activeRequirement.codeHelperText}
                      </p>
                    )}
                  </div>

                  {/* Conditional PIN */}
                  {activeRequirement.pinRequired && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <label htmlFor="swap-pin-input" className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                            {activeRequirement.pinLabel || 'PIN'}
                          </label>
                          {liveRule.pinRequired && liveRule.pinMinLength && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                cleanEnteredPin.length > 0 && !liveCodeCheck.errors.pin
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {cleanEnteredPin.length > 0
                                ? `${cleanEnteredPin.length}/${
                                    liveRule.pinMinLength === liveRule.pinMaxLength
                                      ? liveRule.pinMinLength
                                      : `${liveRule.pinMinLength}-${liveRule.pinMaxLength}`
                                  }`
                                : `${
                                    liveRule.pinMinLength === liveRule.pinMaxLength
                                      ? liveRule.pinMinLength
                                      : `${liveRule.pinMinLength}-${liveRule.pinMaxLength}`
                                  } ${liveRule.pinNumericOnly ? 'digits' : 'chars'} required`}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowPin(!showPin)}
                          className="text-slate-400 hover:text-slate-600 text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          {showPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          <span>{showPin ? 'Hide' : 'Show'}</span>
                        </button>
                      </div>
                      <input
                        id="swap-pin-input"
                        type={showPin ? 'text' : 'password'}
                        maxLength={liveRule.pinMaxLength ? liveRule.pinMaxLength + 4 : 16}
                        placeholder={activeRequirement.pinPlaceholder || 'Enter security PIN'}
                        value={securityPin}
                        onChange={(e) => {
                          setSecurityPin(e.target.value.toUpperCase());
                          if (formErrors.pin) setFormErrors((p) => ({ ...p, pin: undefined }));
                        }}
                        className={`w-full px-4 py-2.5 font-mono uppercase rounded-xl bg-slate-50 dark:bg-slate-800/80 border text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                          formErrors.pin ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      />
                      {formErrors.pin && (
                        <p className="text-xs text-red-500 mt-1 font-semibold">{formErrors.pin}</p>
                      )}
                    </div>
                  )}

                  {/* Conditional CVV & Expiry */}
                  {(activeRequirement.cvvRequired || activeRequirement.expiryRequired) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeRequirement.cvvRequired && (
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <label htmlFor="swap-cvv-input" className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                                {activeRequirement.cvvLabel || 'CVV'}
                              </label>
                              {liveRule.cvvRequired && (
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                    cleanEnteredCvv.length > 0 && !liveCodeCheck.errors.cvv
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {cleanEnteredCvv.length}/{liveRule.cvvMaxLength || 3}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowCvv(!showCvv)}
                              className="text-slate-400 hover:text-slate-600 text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              {showCvv ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              <span>{showCvv ? 'Hide' : 'Show'}</span>
                            </button>
                          </div>
                          <input
                            id="swap-cvv-input"
                            type={showCvv ? 'text' : 'password'}
                            maxLength={liveRule.cvvMaxLength || 4}
                            placeholder={activeRequirement.cvvPlaceholder || '3-digit CVV'}
                            value={cardCvv}
                            onChange={(e) => {
                              setCardCvv(e.target.value.replace(/[^0-9]/g, ''));
                              if (formErrors.cvv) setFormErrors((p) => ({ ...p, cvv: undefined }));
                            }}
                            className={`w-full px-4 py-2.5 font-mono rounded-xl bg-slate-50 dark:bg-slate-800/80 border text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                              formErrors.cvv ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'
                            }`}
                          />
                          {formErrors.cvv && (
                            <p className="text-xs text-red-500 mt-1 font-semibold">{formErrors.cvv}</p>
                          )}
                        </div>
                      )}

                      {activeRequirement.expiryRequired && (
                        <div>
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                            Expiry Date
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={expiryMonth}
                              onChange={(e) => {
                                setExpiryMonth(e.target.value);
                                if (formErrors.expiry) setFormErrors((p) => ({ ...p, expiry: undefined }));
                              }}
                              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white cursor-pointer"
                            >
                              {Array.from({ length: 12 }, (_, idx) => {
                                const m = String(idx + 1).padStart(2, '0');
                                return (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                );
                              })}
                            </select>
                            <select
                              value={expiryYear}
                              onChange={(e) => {
                                setExpiryYear(e.target.value);
                                if (formErrors.expiry) setFormErrors((p) => ({ ...p, expiry: undefined }));
                              }}
                              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white cursor-pointer"
                            >
                              {['2025', '2026', '2027', '2028', '2029', '2030', '2031', '2032'].map((y) => (
                                <option key={y} value={y}>
                                  {y}
                                </option>
                              ))}
                            </select>
                          </div>
                          {formErrors.expiry && (
                            <p className="text-xs text-red-500 mt-1 font-semibold">{formErrors.expiry}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional Scan / Upload Card Photo */}
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setIsScanModalOpen(true)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        uploadedImages.length > 0
                          ? 'bg-blue-600 hover:bg-blue-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>
                        {uploadedImages.length > 0
                          ? `Card Photos Attached (${uploadedImages.length}/3)`
                          : 'Upload / Scan Card Photo (Optional)'}
                      </span>
                    </button>

                    {uploadedImages.length > 0 && (
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-1.5">
                          {uploadedImages.map((img, i) => (
                            <img
                              key={i}
                              src={img}
                              alt={`Card ${i + 1}`}
                              className="w-7 h-7 rounded-md object-cover ring-2 ring-white dark:ring-slate-900"
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setUploadedImages([])}
                          className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                          title="Clear photos"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* SECTION 2: PREFERRED CARD TO SWAP TO */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div>
                        <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                          Preferred Card to Swap To
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                          Select the gift card brand you want in return
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomTargetBrand(!isCustomTargetBrand);
                        setFormErrors((p) => ({ ...p, targetBrand: undefined }));
                      }}
                      className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                        isCustomTargetBrand
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {isCustomTargetBrand ? 'Choose from List' : '+ Other Desired Card'}
                    </button>
                  </div>

                  {isCustomTargetBrand ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Desired Card Brand Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Nintendo eShop, Walmart, Sephora..."
                        value={customTargetBrandName}
                        onChange={(e) => {
                          setCustomTargetBrandName(e.target.value);
                          if (formErrors.targetBrand) setFormErrors((p) => ({ ...p, targetBrand: undefined }));
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={targetSearch}
                          onChange={(e) => setTargetSearch(e.target.value)}
                          placeholder="Search preferred card (e.g. Amazon, PlayStation, Visa)..."
                          className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-48 overflow-y-auto pr-1">
                        {filteredTargetBrands.map((brand) => {
                          const isSelected = selectedTargetBrand?.id === brand.id;
                          return (
                            <button
                              key={`dst-${brand.id}`}
                              type="button"
                              onClick={() => {
                                setSelectedTargetBrand(brand);
                                setIsCustomTargetBrand(false);
                                setFormErrors((p) => ({ ...p, targetBrand: undefined }));
                              }}
                              className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                                isSelected
                                  ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/30'
                                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-700'
                              }`}
                            >
                              <div className="w-full aspect-16/10 rounded-lg overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/70">
                                <img
                                  src={brand.image}
                                  alt={brand.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate w-full text-center">
                                {brand.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {formErrors.targetBrand && (
                    <p className="text-xs text-red-500 font-medium">{formErrors.targetBrand}</p>
                  )}

                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="swap-target-currency" className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Preferred Card Region / Currency
                        </label>
                        <select
                          id="swap-target-currency"
                          value={targetCurrency}
                          onChange={(e) => setTargetCurrency(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                        >
                          {CURRENCIES.map((cur) => (
                            <option key={`tgt-${cur}`} value={cur}>
                              {cur}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="swap-desired-amount" className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Desired Card Amount
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-xs sm:text-sm pointer-events-none">
                            {CURRENCY_SYMBOLS[targetCurrency] || '$'}
                          </span>
                          <input
                            id="swap-desired-amount"
                            type="text"
                            inputMode="decimal"
                            placeholder={
                              cardAmount.trim()
                                ? `Match ${cardAmount.trim()} or enter custom`
                                : 'Enter desired amount (e.g. 100.00)'
                            }
                            value={swapToAmount}
                            onChange={(e) => {
                              setSwapToAmount(sanitizeAmountInput(e.target.value));
                              if (formErrors.swapToAmount) {
                                setFormErrors((p) => ({ ...p, swapToAmount: undefined }));
                              }
                            }}
                            className={`w-full ${
                              (CURRENCY_SYMBOLS[targetCurrency] || '$').length > 1 ? 'pl-12' : 'pl-8'
                            } pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border text-xs sm:text-sm font-semibold text-slate-900 dark:text-white placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                              formErrors.swapToAmount ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'
                            }`}
                          />
                        </div>
                        {formErrors.swapToAmount ? (
                          <p className="text-xs text-red-500 mt-1 font-medium">{formErrors.swapToAmount}</p>
                        ) : (
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                            Type any custom denomination or leave blank to match your card value.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 mr-1">
                        Quick desired:
                      </span>
                      {QUICK_AMOUNTS.map((amt) => {
                        const active = swapToAmount === amt || swapToAmount === `${amt}.00`;
                        return (
                          <button
                            key={`tgt-amt-${amt}`}
                            type="button"
                            onClick={() => {
                              setSwapToAmount(amt);
                              if (formErrors.swapToAmount) {
                                setFormErrors((p) => ({ ...p, swapToAmount: undefined }));
                              }
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                            }`}
                          >
                            {CURRENCY_SYMBOLS[targetCurrency] || '$'}
                            {amt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* SECTION 3: DELIVERY EMAIL */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="w-7 h-7 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div>
                      <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                        Where Should We Send Your Desired Card?
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                        Enter the email address for your swapped digital card delivery
                      </p>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="swap-delivery-email" className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Delivery Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="swap-delivery-email"
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={deliveryEmail}
                        onChange={(e) => {
                          setDeliveryEmail(e.target.value);
                          if (formErrors.email) setFormErrors((p) => ({ ...p, email: undefined }));
                        }}
                        className={`w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                          formErrors.email ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      />
                    </div>
                    {formErrors.email ? (
                      <p className="text-xs text-red-500 mt-1 font-medium">{formErrors.email}</p>
                    ) : (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                        Your preferred {effectiveTargetBrandName} gift card code will be delivered to this email.
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="swap-note-input" className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Optional Note (Denomination / Instructions)
                    </label>
                    <input
                      id="swap-note-input"
                      type="text"
                      placeholder="Optional: e.g. Send as two $50 codes or US region"
                      value={swapNote}
                      onChange={(e) => setSwapNote(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <button
                    id="btn-submit-swap-card"
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 px-5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md shadow-red-600/20 transition-all cursor-pointer active:scale-[0.99]"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Submitting Swap Request...</span>
                      </>
                    ) : (
                      <>
                        <ArrowLeftRight className="w-4 h-4" />
                        <span>Swap Card</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    <span>256-bit SSL encrypted card details & instant delivery tracking</span>
                  </div>
                </div>
              </div>


            </form>
          )}
          {/* SEO INFORMATIONAL GUIDE FOR GIFT CARD SWAPPING */}
          <section className="mt-10 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-xs space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                How Gift Card Swapping Works on AllCardStatus
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Have an unused gift card you want to trade for a different store or gaming wallet? Use our encrypted{' '}
                <strong>Swap Card</strong> desk to exchange Apple, Amazon, Steam, Visa, Vanilla Visa, PlayStation, Xbox,
                Razer Gold, and custom retail gift cards for the exact brand, currency, and desired amount you prefer.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs sm:text-sm">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-1">
                <h3 className="font-bold text-slate-900 dark:text-white">1. Enter Card You Have</h3>
                <p className="text-slate-600 dark:text-slate-400">
                  Select your current card brand, currency, and value, then provide the claim code or attach clear card photos.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-1">
                <h3 className="font-bold text-slate-900 dark:text-white">2. Choose Preferred Card & Amount</h3>
                <p className="text-slate-600 dark:text-slate-400">
                  Pick the target gift card brand you want to swap to along with your desired currency and denomination.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-1">
                <h3 className="font-bold text-slate-900 dark:text-white">3. Receive by Email</h3>
                <p className="text-slate-600 dark:text-slate-400">
                  Provide your delivery email address to receive your verified swapped gift card code directly in your inbox.
                </p>
              </div>
            </div>
          </section>
        </div>
      </PageContainer>

      <ScanGiftCardModal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        brandName={effectiveSourceBrandName}
        brandId={selectedSourceBrand?.id || 'custom'}
        initialImages={uploadedImages}
        onApplyData={handleScanAppliedData}
      />
    </div>
  );
};

export default SwapCard;
