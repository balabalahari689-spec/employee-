const mongoose = require("mongoose");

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
