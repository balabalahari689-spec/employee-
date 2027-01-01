const mongoose = require('mongoose');
const config = require('./env');
const { ServiceUnavailableError } = require('../utils/errors');

let lastError = null;
let isPlaceholderUri = false;

function isConfiguredMongoUri(uri) {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (!trimmed) return false;
  if (trimmed === 'your_mongodb_atlas_connection_string') return false;
  return trimmed.startsWith('mongodb://') || trimmed.startsWith('mongodb+srv://');
}

async function connectMongoDB() {
  if (!isConfiguredMongoUri(config.mongodbUri)) {
    isPlaceholderUri = true;
    lastError = 'MONGODB_URI is not configured in .env';
    console.warn('[MongoDB] MONGODB_URI is not set or is still a placeholder. Performance & activity-log features will return 503 until configured.');
    return false;
  }

  isPlaceholderUri = false;
  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    lastError = null;
    console.log(`[MongoDB] Connected to database "${config.mongodbDbName}"`);
  });

  mongoose.connection.on('error', (err) => {
    lastError = err.message;
    console.error('[MongoDB] Connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Disconnected');
  });

  try {
    await mongoose.connect(config.mongodbUri, {
      dbName: config.mongodbDbName,
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    lastError = null;
    return true;
  } catch (err) {
    lastError = err.message;
    console.error('[MongoDB] Initial connection failed:', err.message);
    return false;
  }
}

function isMongoReady() {
  return mongoose.connection.readyState === 1;
}

function getMongoStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    state: states[mongoose.connection.readyState] || 'disconnected',
    connected: isMongoReady(),
    configured: !isPlaceholderUri && isConfiguredMongoUri(config.mongodbUri),
    database: config.mongodbDbName,
    lastError,
  };
}

function ensureMongoConnected() {
  if (!isMongoReady()) {
    const msg = isPlaceholderUri
      ? 'MongoDB Atlas is not configured yet. Please set a valid MONGODB_URI in your .env file to use performance tracking features.'
      : 'MongoDB Atlas is currently unavailable. Please verify your MONGODB_URI and network access.';
    throw new ServiceUnavailableError(msg, 'MONGODB_UNAVAILABLE');
  }
}

async function disconnectMongoDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectMongoDB,
  isMongoReady,
  getMongoStatus,
  ensureMongoConnected,
  disconnectMongoDB,
};
