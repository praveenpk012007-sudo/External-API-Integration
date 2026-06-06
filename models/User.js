const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    passwordHash: {
      type: String,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    oauthProvider: {
      type: String,
      enum: ['local', 'google', 'github'],
      default: 'local',
    },
    oauthId: {
      type: String,
    },
    avatar: {
      type: String,
      default: '',
    },
    apiKey: {
      type: String,
      unique: true,
      sparse: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
    },
    preferences: {
      theme: { type: String, enum: ['light', 'dark'], default: 'dark' },
      defaultCity: { type: String, default: 'London' },
      defaultCurrency: { type: String, default: 'USD' },
      newsCountry: { type: String, default: 'us' },
    },
    apiStats: {
      totalRequests: { type: Number, default: 0 },
      successfulRequests: { type: Number, default: 0 },
      failedRequests: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: avatar URL fallback
userSchema.virtual('avatarUrl').get(function () {
  if (this.avatar) return this.avatar;
  const name = encodeURIComponent(this.name || 'User');
  return `https://ui-avatars.com/api/?name=${name}&background=6366f1&color=fff&size=128`;
});

// Pre-save: generate API key for new users
userSchema.pre('save', async function (next) {
  if (this.isNew && !this.apiKey) {
    this.apiKey = generateApiKey();
  }
  next();
});

function generateApiKey() {
  const crypto = require('crypto');
  return `ak_${crypto.randomBytes(24).toString('hex')}`;
}

// Instance method: check password
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Instance method: update last login
userSchema.methods.updateLastLogin = function () {
  this.lastLogin = new Date();
  return this.save({ validateBeforeSave: false });
};

// Static: find by API key
userSchema.statics.findByApiKey = function (apiKey) {
  return this.findOne({ apiKey, isActive: true });
};

// Index
userSchema.index({ oauthId: 1, oauthProvider: 1 });
userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });

module.exports = mongoose.model('User', userSchema);
