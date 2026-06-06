const axios = require('axios');

// ─── API helper: make request with timeout, retry, and error normalization ─

const DEFAULT_TIMEOUT = 10000; // 10s
const DEFAULT_RETRIES = 2;
const RETRY_DELAY = 1000; // 1s

/**
 * Make an HTTP request with retry logic and error normalization
 */
const apiRequest = async (config, options = {}) => {
  const { retries = DEFAULT_RETRIES, timeout = DEFAULT_TIMEOUT } = options;

  const axiosConfig = {
    timeout,
    headers: {
      'User-Agent': 'API-Dashboard/1.0',
      ...config.headers,
    },
    ...config,
  };

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await axios(axiosConfig);
      return response.data;
    } catch (err) {
      lastError = err;

      // Don't retry on client errors (4xx)
      if (err.response && err.response.status >= 400 && err.response.status < 500) {
        throw normalizeError(err);
      }

      // Retry on network errors and 5xx
      if (attempt < retries) {
        await sleep(RETRY_DELAY * (attempt + 1));
        continue;
      }
    }
  }

  throw normalizeError(lastError);
};

/**
 * Normalize axios errors into consistent format
 */
const normalizeError = (err) => {
  if (err.isAxiosError) {
    const status = err.response?.status;
    const data = err.response?.data;

    if (err.code === 'ECONNABORTED') {
      const error = new Error('Request timed out');
      error.statusCode = 504;
      return error;
    }

    if (!err.response) {
      const error = new Error('Network error: unable to reach external API');
      error.statusCode = 503;
      return error;
    }

    const message = data?.message || data?.error || data?.errors?.[0]?.message || `HTTP ${status}`;
    const error = new Error(message);
    error.statusCode = status >= 500 ? 502 : status;
    return error;
  }
  return err;
};

/**
 * Sleep helper for retry delays
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Build query string from object (filters out null/undefined values)
 */
const buildQueryString = (params) => {
  const filtered = Object.entries(params)
    .filter(([_, v]) => v !== null && v !== undefined && v !== '')
    .reduce((obj, [k, v]) => ({ ...obj, [k]: v }), {});
  return new URLSearchParams(filtered).toString();
};

/**
 * Classify API error type for user-friendly messages
 */
const classifyError = (err) => {
  const status = err.statusCode || err.status || 500;
  const types = {
    401: { type: 'auth_error', userMessage: 'API authentication failed. Check your API key.' },
    403: { type: 'forbidden', userMessage: 'Access denied by external API.' },
    404: { type: 'not_found', userMessage: 'The requested resource was not found.' },
    429: { type: 'rate_limit', userMessage: 'API rate limit reached. Please try again later.' },
    503: { type: 'unavailable', userMessage: 'External service is temporarily unavailable.' },
    504: { type: 'timeout', userMessage: 'Request timed out. The service may be slow.' },
  };
  return types[status] || { type: 'unknown', userMessage: err.message || 'An unexpected error occurred.' };
};

module.exports = { apiRequest, buildQueryString, classifyError, sleep };
