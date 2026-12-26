const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');

let memoryServer = null;

function resolveEmbeddedDbPath() {
  if (process.env.EMBEDDED_MONGO_DATA_DIR) {
    return path.resolve(process.env.EMBEDDED_MONGO_DATA_DIR);
  }
  // Store outside OneDrive-synced folders so OneDrive file locks never trigger DBPathInUse
  return path.join(os.homedir(), '.campuscare-mongodb-data');
}

async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campuscare';

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
    return mongoose.connection;
  } catch (err) {
    if (process.env.USE_EMBEDDED_MONGO_FALLBACK !== 'true') {
      console.error('MongoDB connection failed:', err.message);
      throw err;
    }

    console.warn(
      'External MongoDB not reachable. Starting persistent embedded MongoDB instance...'
    );
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const dbPath = resolveEmbeddedDbPath();
    if (!fs.existsSync(dbPath)) {
      fs.mkdirSync(dbPath, { recursive: true });
    }

    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbPath,
        storageEngine: 'wiredTiger',
        args: ['--syncdelay', '1'],
      },
      dispose: {
        enabled: true,
        cleanup: { doCleanup: false, force: false },
      },
    });

    const embeddedUri = memoryServer.getUri('campuscare');
    await mongoose.connect(embeddedUri);
    console.log(`Persistent embedded MongoDB started (data stored in ${dbPath})`);
    return mongoose.connection;
  }
}

async function flushDB() {
  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    await mongoose.connection.db.admin().command({ fsync: 1 }).catch(() => {});
  }
}

async function disconnectDB() {
  try {
    await flushDB();
  } finally {
    await mongoose.disconnect();
    if (memoryServer) {
      await memoryServer.stop({ doCleanup: false });
      memoryServer = null;
    }
  }
}

module.exports = { connectDB, disconnectDB, flushDB };
