// ─── Centralized Error Handler ────────────────────────────────────────────

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal Server Error';
  let details = null;

  // ── Mongoose Validation Error ──────────────────────────────────────────
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation Error';
    details = Object.values(err.errors).map((e) => e.message);
  }

  // ── Mongoose Duplicate Key ─────────────────────────────────────────────
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue)[0];
    message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists.`;
  }

  // ── Mongoose Cast Error (bad ObjectId) ────────────────────────────────
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // ── JWT Errors ─────────────────────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Session expired. Please login again.';
  }

  // ── Axios / External API Errors ────────────────────────────────────────
  if (err.isAxiosError) {
    if (err.code === 'ECONNABORTED') {
      statusCode = 504;
      message = 'External API request timed out. Please try again.';
    } else if (err.response?.status === 429) {
      statusCode = 429;
      message = 'External API rate limit exceeded. Please try again later.';
    } else if (err.response?.status === 401 || err.response?.status === 403) {
      statusCode = 502;
      message = 'External API authentication failed. Check API keys.';
    } else if (!err.response) {
      statusCode = 503;
      message = 'External API is unreachable. Please try again later.';
    } else {
      statusCode = 502;
      message = `External API error: ${err.response?.data?.message || err.message}`;
    }
  }

  // ── Log error ──────────────────────────────────────────────────────────
  if (statusCode >= 500) {
    console.error('❌ Server Error:', {
      message: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
      path: req.originalUrl,
      method: req.method,
    });
  }

  // ── Return JSON for API routes ──────────────────────────────────────────
  if (req.path.startsWith('/api/') || req.headers['content-type']?.includes('application/json')) {
    return res.status(statusCode).json({
      success: false,
      message,
      ...(details && { details }),
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
  }

  // ── Render error page for view routes ─────────────────────────────────
  return res.status(statusCode).render('error', {
    title: `Error ${statusCode}`,
    statusCode,
    message,
    user: req.user || null,
  });
};

// ─── 404 Handler ──────────────────────────────────────────────────────────
const notFound = (req, res, next) => {
  const err = new Error(`Route not found: ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
};

module.exports = { errorHandler, notFound };
