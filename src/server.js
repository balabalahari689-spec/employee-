const config = require('./config/env');
const { initSqlite, closeSqlite } = require('./config/sqlite');
const { connectMongoDB, disconnectMongoDB } = require('./config/mongo');
const app = require('./app');

async function startServer() {
  // 1. Initialize SQLite database & schema
  initSqlite();
  console.log(`[SQLite] Ready at "${config.sqliteDbPath}"`);

  // 2. Connect to MongoDB Atlas (non-fatal if MONGODB_URI isn't set yet so SQLite auth/HR stays available)
  await connectMongoDB();

  // 3. Start HTTP server
  const server = app.listen(config.port, () => {
    console.log(`\n=============================================================`);
    console.log(` Smart Employee Management & Performance Tracking System`);
    console.log(` Server running at: http://localhost:${config.port}`);
    console.log(` Environment:       ${config.nodeEnv}`);
    console.log(`=============================================================\n`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[SERVER] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      closeSqlite();
      await disconnectMongoDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[FATAL] Failed to start server:', err);
  process.exit(1);
});
