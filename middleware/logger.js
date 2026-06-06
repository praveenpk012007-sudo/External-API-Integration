const ApiLog = require('../models/ApiLog');
const User = require('../models/User');

// ─── API request logger middleware ───────────────────────────────────────
const requestLogger = (req, res, next) => {
  const startTime = Date.now();

  // Paths to skip logging
  const skipPaths = ['/health', '/favicon.ico', '/public'];
  if (skipPaths.some((p) => req.path.startsWith(p))) return next();

  // Capture response end
  const originalSend = res.json.bind(res);
  res.json = function (data) {
    res.locals.responseBody = data;
    return originalSend(data);
  };

  res.on('finish', async () => {
    const responseTime = Date.now() - startTime;
    const isCacheHit = res.getHeader('X-Cache') === 'HIT';

    // Determine external API type
    let externalApi = 'none';
    if (req.path.includes('/weather')) externalApi = 'weather';
    else if (req.path.includes('/news')) externalApi = 'news';
    else if (req.path.includes('/currency')) externalApi = 'currency';

    try {
      await ApiLog.create({
        userId: req.user?._id || null,
        endpoint: req.originalUrl || req.path,
        method: req.method,
        statusCode: res.statusCode,
        responseTime,
        ipAddress: req.ip || req.connection?.remoteAddress || '',
        userAgent: req.headers['user-agent'] || '',
        cacheHit: isCacheHit,
        externalApi,
        errorMessage: res.statusCode >= 400 ? (res.locals.responseBody?.message || '') : '',
        queryParams: { ...req.query, ...req.params },
      });

      // Update user stats if authenticated
      if (req.user?._id) {
        const isSuccess = res.statusCode < 400;
        await User.updateOne(
          { _id: req.user._id },
          {
            $inc: {
              'apiStats.totalRequests': 1,
              'apiStats.successfulRequests': isSuccess ? 1 : 0,
              'apiStats.failedRequests': isSuccess ? 0 : 1,
            },
          }
        );
      }
    } catch (err) {
      // Never let logging failure break the app
      console.error('Logging error:', err.message);
    }
  });

  next();
};

module.exports = { requestLogger };
