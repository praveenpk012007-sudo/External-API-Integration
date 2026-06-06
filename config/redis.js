const NodeCache = require('node-cache');

// In-memory cache as the primary (Redis optional)
let redisClient = null;
const memoryCache = new NodeCache({ stdTTL: 300, checkperiod: 60 });

// Try to connect to Redis if URL is provided
const initRedis = async () => {
  if (!process.env.REDIS_URL) {
    console.log('ℹ️  Redis URL not configured, using in-memory cache');
    return null;
  }

  try {
    const redis = require('redis');
    const client = redis.createClient({ url: process.env.REDIS_URL });
    client.on('error', (err) => console.error('Redis error:', err));
    client.on('connect', () => console.log('✅ Redis connected'));
    await client.connect();
    redisClient = client;
    return client;
  } catch (err) {
    console.warn('⚠️  Redis unavailable, falling back to in-memory cache:', err.message);
    return null;
  }
};

const getCache = async (key) => {
  if (redisClient) {
    try {
      const val = await redisClient.get(key);
      return val ? JSON.parse(val) : null;
    } catch (e) {
      return memoryCache.get(key) || null;
    }
  }
  return memoryCache.get(key) || null;
};

const setCache = async (key, value, ttlSeconds = 300) => {
  if (redisClient) {
    try {
      await redisClient.setEx(key, ttlSeconds, JSON.stringify(value));
      return;
    } catch (e) {
      // fall through
    }
  }
  memoryCache.set(key, value, ttlSeconds);
};

const deleteCache = async (key) => {
  if (redisClient) {
    try {
      await redisClient.del(key);
    } catch (e) {
      // fall through
    }
  }
  memoryCache.del(key);
};

const flushAll = async () => {
  if (redisClient) {
    try {
      await redisClient.flushAll();
    } catch (e) {
      // fall through
    }
  }
  memoryCache.flushAll();
};

const getCacheStats = () => {
  return {
    type: redisClient ? 'redis' : 'memory',
    stats: memoryCache.getStats(),
  };
};

module.exports = { initRedis, getCache, setCache, deleteCache, flushAll, getCacheStats };
