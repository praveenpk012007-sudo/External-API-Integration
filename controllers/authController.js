const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const { generateToken, setTokenCookie } = require('../middleware/auth');

// ─── POST /api/auth/register ─────────────────────────────────────────────
const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }

    const { name, email, password } = req.body;

    // Check existing user
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const user = await User.create({ name: name.trim(), email: email.toLowerCase(), passwordHash });

    // Generate token
    const token = generateToken(user._id, user.role);
    setTokenCookie(res, token);

    await user.updateLastLogin();

    res.status(201).json({
      success: true,
      message: 'Account created successfully!',
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl },
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/auth/login ─────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }

    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.passwordHash) {
      return res.status(401).json({
        success: false,
        message: `This account uses ${user.oauthProvider} sign-in. Please use OAuth.`,
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated.' });
    }

    const token = generateToken(user._id, user.role);
    setTokenCookie(res, token);
    await user.updateLastLogin();

    res.json({
      success: true,
      message: 'Login successful!',
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl },
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/auth/logout ─────────────────────────────────────────────────
const logout = (req, res) => {
  res.clearCookie('jwt_token');
  if (req.session) req.session.destroy();
  if (req.path.startsWith('/api/') || req.headers['content-type']?.includes('json')) {
    return res.json({ success: true, message: 'Logged out successfully.' });
  }
  res.redirect('/login');
};

// ─── GET /api/auth/profile ─────────────────────────────────────────────────
const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        oauthProvider: user.oauthProvider,
        avatarUrl: user.avatarUrl,
        apiKey: user.apiKey,
        preferences: user.preferences,
        apiStats: user.apiStats,
        lastLogin: user.lastLogin,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/auth/profile ─────────────────────────────────────────────────
const updateProfile = async (req, res, next) => {
  try {
    const { name, preferences } = req.body;
    const updates = {};
    if (name) updates.name = name.trim();
    if (preferences) updates.preferences = { ...req.user.preferences, ...preferences };

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ success: true, message: 'Profile updated.', user });
  } catch (err) {
    next(err);
  }
};

// ─── OAuth callback handler ────────────────────────────────────────────────
const oauthCallback = (req, res) => {
  try {
    const token = generateToken(req.user._id, req.user.role);
    setTokenCookie(res, token);
    req.user.updateLastLogin().catch(() => {});
    res.redirect('/dashboard?login=success');
  } catch (err) {
    res.redirect('/login?error=oauth_failed');
  }
};

module.exports = { register, login, logout, getProfile, updateProfile, oauthCallback };
