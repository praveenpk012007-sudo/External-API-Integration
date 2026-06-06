const express = require('express');
const router = express.Router();
const { currentWeather, forecast } = require('../controllers/weatherController');
const { requireAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiter');

router.get('/current/:city', requireAuth, apiLimiter, currentWeather);
router.get('/forecast/:city', requireAuth, apiLimiter, forecast);

module.exports = router;
