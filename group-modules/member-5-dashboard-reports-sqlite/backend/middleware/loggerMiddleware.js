const { logInfo } = require("../utils/fileLogger");

// Custom middleware that logs every incoming HTTP request to console and app.log
function requestLogger(req, res, next) {
  const startTime = Date.now();

  res.on("finish", function () {
    const durationMs = Date.now() - startTime;
    const message = `${req.method} ${req.originalUrl} - Status ${res.statusCode} (${durationMs}ms)`;
    console.log(`[HTTP] ${message}`);
    logInfo(message);
  });

  next();
}

module.exports = requestLogger;
