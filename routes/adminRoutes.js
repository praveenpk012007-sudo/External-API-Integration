const express = require('express');
const router = express.Router();
const { getUsers, getLogs, getAnalytics, updateUser, clearLogs } = require('../controllers/adminController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { adminLimiter } = require('../middleware/rateLimiter');

router.use(requireAuth, requireAdmin, adminLimiter);

router.get('/users', getUsers);
router.patch('/users/:id', updateUser);
router.get('/logs', getLogs);
router.delete('/logs/clear', clearLogs);
router.get('/analytics', getAnalytics);

module.exports = router;
