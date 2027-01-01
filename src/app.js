const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const config = require('./config/env');
const { ensureCsrfCookie, verifyCsrf } = require('./middleware/csrf');
const { apiLimiter } = require('./middleware/rateLimiter');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const apiRoutes = require('./routes');

const app = express();

app.set('trust proxy', 1);

// Security headers with CSP allowing local assets and Chart.js canvas
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const allowed = config.corsOrigin.split(',').map((s) => s.trim());
      if (allowed.includes(origin) || (!config.isProd && origin.startsWith('http://localhost:'))) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  })
);

if (!config.isProd) {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(ensureCsrfCookie);

// Serve local Chart.js UMD bundle so charts work 100% offline with strict CSP
app.get('/vendor/chart.umd.min.js', (_req, res) => {
  res.sendFile(path.resolve(process.cwd(), 'node_modules/chart.js/dist/chart.umd.js'));
});

// Static frontend assets
app.use(express.static(path.resolve(process.cwd(), 'public')));

// API rate limiting & CSRF verification on state-changing API requests
app.use('/api', apiLimiter, verifyCsrf, apiRoutes);

// Default root redirects to login page
app.get('/', (_req, res) => {
  res.sendFile(path.resolve(process.cwd(), 'public/pages/login.html'));
});

// Error & 404 handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
