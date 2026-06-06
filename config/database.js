const mongoose = require('mongoose');

// Configure mongodb-memory-server to use MongoDB 6.0 (smaller binary ~200MB)
// and store binary in project folder (not OneDrive temp)
process.env.MONGOMS_VERSION = process.env.MONGOMS_VERSION || '6.0.12';
process.env.MONGOMS_DOWNLOAD_DIR = process.env.MONGOMS_DOWNLOAD_DIR || 
  require('path').join(__dirname, '..', 'mongodb-binaries');

let _mongod = null; // holds MongoMemoryServer instance if used


// ─── Connect to MongoDB ───────────────────────────────────────────────────
const connectDB = async () => {
  let uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/api_dashboard';

  // Try real MongoDB first; fall back to in-memory if ECONNREFUSED
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log(`✅ MongoDB Connected: ${mongoose.connection.host}`);
    await createAdminUser();
    return;
  } catch (err) {
    if (
      err.message.includes('ECONNREFUSED') ||
      err.message.includes('connect') ||
      process.env.USE_MEMORY_DB === 'true'
    ) {
      console.warn('⚠️  Real MongoDB unavailable — starting MongoMemoryServer...');
      await startMemoryServer();
    } else {
      console.error(`❌ MongoDB Connection Error: ${err.message}`);
      process.exit(1);
    }
  }
};

// ─── Start MongoMemoryServer as fallback ──────────────────────────────────
const startMemoryServer = async () => {
  try {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    _mongod = await MongoMemoryServer.create();
    const uri = _mongod.getUri();
    await mongoose.connect(uri);
    console.log(`✅ MongoMemoryServer started (in-process, data is NOT persisted across restarts)`);
    console.log(`   URI: ${uri}`);
    await createAdminUser();
  } catch (memErr) {
    console.error('❌ MongoMemoryServer failed:', memErr.message);
    console.error('Please install MongoDB locally or set MONGODB_URI to a MongoDB Atlas connection string.');
    process.exit(1);
  }
};

// ─── Create default admin user ────────────────────────────────────────────
const createAdminUser = async () => {
  try {
    const User = require('../models/User');
    const bcrypt = require('bcryptjs');
    const adminExists = await User.findOne({ role: 'admin' });
    if (!adminExists) {
      const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@123456', 12);
      await User.create({
        name: process.env.ADMIN_NAME || 'Administrator',
        email: process.env.ADMIN_EMAIL || 'admin@dashboard.com',
        passwordHash,
        role: 'admin',
      });
      console.log(`✅ Admin user created: ${process.env.ADMIN_EMAIL || 'admin@dashboard.com'}`);
      console.log(`   Password: ${process.env.ADMIN_PASSWORD || 'Admin@123456'}`);
    }
  } catch (error) {
    console.log('Admin creation skipped:', error.message);
  }
};

// ─── Graceful shutdown ────────────────────────────────────────────────────
const stopDB = async () => {
  await mongoose.disconnect();
  if (_mongod) await _mongod.stop();
};

mongoose.connection.on('disconnected', () => {
  if (!_mongod) console.warn('⚠️  MongoDB disconnected.');
});

process.on('SIGTERM', stopDB);
process.on('SIGINT', stopDB);

module.exports = connectDB;
