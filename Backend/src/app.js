/**
 * Main Express Application
 * Attack Path Discovery and Severity Assessment Framework
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initializeDatabase } from './config/database.js';
import logger from './config/logger.js';
import { globalErrorHandler } from './utils/errorHandler.js';

// Routes
import authRoutes from './routes/authRoutes.js';
import scanRoutes from './routes/scanRoutes.js';
import vulnerabilityRoutes from './routes/vulnerabilityRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import frameworkRoutes from './routes/frameworkRoutes.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = join(__dirname, '../../Frontend');
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Create Express app
const app = express();

// ============================================
// MIDDLEWARE SETUP
// ============================================

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Serve frontend from the same origin/port as the API
app.use(express.static(FRONTEND_DIR));

const defaultAllowedOrigins = [
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:5502',
  'http://127.0.0.1:5502',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://172.19.229.71:80',
  'http://172.19.229.71'
];

const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
  : defaultAllowedOrigins;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }

    if (NODE_ENV !== 'production') {
      return callback(null, true);
    }

    return callback(null, allowedOrigins.includes(origin));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));


// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(`${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// ============================================
// API ROUTES
// ============================================

// Health check routes
app.use('/health', healthRoutes);

// Authentication routes
app.use('/auth', authRoutes);

// Scan routes
app.use('/scan', scanRoutes);

// Vulnerability routes
app.use('/bug', vulnerabilityRoutes);

// Framework routes
app.use('/framework', frameworkRoutes);

// ============================================
// ROOT ENDPOINT
// ============================================

app.get('/', (req, res) => {
  res.sendFile(join(FRONTEND_DIR, 'index.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(join(FRONTEND_DIR, 'register.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(join(FRONTEND_DIR, 'dashboard.html'));
});

app.get('/scan-new', (req, res) => {
  res.sendFile(join(FRONTEND_DIR, 'scan-new.html'));
});

app.get('/scan-history', (req, res) => {
  res.sendFile(join(FRONTEND_DIR, 'scan-history.html'));
});

app.get('/scan-details', (req, res) => {
  res.sendFile(join(FRONTEND_DIR, 'scan-details.html'));
});

app.get('/bugs', (req, res) => {
  res.sendFile(join(FRONTEND_DIR, 'bugs.html'));
});

app.get('/profile', (req, res) => {
  res.sendFile(join(FRONTEND_DIR, 'profile.html'));
});

app.get('/api', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Attack Path Discovery and Severity Assessment Framework API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/auth',
      scan: '/scan',
      vulnerabilities: '/bug',
      framework: '/framework'
    },
    documentation: 'See README.md for API documentation'
  });
});

// ============================================
// 404 HANDLER
// ============================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 404,
      message: 'Endpoint not found',
      path: req.path,
      method: req.method
    }
  });
});

// ============================================
// GLOBAL ERROR HANDLER
// ============================================

app.use(globalErrorHandler);

// ============================================
// SERVER STARTUP
// ============================================

async function startServer() {
  try {
    // Initialize database
    logger.info('Initializing database...');
    await initializeDatabase();
    logger.info('✓ Database initialized successfully');

    // Start server
    app.listen(PORT, () => {
      logger.info(`
╔════════════════════════════════════════════════════════════════╗
║     Attack Path Discovery & Severity Assessment Framework      ║
║                   🚀 Server Started 🚀                         ║
╚════════════════════════════════════════════════════════════════╝

  Environment:  ${NODE_ENV}
  Port:         ${PORT}
  URL:          http://localhost:${PORT}
  
  Health Check: http://localhost:${PORT}/health
  API Docs:     http://localhost:${PORT}/

Ready to accept connections...
      `);
    });
  } catch (error) {
    logger.error('✗ Failed to start server:', error.message);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully...');
  process.exit(0);
});

// Start the server
startServer();

export default app;
