/**
 * Authentication Middleware
 * Protects routes that require authentication
 */

import { verifyToken } from '../services/authService.js';
import { sendError } from '../utils/errorHandler.js';
import logger from '../config/logger.js';
import { getUserById } from '../services/authService.js';

/**
 * Verify JWT and attach user to request
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 401, 'Missing or invalid authorization header');
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const decoded = verifyToken(token);

    if (!decoded) {
      return sendError(res, 401, 'Invalid or expired token');
    }

    // Attach user info to request
    const user = getUserById(decoded.id);
    if (!user) {
      return sendError(res, 401, 'User not found');
    }

    req.user = decoded;
    req.userInfo = user;

    logger.debug(`Authenticated user: ${decoded.email}`);
    next();
  } catch (error) {
    logger.error(`Auth middleware error: ${error.message}`);
    sendError(res, 500, 'Authentication error');
  }
}

/**
 * Optional authentication middleware
 * Tries to authenticate but doesn't fail if token is missing
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function optionalAuthMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = verifyToken(token);

      if (decoded) {
        const user = getUserById(decoded.id);
        if (user) {
          req.user = decoded;
          req.userInfo = user;
        }
      }
    }

    next();
  } catch (error) {
    logger.debug(`Optional auth error (non-fatal): ${error.message}`);
    next(); // Continue even if auth fails
  }
}

/**
 * Admin-only middleware
 * Requires admin role
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function adminMiddleware(req, res, next) {
  try {
    if (!req.user) {
      return sendError(res, 401, 'Authentication required');
    }

    if (req.userInfo?.role !== 'admin') {
      return sendError(res, 403, 'Admin access required');
    }

    next();
  } catch (error) {
    logger.error(`Admin middleware error: ${error.message}`);
    sendError(res, 500, 'Authorization error');
  }
}

export default {
  authMiddleware,
  optionalAuthMiddleware,
  adminMiddleware
};
