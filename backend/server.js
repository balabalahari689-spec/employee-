const path = require("path");
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

// Load environment variables from backend/.env
dotenv.config({ path: path.join(__dirname, ".env") });

const connectMongoDB = require("./config/mongodb");
const { connectSQLite } = require("./config/sqlite");
const requestLogger = require("./middleware/loggerMiddleware");
const { sanitizeRequest } = require("./middleware/validationMiddleware");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const performanceRoutes = require("./routes/performanceRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const reportRoutes = require("./routes/reportRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// Trust reverse proxy headers (Render / Railway HTTPS load balancers)
app.set("trust proxy", 1);

// Allowed browser origins for CORS with credentials (HttpOnly cookies)
const allowedOrigins = [
  "http://localhost:5000",
  "http://127.0.0.1:5000",
  "http://localhost:5500",
  "http://127.0.0.1:5500"
];

if (process.env.CLIENT_URL) {
  allowedOrigins.push(process.env.CLIENT_URL.replace(/\/$/, ""));
}

app.use(
  cors(function (req, callback) {
    const origin = req.header("Origin");
    const host = req.header("Host");
    const isSameOrigin =
      origin &&
      host &&
      (origin === `https://${host}` || origin === `http://${host}`);

    // Allow non-browser tools, configured origins, and same-origin deployed domains
    if (!origin || allowedOrigins.includes(origin) || isSameOrigin) {
      callback(null, { origin: true, credentials: true });
    } else {
      callback(new Error("Origin not allowed by CORS"));
    }
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeRequest);

// Custom request logging middleware (writes to console and backend/logs/app.log)
app.use(requestLogger);

// Simple health-check endpoint to verify server and database status
app.get("/api/health", function (req, res) {
  const mongoStates = ["disconnected", "connected", "connecting", "disconnecting"];
  const mongoStatus = mongoStates[mongoose.connection.readyState] || "unknown";

  res.status(200).json({
    success: true,
    message: "Smart Employee Management API is running",
    databases: {
      mongodb: mongoStatus,
      sqlite: "connected"
    },
    timestamp: new Date().toISOString()
  });
});

// Guard MongoDB-backed API routes so they fail fast instead of hanging 10s
function requireMongoConnection(req, res, next) {
  // Allow public logout endpoint even if MongoDB is disconnected
  if (req.originalUrl === "/api/auth/logout") {
    return next();
  }

  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message:
        "MongoDB Atlas is not connected. Please whitelist your current IP address in Atlas Network Access (Security -> Network Access) and restart the server."
    });
  }

  next();
}

// Register REST API route modules
app.use("/api/auth", requireMongoConnection, authRoutes);
app.use("/api/users", requireMongoConnection, userRoutes);
app.use("/api/employees", requireMongoConnection, employeeRoutes);
app.use("/api/attendance", requireMongoConnection, attendanceRoutes);
app.use("/api/performance", requireMongoConnection, performanceRoutes);
app.use("/api", departmentRoutes);
app.use("/api/reports", requireMongoConnection, reportRoutes);

// Serve the static frontend pages from ../frontend
const frontendPath = path.join(__dirname, "..", "frontend");
app.use(express.static(frontendPath));

// Redirect root URL to the frontend landing page
app.get("/", function (req, res) {
  res.sendFile(path.join(frontendPath, "index.html"));
});

// Handle unknown routes and centralized errors
app.use(notFoundHandler);
app.use(errorHandler);

// Connect databases first, then start listening for HTTP requests
async function startServer() {
  try {
    await connectSQLite();
    await connectMongoDB();

    app.listen(PORT, "0.0.0.0", function () {
      console.log(`Server running on port ${PORT} (http://localhost:${PORT})`);
      console.log(`Open the web app at http://localhost:${PORT}/login.html`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
