const { getCache, setCache } = require('../config/redis');
const { apiRequest, buildQueryString } = require('../utils/apiHelpers');

const GNEWS_BASE = process.env.GNEWS_BASE_URL || 'https://gnews.io/api/v4';
const GNEWS_API_KEY = process.env.GNEWS_API_KEY;

// ─── Fallback news (when no API key available) ────────────────────────────
const SAMPLE_NEWS = [
  {
    title: 'Tech Giants Report Record Q4 Earnings Amid AI Boom',
    description: 'Major technology companies reported extraordinary earnings this quarter, driven by unprecedented demand for artificial intelligence infrastructure and cloud services.',
    url: '#',
    image: null,
    publishedAt: new Date().toISOString(),
    source: { name: 'Tech Tribune', url: '#' },
    category: 'technology',
  },
  {
    title: 'Global Markets Reach All-Time Highs as Inflation Cools',
    description: 'Stock markets worldwide hit record levels as central banks signal potential rate cuts following encouraging inflation data in major economies.',
    url: '#',
    image: null,
    publishedAt: new Date(Date.now() - 3600000).toISOString(),
    source: { name: 'Financial Post', url: '#' },
    category: 'business',
  },
  {
    title: 'Breakthrough in Quantum Computing: 1000-Qubit Processor Unveiled',
    description: 'Scientists announce a major milestone in quantum computing with a new processor that could revolutionize cryptography, drug discovery, and optimization problems.',
    url: '#',
    image: null,
    publishedAt: new Date(Date.now() - 7200000).toISOString(),
    source: { name: 'Science Daily', url: '#' },
    category: 'science',
  },
  {
    title: 'Renewable Energy Now Cheaper Than Fossil Fuels in 90% of Countries',
    description: 'A landmark report shows that solar and wind energy have become the most economical power sources across most of the world, accelerating the clean energy transition.',
    url: '#',
    image: null,
    publishedAt: new Date(Date.now() - 10800000).toISOString(),
    source: { name: 'Energy Report', url: '#' },
    category: 'science',
  },
  {
    title: 'Championship Finals Draw Record 2 Billion Viewers Globally',
    description: 'The international sports championship finals broke all previous viewership records, with streaming platforms reporting historic concurrent user counts.',
    url: '#',
    image: null,
    publishedAt: new Date(Date.now() - 14400000).toISOString(),
    source: { name: 'Sports World', url: '#' },
    category: 'sports',
  },
  {
    title: 'New Study Links Mediterranean Diet to 25% Reduction in Heart Disease',
    description: 'A comprehensive 10-year study involving 50,000 participants confirms that adherence to a Mediterranean-style diet significantly reduces cardiovascular risk factors.',
    url: '#',
    image: null,
    publishedAt: new Date(Date.now() - 18000000).toISOString(),
    source: { name: 'Health Journal', url: '#' },
    category: 'health',
  },
];

// ─── Get headlines ────────────────────────────────────────────────────────
const getHeadlines = async ({ category = 'general', country = 'us', max = 10, lang = 'en' } = {}) => {
  const cacheKey = `news:headlines:${category}:${country}:${lang}`;
  const cached = await getCache(cacheKey);
  if (cached) return { ...cached, cacheHit: true };

  // Fallback to sample news if no API key
  if (!GNEWS_API_KEY || GNEWS_API_KEY === 'your_gnews_api_key_here') {
    const filtered = category === 'general'
      ? SAMPLE_NEWS
      : SAMPLE_NEWS.filter((n) => n.category === category);
    const result = { articles: filtered.slice(0, max), totalArticles: filtered.length, usingSampleData: true };
    return { ...result, cacheHit: false };
  }

  const params = buildQueryString({ category, country, max, lang, apikey: GNEWS_API_KEY });
  const data = await apiRequest({ url: `${GNEWS_BASE}/top-headlines?${params}`, method: 'GET' });

  const result = {
    articles: data.articles || [],
    totalArticles: data.totalArticles || 0,
    usingSampleData: false,
  };

  await setCache(cacheKey, result, 600); // 10 min cache
  return { ...result, cacheHit: false };
};

// ─── Search news ──────────────────────────────────────────────────────────
const searchNews = async ({ query, lang = 'en', max = 10, from, to } = {}) => {
  if (!query) throw Object.assign(new Error('Search query is required'), { statusCode: 400 });

  const cacheKey = `news:search:${query}:${lang}:${max}`;
  const cached = await getCache(cacheKey);
  if (cached) return { ...cached, cacheHit: true };

  // Fallback search on sample data
  if (!GNEWS_API_KEY || GNEWS_API_KEY === 'your_gnews_api_key_here') {
    const filtered = SAMPLE_NEWS.filter((n) =>
      n.title.toLowerCase().includes(query.toLowerCase()) ||
      n.description.toLowerCase().includes(query.toLowerCase())
    );
    return { articles: filtered.slice(0, max), totalArticles: filtered.length, usingSampleData: true, cacheHit: false };
  }

  const params = buildQueryString({ q: query, lang, max, from, to, apikey: GNEWS_API_KEY });
  const data = await apiRequest({ url: `${GNEWS_BASE}/search?${params}`, method: 'GET' });

  const result = {
    articles: data.articles || [],
    totalArticles: data.totalArticles || 0,
    usingSampleData: false,
  };

  await setCache(cacheKey, result, 300); // 5 min cache
  return { ...result, cacheHit: false };
};

module.exports = { getHeadlines, searchNews };
