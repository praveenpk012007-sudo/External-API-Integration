const { getCache, setCache, getCacheStats } = require('../config/redis');

// Re-export cache functions with unified interface
module.exports = { getCache, setCache, getCacheStats };
