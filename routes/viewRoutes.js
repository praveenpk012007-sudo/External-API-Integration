const express = require('express');
const router = express.Router();
const { requireAuth, optionalAuth } = require('../middleware/auth');

// ─── Public routes ────────────────────────────────────────────────────────
router.get('/', optionalAuth, (req, res) => {
  if (req.user) return res.redirect('/dashboard');
  res.render('index', { title: 'API Dashboard - Home', user: null });
});

router.get('/login', optionalAuth, (req, res) => {
  if (req.user) return res.redirect('/dashboard');
  res.render('auth/login', {
    title: 'Login - API Dashboard',
    user: null,
    error: req.query.error || null,
    redirect: req.query.redirect || '/dashboard',
  });
});

router.get('/register', optionalAuth, (req, res) => {
  if (req.user) return res.redirect('/dashboard');
  res.render('auth/register', { title: 'Register - API Dashboard', user: null });
});

// ─── Protected routes ─────────────────────────────────────────────────────
router.get('/dashboard', requireAuth, (req, res) => {
  res.render('dashboard', { title: 'Dashboard - API Dashboard', user: req.user });
});

router.get('/weather', requireAuth, (req, res) => {
  res.render('weather', {
    title: 'Weather - API Dashboard',
    user: req.user,
    defaultCity: req.user?.preferences?.defaultCity || 'London',
  });
});

router.get('/news', requireAuth, (req, res) => {
  res.render('news', {
    title: 'News - API Dashboard',
    user: req.user,
    defaultCountry: req.user?.preferences?.newsCountry || 'us',
  });
});

router.get('/currency', requireAuth, (req, res) => {
  res.render('currency', {
    title: 'Currency - API Dashboard',
    user: req.user,
    defaultCurrency: req.user?.preferences?.defaultCurrency || 'USD',
  });
});

router.get('/admin', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).render('error', {
      title: 'Access Denied',
      statusCode: 403,
      message: 'Admin access required.',
      user: req.user,
    });
  }
  res.render('admin', { title: 'Admin Panel - API Dashboard', user: req.user });
});

router.get('/profile', requireAuth, (req, res) => {
  res.render('profile', { title: 'Profile - API Dashboard', user: req.user });
});

module.exports = router;
