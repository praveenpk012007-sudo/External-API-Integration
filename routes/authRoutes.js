const express = require('express');
const router = express.Router();
const passport = require('passport');
const { body } = require('express-validator');
const { register, login, logout, getProfile, updateProfile, oauthCallback } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

// ─── Validation rules ─────────────────────────────────────────────────────
const registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain uppercase, lowercase, and number'),
];

const loginValidation = [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

// ─── Routes ───────────────────────────────────────────────────────────────
router.post('/register', authLimiter, registerValidation, register);
router.post('/login', authLimiter, loginValidation, login);
router.post('/logout', logout);
router.get('/logout', logout);
router.get('/profile', requireAuth, getProfile);
router.put('/profile', requireAuth, updateProfile);

// ─── Google OAuth ─────────────────────────────────────────────────────────
router.get('/google', (req, res, next) => {
  if (process.env.GOOGLE_CLIENT_ID === 'your_google_client_id') {
    return res.redirect('/login?error=oauth_not_configured');
  }
  passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
});

router.get('/google/callback',
  (req, res, next) => {
    passport.authenticate('google', { session: false, failureRedirect: '/login?error=google_auth_failed' })(req, res, next);
  },
  oauthCallback
);

// ─── GitHub OAuth ─────────────────────────────────────────────────────────
router.get('/github', (req, res, next) => {
  if (process.env.GITHUB_CLIENT_ID === 'your_github_client_id') {
    return res.redirect('/login?error=oauth_not_configured');
  }
  passport.authenticate('github', { scope: ['user:email'] })(req, res, next);
});

router.get('/github/callback',
  (req, res, next) => {
    passport.authenticate('github', { session: false, failureRedirect: '/login?error=github_auth_failed' })(req, res, next);
  },
  oauthCallback
);

module.exports = router;
