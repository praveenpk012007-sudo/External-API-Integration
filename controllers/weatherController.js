const { getCurrentWeather, getForecast } = require('../services/weatherService');

// ─── GET /api/weather/current/:city ──────────────────────────────────────
const currentWeather = async (req, res, next) => {
  try {
    const { city } = req.params;
    if (!city || city.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'City name must be at least 2 characters.' });
    }

    const data = await getCurrentWeather(city.trim());
    if (data.cacheHit) res.setHeader('X-Cache', 'HIT');

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/weather/forecast/:city ─────────────────────────────────────
const forecast = async (req, res, next) => {
  try {
    const { city } = req.params;
    if (!city || city.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'City name must be at least 2 characters.' });
    }

    const data = await getForecast(city.trim());
    if (data.cacheHit) res.setHeader('X-Cache', 'HIT');

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

module.exports = { currentWeather, forecast };
