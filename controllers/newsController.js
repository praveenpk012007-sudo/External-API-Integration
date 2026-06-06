const { getHeadlines, searchNews } = require('../services/newsService');

// ─── GET /api/news ────────────────────────────────────────────────────────
const getNews = async (req, res, next) => {
  try {
    const { category = 'general', country = 'us', max = 10, lang = 'en' } = req.query;
    const validCategories = ['general', 'business', 'technology', 'sports', 'entertainment', 'science', 'health'];
    const safeCategory = validCategories.includes(category) ? category : 'general';

    const data = await getHeadlines({ category: safeCategory, country, max: Math.min(parseInt(max) || 10, 20), lang });
    if (data.cacheHit) res.setHeader('X-Cache', 'HIT');

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/news/search ─────────────────────────────────────────────────
const search = async (req, res, next) => {
  try {
    const { q, query, lang = 'en', max = 10 } = req.query;
    const searchQuery = q || query;
    if (!searchQuery) {
      return res.status(400).json({ success: false, message: 'Search query (q) is required.' });
    }

    const data = await searchNews({ query: searchQuery, lang, max: Math.min(parseInt(max) || 10, 20) });
    if (data.cacheHit) res.setHeader('X-Cache', 'HIT');

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

module.exports = { getNews, search };
