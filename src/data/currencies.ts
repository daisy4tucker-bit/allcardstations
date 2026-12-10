export interface CurrencyOption {
  code: string;
  symbol: string;
  name: string;
  rateAgainstUSD: number; // 1 USD = X Currency
  flag: string;
  popular?: boolean;
}

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', rateAgainstUSD: 1.0, flag: '🇺🇸', popular: true },
  { code: 'EUR', symbol: '€', name: 'Euro', rateAgainstUSD: 0.924, flag: '🇪🇺', popular: true },
  { code: 'GBP', symbol: '£', name: 'British Pound', rateAgainstUSD: 0.789, flag: '🇬🇧', popular: true },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', rateAgainstUSD: 1.362, flag: '🇨🇦', popular: true },
  { code: 'AUD', symbol: 'AU$', name: 'Australian Dollar', rateAgainstUSD: 1.528, flag: '🇦🇺', popular: true },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', rateAgainstUSD: 154.6, flag: '🇯🇵', popular: true },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', rateAgainstUSD: 0.892, flag: '🇨🇭', popular: true },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', rateAgainstUSD: 5.42, flag: '🇧🇷', popular: true },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', rateAgainstUSD: 83.45, flag: '🇮🇳', popular: true },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', rateAgainstUSD: 7.23, flag: '🇨🇳', popular: true },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', rateAgainstUSD: 3.673, flag: '🇦🇪', popular: true },
  { code: 'SGD', symbol: 'SG$', name: 'Singapore Dollar', rateAgainstUSD: 1.348, flag: '🇸🇬', popular: true },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', rateAgainstUSD: 1.642, flag: '🇳🇿', popular: true },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', rateAgainstUSD: 18.25, flag: '🇿🇦', popular: true },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', rateAgainstUSD: 17.85, flag: '🇲🇽', popular: true },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', rateAgainstUSD: 10.45, flag: '🇸🇪', popular: true },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', rateAgainstUSD: 32.8, flag: '🇹🇷', popular: true },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', rateAgainstUSD: 3.75, flag: '🇸🇦', popular: true },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', rateAgainstUSD: 7.82, flag: '🇭🇰' },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone', rateAgainstUSD: 10.85, flag: '🇳🇴' },
  { code: 'DKK', symbol: 'kr', name: 'Danish Krone', rateAgainstUSD: 6.90, flag: '🇩🇰' },
  { code: 'PLN', symbol: 'zł', name: 'Polish Złoty', rateAgainstUSD: 4.02, flag: '🇵🇱' },
  { code: 'CZK', symbol: 'Kč', name: 'Czech Koruna', rateAgainstUSD: 23.4, flag: '🇨🇿' },
  { code: 'HUF', symbol: 'Ft', name: 'Hungarian Forint', rateAgainstUSD: 368.5, flag: '🇭🇺' },
  { code: 'ILS', symbol: '₪', name: 'Israeli New Shekel', rateAgainstUSD: 3.68, flag: '🇮🇱' },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', rateAgainstUSD: 58.2, flag: '🇵🇭' },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', rateAgainstUSD: 16250, flag: '🇮🇩' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', rateAgainstUSD: 4.72, flag: '🇲🇾' },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', rateAgainstUSD: 36.8, flag: '🇹🇭' },
  { code: 'VND', symbol: '₫', name: 'Vietnamese Đồng', rateAgainstUSD: 25400, flag: '🇻🇳' },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', rateAgainstUSD: 1380, flag: '🇰🇷' },
  { code: 'CLP', symbol: 'CL$', name: 'Chilean Peso', rateAgainstUSD: 935, flag: '🇨🇱' },
  { code: 'ARS', symbol: 'AR$', name: 'Argentine Peso', rateAgainstUSD: 895, flag: '🇦🇷' },
  { code: 'COP', symbol: 'CO$', name: 'Colombian Peso', rateAgainstUSD: 3920, flag: '🇨🇴' },
  { code: 'PEN', symbol: 'S/', name: 'Peruvian Sol', rateAgainstUSD: 3.72, flag: '🇵🇪' },
  { code: 'EGP', symbol: 'E£', name: 'Egyptian Pound', rateAgainstUSD: 47.8, flag: '🇪🇬' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', rateAgainstUSD: 1480, flag: '🇳🇬' },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', rateAgainstUSD: 131.5, flag: '🇰🇪' },
  { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi', rateAgainstUSD: 15.2, flag: '🇬🇭' },
  { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', rateAgainstUSD: 278.4, flag: '🇵🇰' },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', rateAgainstUSD: 117.5, flag: '🇧🇩' },
  { code: 'UAH', symbol: '₴', name: 'Ukrainian Hryvnia', rateAgainstUSD: 40.8, flag: '🇺🇦' },
  { code: 'RON', symbol: 'lei', name: 'Romanian Leu', rateAgainstUSD: 4.60, flag: '🇷🇴' },
];

