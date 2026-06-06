const mongoose = require('mongoose');

const apiLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    endpoint: {
      type: String,
      required: true,
      trim: true,
    },
    method: {
      type: String,
      required: true,
      uppercase: true,
      enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    },
    statusCode: {
      type: Number,
      required: true,
    },
    responseTime: {
      type: Number, // ms
      default: 0,
    },
    ipAddress: {
      type: String,
      default: '',
    },
    userAgent: {
      type: String,
      default: '',
    },
    cacheHit: {
      type: Boolean,
      default: false,
    },
    externalApi: {
      type: String, // 'weather', 'news', 'currency', 'none'
      default: 'none',
    },
    errorMessage: {
      type: String,
      default: '',
    },
    queryParams: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    // Auto-expire logs after 90 days
    expireAfterSeconds: 7776000,
  }
);

// Compound indexes for analytics queries
apiLogSchema.index({ timestamp: -1 });
apiLogSchema.index({ userId: 1, createdAt: -1 });
apiLogSchema.index({ endpoint: 1, createdAt: -1 });
apiLogSchema.index({ statusCode: 1 });
apiLogSchema.index({ externalApi: 1 });
apiLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

// Static: get analytics summary
apiLogSchema.statics.getAnalytics = async function (days = 7) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const [dailyStats, statusBreakdown, topEndpoints, totalStats] = await Promise.all([
    // Daily request counts
    this.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          success: { $sum: { $cond: [{ $lt: ['$statusCode', 400] }, 1, 0] } },
          errors: { $sum: { $cond: [{ $gte: ['$statusCode', 400] }, 1, 0] } },
          avgResponseTime: { $avg: '$responseTime' },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // Status code breakdown
    this.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $cond: [{ $lt: ['$statusCode', 400] }, 'success', 'error'] },
          count: { $sum: 1 },
        },
      },
    ]),

    // Top endpoints
    this.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      { $group: { _id: '$endpoint', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),

    // Totals
    this.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          success: { $sum: { $cond: [{ $lt: ['$statusCode', 400] }, 1, 0] } },
          errors: { $sum: { $cond: [{ $gte: ['$statusCode', 400] }, 1, 0] } },
          cacheHits: { $sum: { $cond: ['$cacheHit', 1, 0] } },
          avgResponseTime: { $avg: '$responseTime' },
        },
      },
    ]),
  ]);

  return {
    dailyStats,
    statusBreakdown,
    topEndpoints,
    totals: totalStats[0] || { total: 0, success: 0, errors: 0, cacheHits: 0, avgResponseTime: 0 },
  };
};

module.exports = mongoose.model('ApiLog', apiLogSchema);
