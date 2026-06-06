const express = require('express');
const router = express.Router();
const { getRates, convert, historical, listCurrencies } = require('../controllers/currencyController');
const { requireAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiter');

router.get('/rates', requireAuth, apiLimiter, getRates);
router.post('/convert', requireAuth, apiLimiter, convert);
router.get('/historical', requireAuth, apiLimiter, historical);
router.get('/list', requireAuth, listCurrencies);

module.exports = router;