export const getCurrencyByCode = (code: string, dynamicRates?: Record<string, number>): CurrencyOption => {
  const base = SUPPORTED_CURRENCIES.find((c) => c.code.toUpperCase() === code.toUpperCase()) || SUPPORTED_CURRENCIES[0];
  if (dynamicRates && dynamicRates[base.code]) {
    return {
      ...base,
      rateAgainstUSD: dynamicRates[base.code],
    };
  }
  return base;
};

export const formatCurrencyAmount = (
  amount: number,
  currencyCode: string = 'USD'
): string => {
  const curr = getCurrencyByCode(currencyCode);
  if (curr.code === 'JPY') {
    return `${curr.symbol}${Math.round(amount).toLocaleString()}`;
  }
  return `${curr.symbol}${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Convert an amount from USD (or base currency) to target currency using live rates
export const convertAmount = (
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  liveRates?: Record<string, number>
): { convertedAmount: number; rate: number } => {
  const fromCode = fromCurrency.toUpperCase();
  const toCode = toCurrency.toUpperCase();
  
  const fromRate = liveRates?.[fromCode] ?? getCurrencyByCode(fromCode).rateAgainstUSD;
  const toRate = liveRates?.[toCode] ?? getCurrencyByCode(toCode).rateAgainstUSD;

  // Convert to USD first, then to target currency
  const inUSD = amount / (fromRate || 1.0);
  const converted = inUSD * (toRate || 1.0);
  const rate = (toRate || 1.0) / (fromRate || 1.0);

  return {
    convertedAmount: Number(converted.toFixed(2)),
    rate: Number(rate.toFixed(4)),
  };
};

// Estimate crypto conversion from fiat amount using live crypto and fiat rates
export const calculateCryptoEquivalent = (
  fiatAmount: number,
  fiatCurrencyCode: string,
  cryptoCode: string,
  liveFiatRates?: Record<string, number>,
  liveCryptoRates?: Record<string, number>
): { cryptoAmount: string; cryptoPriceUsd: number; live: boolean } => {
  const fiatRate = liveFiatRates?.[fiatCurrencyCode.toUpperCase()] ?? getCurrencyByCode(fiatCurrencyCode).rateAgainstUSD;
  const usdAmount = fiatAmount / (fiatRate || 1.0);

  // Default crypto prices in USD
  const defaultCryptoPrices: Record<string, number> = {
    BTC: 64200,
    ETH: 3450,
    USDT: 1.0,
    USDC: 1.0,
    LTC: 82.5,
    SOL: 145.0,
    TRX: 0.13,
  };

  const isLive = Boolean(liveCryptoRates && liveCryptoRates[cryptoCode.toUpperCase()]);
  const price = liveCryptoRates?.[cryptoCode.toUpperCase()] || defaultCryptoPrices[cryptoCode.toUpperCase()] || 64200;
  const rawCryptoAmount = usdAmount / price;

  let formattedAmount = '';
  if (cryptoCode === 'BTC' || cryptoCode === 'ETH') {
    formattedAmount = rawCryptoAmount.toFixed(8);
  } else if (cryptoCode === 'LTC') {
    formattedAmount = rawCryptoAmount.toFixed(6);
  } else if (cryptoCode === 'SOL') {
    formattedAmount = rawCryptoAmount.toFixed(4);
  } else if (cryptoCode === 'TRX') {
    formattedAmount = rawCryptoAmount.toFixed(2);
  } else {
    formattedAmount = rawCryptoAmount.toFixed(2);
  }

  return {
    cryptoAmount: formattedAmount,
    cryptoPriceUsd: price,
    live: isLive,
  };
};
