/**
 * Health Check Routes
 */

import express from 'express';

const router = express.Router();

/**
 * GET /health
 * Health check endpoint
 */
router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /ready
 * Readiness check (database connectivity)
 */
router.get('/ready', (req, res) => {
  try {
    // Check if database is accessible
    const db = require('../config/database.js').default;
    if (db && db.data) {
      res.status(200).json({
        success: true,
        message: 'Server is ready',
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(503).json({
        success: false,
        message: 'Server not ready - database not initialized',
        timestamp: new Date().toISOString()
      });
    }
  } catch (error) {
    res.status(503).json({
      success: false,
      message: 'Server not ready',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
