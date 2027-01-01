const fs = require("fs");
const path = require("path");

// Store log files inside backend/logs/
const logsFolderPath = path.join(__dirname, "..", "logs");
const appLogFile = path.join(logsFolderPath, "app.log");
const errorLogFile = path.join(logsFolderPath, "error.log");

// Ensure the logs directory exists on startup
function ensureLogsFolder() {
  if (!fs.existsSync(logsFolderPath)) {
    fs.mkdirSync(logsFolderPath, { recursive: true });
  }
}

ensureLogsFolder();

// Format a readable timestamped log line
function formatLogLine(level, message) {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [${level}] ${message}\n`;
}

// Asynchronous callback-based helper to append a message to a log file
function appendLogWithCallback(filePath, logLine) {
  fs.appendFile(filePath, logLine, "utf8", function (error) {
    if (error) {
      console.error("[Logger] Failed to write log file:", error.message);
    }
  });
}

// Write a general application log entry
function logInfo(message) {
  const line = formatLogLine("INFO", message);
  appendLogWithCallback(appLogFile, line);
}

// Promise-based / async-await helper to append an error log entry
async function logError(message) {
  try {
    ensureLogsFolder();
    const line = formatLogLine("ERROR", message);
    await fs.promises.appendFile(errorLogFile, line, "utf8");
  } catch (error) {
    console.error("[Logger] Failed to append error log:", error.message);
  }
}

// Asynchronously read the contents of a log file using fs.promises
async function readLogFile(logType) {
  ensureLogsFolder();
  const targetFile = logType === "error" ? errorLogFile : appLogFile;

  try {
    const content = await fs.promises.readFile(targetFile, "utf8");
    return content;
  } catch (error) {
    // If the file has not been created yet, return an empty string
    if (error.code === "ENOENT") {
      return "";
    }
    throw error;
  }
}

module.exports = {
  logInfo: logInfo,
  logError: logError,
  readLogFile: readLogFile,
  appLogFile: appLogFile,
  errorLogFile: errorLogFile
};
