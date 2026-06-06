const { getCache, setCache } = require('../config/redis');
const { apiRequest, buildQueryString } = require('../utils/apiHelpers');

const CURRENCY_BASE = process.env.CURRENCY_BASE_URL || 'https://api.frankfurter.app';

// Supported currencies with names and flag emojis
const CURRENCIES = {
  USD: { name: 'US Dollar', flag: '🇺🇸', symbol: '$' },
  EUR: { name: 'Euro', flag: '🇪🇺', symbol: '€' },
  GBP: { name: 'British Pound', flag: '🇬🇧', symbol: '£' },
  JPY: { name: 'Japanese Yen', flag: '🇯🇵', symbol: '¥' },
  AUD: { name: 'Australian Dollar', flag: '🇦🇺', symbol: 'A$' },
  CAD: { name: 'Canadian Dollar', flag: '🇨🇦', symbol: 'C$' },
  CHF: { name: 'Swiss Franc', flag: '🇨🇭', symbol: 'CHF' },
  CNY: { name: 'Chinese Yuan', flag: '🇨🇳', symbol: '¥' },
  SEK: { name: 'Swedish Krona', flag: '🇸🇪', symbol: 'kr' },
  NZD: { name: 'New Zealand Dollar', flag: '🇳🇿', symbol: 'NZ$' },
  MXN: { name: 'Mexican Peso', flag: '🇲🇽', symbol: '$' },
  SGD: { name: 'Singapore Dollar', flag: '🇸🇬', symbol: 'S$' },
  HKD: { name: 'Hong Kong Dollar', flag: '🇭🇰', symbol: 'HK$' },
  NOK: { name: 'Norwegian Krone', flag: '🇳🇴', symbol: 'kr' },
  KRW: { name: 'South Korean Won', flag: '🇰🇷', symbol: '₩' },
  TRY: { name: 'Turkish Lira', flag: '🇹🇷', symbol: '₺' },
  INR: { name: 'Indian Rupee', flag: '🇮🇳', symbol: '₹' },
  BRL: { name: 'Brazilian Real', flag: '🇧🇷', symbol: 'R$' },
  ZAR: { name: 'South African Rand', flag: '🇿🇦', symbol: 'R' },
  DKK: { name: 'Danish Krone', flag: '🇩🇰', symbol: 'kr' },
};

// ─── Get live exchange rates ──────────────────────────────────────────────
const getLiveRates = async (base = 'USD') => {
  const validBase = base.toUpperCase();
  const cacheKey = `currency:rates:${validBase}`;
  const cached = await getCache(cacheKey);
  if (cached) return { ...cached, cacheHit: true };

  const data = await apiRequest({
    url: `${CURRENCY_BASE}/latest?from=${validBase}`,
    method: 'GET',
  });

  const enrichedRates = {};
  Object.entries(data.rates || {}).forEach(([code, rate]) => {
    enrichedRates[code] = {
      rate: parseFloat(rate.toFixed(6)),
      ...(CURRENCIES[code] || { name: code, flag: '🏳️', symbol: code }),
    };
  });

  const result = {
    base: data.base,
    date: data.date,
    rates: enrichedRates,
    baseCurrency: CURRENCIES[validBase] || { name: validBase, flag: '🏳️', symbol: validBase },
    currencies: CURRENCIES,
  };

  await setCache(cacheKey, result, 3600); // 1 hour cache
  return { ...result, cacheHit: false };
};

// ─── Convert currency ─────────────────────────────────────────────────────
const convertCurrency = async (amount, from, to) => {
  const fromCode = from.toUpperCase();
  const toCode = to.toUpperCase();
  const amountNum = parseFloat(amount);

  if (isNaN(amountNum) || amountNum <= 0) {
    throw Object.assign(new Error('Amount must be a positive number'), { statusCode: 400 });
  }

  if (fromCode === toCode) {
    return {
      from: fromCode,
      to: toCode,
      amount: amountNum,
      result: amountNum,
      rate: 1,
      date: new Date().toISOString().split('T')[0],
    };
  }

  const cacheKey = `currency:convert:${fromCode}:${toCode}`;
  const cached = await getCache(cacheKey);
  let rate;

  if (cached) {
    rate = cached.rate;
  } else {
    const data = await apiRequest({
      url: `${CURRENCY_BASE}/latest?from=${fromCode}&to=${toCode}`,
      method: 'GET',
    });
    rate = data.rates[toCode];
    await setCache(cacheKey, { rate, date: data.date }, 3600);
  }

  return {
    from: fromCode,
    to: toCode,
    amount: amountNum,
    result: parseFloat((amountNum * rate).toFixed(4)),
    rate: parseFloat(rate.toFixed(6)),
    fromCurrency: CURRENCIES[fromCode] || { name: fromCode, symbol: fromCode },
    toCurrency: CURRENCIES[toCode] || { name: toCode, symbol: toCode },
    date: new Date().toISOString().split('T')[0],
  };
};

// ─── Get historical rates ─────────────────────────────────────────────────
const getHistoricalRates = async (base = 'USD', days = 30) => {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const startStr = startDate.toISOString().split('T')[0];
  const endStr = endDate.toISOString().split('T')[0];

  const cacheKey = `currency:historical:${base}:${days}`;
  const cached = await getCache(cacheKey);
  if (cached) return { ...cached, cacheHit: true };

  const targetCurrencies = ['EUR', 'GBP', 'JPY', 'AUD', 'CAD'].filter((c) => c !== base.toUpperCase());

  const data = await apiRequest({
    url: `${CURRENCY_BASE}/${startStr}..${endStr}?from=${base.toUpperCase()}&to=${targetCurrencies.join(',')}`,
    method: 'GET',
  });

  const result = {
    base: data.base,
    startDate: startStr,
    endDate: endStr,
    rates: data.rates || {},
    currencies: targetCurrencies,
  };

  await setCache(cacheKey, result, 3600);
  return { ...result, cacheHit: false };
};

module.exports = { getLiveRates, convertCurrency, getHistoricalRates, CURRENCIES };
