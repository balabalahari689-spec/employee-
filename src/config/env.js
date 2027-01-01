const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const isProd = process.env.NODE_ENV === 'production';
let jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret || jwtSecret === 'your_secret_key') {
  if (isProd) {
    throw new Error('JWT_SECRET must be set to a strong secret in production.');
  }
  jwtSecret = crypto.createHash('sha256').update(`dev-ephemeral-${process.cwd()}`).digest('hex');
  console.warn('[CONFIG] Warning: JWT_SECRET not set in .env; using a local development secret.');
}

const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  mongodbUri: process.env.MONGODB_URI || '',
  mongodbDbName: process.env.MONGODB_DB_NAME || 'employee_performance_db',
  sqliteDbPath: path.resolve(process.cwd(), process.env.SQLITE_DB_PATH || './database/employee_management.db'),
  corsOrigin: process.env.CORS_ORIGIN || `http://localhost:${Number(process.env.PORT) || 5000}`,
  cookieSecure: process.env.COOKIE_SECURE === 'true' || isProd,
};

module.exports = config;
