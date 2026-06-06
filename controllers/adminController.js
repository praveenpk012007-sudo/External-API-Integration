const User = require('../models/User');
const ApiLog = require('../models/ApiLog');
const { getCacheStats, setCache, deleteCache } = require('../config/redis');

// ─── GET /api/admin/users ─────────────────────────────────────────────────
const getUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    const query = {};
    if (role) query.role = role;
    if (search) query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      User.find(query).select('-passwordHash -apiKey').sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      User.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        users,
        pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/admin/logs ──────────────────────────────────────────────────
const getLogs = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, endpoint, statusCode, userId } = req.query;
    const query = {};
    if (endpoint) query.endpoint = { $regex: endpoint, $options: 'i' };
    if (statusCode) query.statusCode = parseInt(statusCode);
    if (userId) query.userId = userId;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [logs, total] = await Promise.all([
      ApiLog.find(query)
        .populate('userId', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      ApiLog.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        logs,
        pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/admin/analytics ─────────────────────────────────────────────
const getAnalytics = async (req, res, next) => {
  try {
    const { days = 7 } = req.query;
    const safeDays = Math.min(parseInt(days) || 7, 90);

    const [analytics, userStats, cacheStats] = await Promise.all([
      ApiLog.getAnalytics(safeDays),
      User.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: safeDays },
      ]),
      getCacheStats(),
    ]);

    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const adminCount = await User.countDocuments({ role: 'admin' });

    res.json({
      success: true,
      data: {
        ...analytics,
        userStats: {
          total: totalUsers,
          active: activeUsers,
          admins: adminCount,
          growth: userStats,
        },
        cache: cacheStats,
        period: safeDays,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/admin/users/:id ───────────────────────────────────────────
const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, isActive } = req.body;

    // Prevent self-demotion
    if (id === req.user._id.toString() && role === 'user') {
      return res.status(400).json({ success: false, message: 'Cannot remove your own admin privileges.' });
    }

    const updates = {};
    if (role) updates.role = role;
    if (isActive !== undefined) updates.isActive = isActive;

    const user = await User.findByIdAndUpdate(id, updates, { new: true }).select('-passwordHash');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    res.json({ success: true, message: 'User updated.', data: { user } });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/admin/logs/clear ────────────────────────────────────────
const clearLogs = async (req, res, next) => {
  try {
    const { before } = req.query; // Optional: clear logs before this date
    const query = before ? { createdAt: { $lt: new Date(before) } } : {};
    const result = await ApiLog.deleteMany(query);
    res.json({ success: true, message: `Cleared ${result.deletedCount} log entries.` });
  } catch (err) {
    next(err);
  }
};

module.exports = { getUsers, getLogs, getAnalytics, updateUser, clearLogs };
