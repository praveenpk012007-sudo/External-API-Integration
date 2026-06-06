const jwt = require('jsonwebtoken');
const User = require('../models/User');

// ─── Generate JWT token ───────────────────────────────────────────────────
const generateToken = (userId, role) => {
  return jwt.sign({ id: userId, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// ─── Set JWT cookie helper ────────────────────────────────────────────────
const setTokenCookie = (res, token) => {
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === 'true',
    sameSite: 'lax',
    maxAge: parseInt(process.env.COOKIE_MAX_AGE || '604800000'), // 7 days
  };
  res.cookie('jwt_token', token, options);
};

// ─── Middleware: Require JWT authentication ───────────────────────────────
const requireAuth = async (req, res, next) => {
  try {
    let token = req.cookies?.jwt_token;

    // Also check Authorization header
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'Authentication required. Please login.' });
      }
      return res.redirect('/login?redirect=' + encodeURIComponent(req.originalUrl));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user || !user.isActive) {
      res.clearCookie('jwt_token');
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'User not found or account deactivated.' });
      }
      return res.redirect('/login');
    }

    req.user = user;
    next();
  } catch (err) {
    res.clearCookie('jwt_token');
    if (err.name === 'TokenExpiredError') {
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'Session expired. Please login again.' });
      }
      return res.redirect('/login?error=session_expired');
    }
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ success: false, message: 'Invalid authentication token.' });
    }
    return res.redirect('/login');
  }
};

// ─── Middleware: Require Admin role ──────────────────────────────────────
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.user.role !== 'admin') {
    if (req.path.startsWith('/api/')) {
      return res.status(403).json({ success: false, message: 'Admin access required.' });
    }
    return res.status(403).render('error', {
      title: 'Access Denied',
      statusCode: 403,
      message: 'You need admin privileges to access this page.',
      user: req.user,
    });
  }
  next();
};

// ─── Middleware: Optional authentication (no redirect) ───────────────────
const optionalAuth = async (req, res, next) => {
  try {
    let token = req.cookies?.jwt_token;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (user && user.isActive) req.user = user;
    }
  } catch (err) {
    // silent fail — no auth required
  }
  next();
};

module.exports = { requireAuth, requireAdmin, optionalAuth, generateToken, setTokenCookie };
