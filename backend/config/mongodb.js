const dns = require("dns");
const mongoose = require("mongoose");

// Workaround for Windows/VPN quirk where Node's c-ares DNS falls back to 127.0.0.1
// and causes "querySrv ECONNREFUSED" on mongodb+srv:// Atlas URIs
function ensureWorkingDnsForSrv() {
  try {
    const servers = dns.getServers();
    if (servers.length === 0 || (servers.length === 1 && servers[0] === "127.0.0.1")) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
      console.log("[MongoDB] Detected local DNS fallback (127.0.0.1); using 8.8.8.8 / 1.1.1.1 for SRV lookup");
    }
  } catch (_err) {
    // Ignore if environment disallows overriding DNS servers
  }
}

// Connect the Express backend to MongoDB Atlas using Mongoose
async function connectMongoDB() {
  // Support both MONGODB_URI (preferred) and legacy MONGO_URI env var names
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!mongoUri || mongoUri.includes("YOUR_MONGODB_CONNECTION_STRING") || mongoUri.includes("<actual_password>")) {
    console.warn(
      "[MongoDB] MONGODB_URI is not configured yet. Please update backend/.env with your Atlas URI."
    );
    return false;
  }

  ensureWorkingDnsForSrv();

  try {
    await mongoose.connect(mongoUri, {
      dbName: "smart_employee_db",
      serverSelectionTimeoutMS: 10000
    });
    console.log(
      `[MongoDB] Connected successfully to database: ${mongoose.connection.name}`
    );
    return true;
  } catch (error) {
    console.error("[MongoDB] Connection failed:", error.message);
    if (error.message && error.message.includes("tlsv1 alert internal error")) {
      console.error(
        "[MongoDB] Tip: SSL alert 80 usually means your current IP address is NOT whitelisted in MongoDB Atlas Network Access (or the cluster is paused)."
      );
    }
    return false;
  }
}

module.exports = connectMongoDB;
