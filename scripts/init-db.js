const { initSqlite, closeSqlite } = require('../src/config/sqlite');
const config = require('../src/config/env');

initSqlite(config.sqliteDbPath);
console.log(`[INIT] SQLite schema initialized at: ${config.sqliteDbPath}`);
closeSqlite();
