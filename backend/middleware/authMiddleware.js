const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Simple helper to parse the HTTP Cookie header into key-value pairs
function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) {
    return cookies;
  }

  const parts = cookieHeader.split(";");
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    const eqIndex = part.indexOf("=");
    if (eqIndex > 0) {
      const name = part.slice(0, eqIndex).trim();
      const value = part.slice(eqIndex + 1).trim();
      cookies[name] = decodeURIComponent(value);
    }
  }
  return cookies;
}

// Verify the JWT token from Authorization Bearer header OR HttpOnly cookie
async function authenticateUser(req, res, next) {
  try {
    let token = null;

    // 1. Check Authorization: Bearer <token> header (used by Postman / API clients)
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
    }

    // 2. Fall back to HttpOnly cookie (used by browser sessions)
    if (!token && req.headers.cookie) {
      const cookies = parseCookies(req.headers.cookie);
      if (cookies.sem_token) {
        token = cookies.sem_token;
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access denied. Please log in to continue."
      });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret || jwtSecret === "YOUR_SECRET_KEY") {
      return res.status(500).json({
        success: false,
        message: "Server JWT_SECRET is not configured in backend/.env"
      });
    }

    // Verify token signature and expiry
    const decoded = jwt.verify(token, jwtSecret);

    // Fetch fresh user info (excluding password) from MongoDB
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid token. User account not found."
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated. Please contact the admin."
      });
    }

    // Attach the authenticated user to the request object for controllers
    req.user = user;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please log in again."
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid authentication token."
    });
  }
}

module.exports = authenticateUser;
