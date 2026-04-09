/**
 * Error Handler Utilities
 */

import logger from '../config/logger.js';

/**
 * Custom API Error
 */
export class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Handle async errors (wrapper for controllers)
 * @param {Function} fn - Async function to wrap
 * @returns {Function} - Wrapped function
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Centralized error response
 * @param {Object} res - Express response object
 * @param {number} statusCode - HTTP status code
 * @param {string} message - Error message
 * @param {*} details - Additional error details
 */
export function sendError(res, statusCode, message, details = null) {
  logger.error(`[${statusCode}] ${message}${details ? ': ' + JSON.stringify(details) : ''}`);

  res.status(statusCode).json({
    success: false,
    error: {
      code: statusCode,
      message,
      ...(details && { details }),
      timestamp: new Date().toISOString()
    }
  });
}

/**
 * Global error handling middleware
 * @param {Error} err - Error object
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function globalErrorHandler(err, req, res, next) {
  logger.error('Global error handler:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  if (err instanceof ApiError) {
    return sendError(res, err.statusCode, err.message, err.details);
  }

  if (err.name === 'ValidationError') {
    return sendError(res, 400, 'Validation error', err.message);
  }

  if (err.name === 'JsonWebTokenError') {
    return sendError(res, 401, 'Invalid token', err.message);
  }

  if (err.name === 'TokenExpiredError') {
    return sendError(res, 401, 'Token expired');
  }

  // Default error
  sendError(
    res,
    err.statusCode || 500,
    err.message || 'Internal server error',
    process.env.NODE_ENV === 'development' ? err.stack : null
  );
}

export default {
  ApiError,
  asyncHandler,
  sendError,
  globalErrorHandler
};
