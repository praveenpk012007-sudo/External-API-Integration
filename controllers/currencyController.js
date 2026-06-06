const { getLiveRates, convertCurrency, getHistoricalRates, CURRENCIES } = require('../services/currencyService');

// ─── GET /api/currency/rates ──────────────────────────────────────────────
const getRates = async (req, res, next) => {
  try {
    const { base = 'USD' } = req.query;
    const validBases = Object.keys(CURRENCIES);
    const safeBase = validBases.includes(base.toUpperCase()) ? base.toUpperCase() : 'USD';

    const data = await getLiveRates(safeBase);
    if (data.cacheHit) res.setHeader('X-Cache', 'HIT');

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/currency/convert ───────────────────────────────────────────
const convert = async (req, res, next) => {
  try {
    const { amount, from = 'USD', to = 'EUR' } = req.body;

    if (!amount) {
      return res.status(400).json({ success: false, message: 'Amount is required.' });
    }

    const data = await convertCurrency(amount, from, to);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/currency/historical ────────────────────────────────────────
const historical = async (req, res, next) => {
  try {
    const { base = 'USD', days = 30 } = req.query;
    const safeDays = Math.min(parseInt(days) || 30, 365);

    const data = await getHistoricalRates(base, safeDays);
    if (data.cacheHit) res.setHeader('X-Cache', 'HIT');

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/currency/list ───────────────────────────────────────────────
const listCurrencies = (req, res) => {
  res.json({ success: true, data: { currencies: CURRENCIES } });
};

module.exports = { getRates, convert, historical, listCurrencies };
