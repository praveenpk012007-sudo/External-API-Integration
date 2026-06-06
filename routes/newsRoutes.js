const express = require('express');
const router = express.Router();
const { getNews, search } = require('../controllers/newsController');
const { requireAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiter');

router.get('/', requireAuth, apiLimiter, getNews);
router.get('/search', requireAuth, apiLimiter, search);

module.exports = router;
