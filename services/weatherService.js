const { getCache, setCache } = require('../config/redis');
const { apiRequest, buildQueryString } = require('../utils/apiHelpers');

const WEATHER_BASE = process.env.WEATHER_BASE_URL || 'https://api.open-meteo.com/v1';
const GEO_BASE = process.env.GEOCODING_BASE_URL || 'https://geocoding-api.open-meteo.com/v1';

// ─── WMO Weather code to description and icon mapping ────────────────────
const WMO_CODES = {
  0: { desc: 'Clear sky', icon: '☀️', type: 'clear' },
  1: { desc: 'Mainly clear', icon: '🌤️', type: 'few-clouds' },
  2: { desc: 'Partly cloudy', icon: '⛅', type: 'scattered-clouds' },
  3: { desc: 'Overcast', icon: '☁️', type: 'overcast' },
  45: { desc: 'Foggy', icon: '🌫️', type: 'fog' },
  48: { desc: 'Icy fog', icon: '🌫️', type: 'fog' },
  51: { desc: 'Light drizzle', icon: '🌦️', type: 'drizzle' },
  53: { desc: 'Drizzle', icon: '🌦️', type: 'drizzle' },
  55: { desc: 'Heavy drizzle', icon: '🌧️', type: 'rain' },
  61: { desc: 'Light rain', icon: '🌧️', type: 'rain' },
  63: { desc: 'Rain', icon: '🌧️', type: 'rain' },
  65: { desc: 'Heavy rain', icon: '🌧️', type: 'rain' },
  71: { desc: 'Light snow', icon: '🌨️', type: 'snow' },
  73: { desc: 'Snow', icon: '❄️', type: 'snow' },
  75: { desc: 'Heavy snow', icon: '❄️', type: 'snow' },
  80: { desc: 'Showers', icon: '🌦️', type: 'showers' },
  81: { desc: 'Heavy showers', icon: '🌧️', type: 'rain' },
  95: { desc: 'Thunderstorm', icon: '⛈️', type: 'thunderstorm' },
  96: { desc: 'Thunderstorm with hail', icon: '⛈️', type: 'thunderstorm' },
};

const getWeatherInfo = (code) => WMO_CODES[code] || { desc: 'Unknown', icon: '🌡️', type: 'unknown' };

// ─── Geocode city name to lat/lon ─────────────────────────────────────────
const geocodeCity = async (city) => {
  const cacheKey = `geo:${city.toLowerCase()}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const data = await apiRequest({
    url: `${GEO_BASE}/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
    method: 'GET',
  });

  if (!data.results || data.results.length === 0) {
    const err = new Error(`City "${city}" not found`);
    err.statusCode = 404;
    throw err;
  }

  const result = data.results[0];
  const geoData = {
    name: result.name,
    country: result.country,
    countryCode: result.country_code,
    lat: result.latitude,
    lon: result.longitude,
    timezone: result.timezone,
    population: result.population,
    admin1: result.admin1,
  };

  await setCache(cacheKey, geoData, 86400); // Cache 24 hours
  return geoData;
};

// ─── Get current weather ─────────────────────────────────────────────────
const getCurrentWeather = async (city) => {
  const cacheKey = `weather:current:${city.toLowerCase()}`;
  const cached = await getCache(cacheKey);
  if (cached) return { ...cached, cacheHit: true };

  const geo = await geocodeCity(city);

  const params = buildQueryString({
    latitude: geo.lat,
    longitude: geo.lon,
    current: [
      'temperature_2m', 'relative_humidity_2m', 'apparent_temperature',
      'weather_code', 'wind_speed_10m', 'wind_direction_10m',
      'surface_pressure', 'visibility', 'uv_index', 'precipitation',
    ].join(','),
    wind_speed_unit: 'kmh',
    timezone: 'auto',
  });

  const data = await apiRequest({ url: `${WEATHER_BASE}/forecast?${params}`, method: 'GET' });
  const current = data.current;
  const wInfo = getWeatherInfo(current.weather_code);

  const result = {
    city: geo.name,
    country: geo.country,
    countryCode: geo.countryCode,
    region: geo.admin1,
    timezone: data.timezone,
    temperature: Math.round(current.temperature_2m),
    feelsLike: Math.round(current.apparent_temperature),
    humidity: current.relative_humidity_2m,
    windSpeed: Math.round(current.wind_speed_10m),
    windDirection: current.wind_direction_10m,
    pressure: Math.round(current.surface_pressure),
    visibility: Math.round((current.visibility || 0) / 1000), // Convert to km
    uvIndex: current.uv_index,
    precipitation: current.precipitation,
    description: wInfo.desc,
    icon: wInfo.icon,
    weatherType: wInfo.type,
    timestamp: current.time,
    cacheHit: false,
  };

  await setCache(cacheKey, result, 600); // Cache 10 minutes
  return result;
};

// ─── Get 7-day forecast ───────────────────────────────────────────────────
const getForecast = async (city) => {
  const cacheKey = `weather:forecast:${city.toLowerCase()}`;
  const cached = await getCache(cacheKey);
  if (cached) return { ...cached, cacheHit: true };

  const geo = await geocodeCity(city);

  const params = buildQueryString({
    latitude: geo.lat,
    longitude: geo.lon,
    daily: [
      'weather_code', 'temperature_2m_max', 'temperature_2m_min',
      'precipitation_sum', 'wind_speed_10m_max', 'sunrise', 'sunset',
      'uv_index_max', 'precipitation_probability_max',
    ].join(','),
    timezone: 'auto',
    forecast_days: 7,
  });

  const data = await apiRequest({ url: `${WEATHER_BASE}/forecast?${params}`, method: 'GET' });
  const daily = data.daily;

  const forecast = daily.time.map((date, i) => {
    const wInfo = getWeatherInfo(daily.weather_code[i]);
    return {
      date,
      dayName: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
      tempMax: Math.round(daily.temperature_2m_max[i]),
      tempMin: Math.round(daily.temperature_2m_min[i]),
      precipitation: daily.precipitation_sum[i],
      precipProbability: daily.precipitation_probability_max[i],
      windSpeed: Math.round(daily.wind_speed_10m_max[i]),
      sunrise: daily.sunrise[i],
      sunset: daily.sunset[i],
      uvIndex: daily.uv_index_max[i],
      description: wInfo.desc,
      icon: wInfo.icon,
      weatherType: wInfo.type,
    };
  });

  const result = {
    city: geo.name,
    country: geo.country,
    timezone: data.timezone,
    forecast,
    cacheHit: false,
  };

  await setCache(cacheKey, result, 1800); // Cache 30 minutes
  return result;
};

module.exports = { getCurrentWeather, getForecast, geocodeCity };
