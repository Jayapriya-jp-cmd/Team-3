/**
 * Request Validation Middleware
 * Validates request data before controllers
 */

import { sendError } from '../utils/errorHandler.js';
import { validateEmail, validatePassword, validateTargetsFile, validateTarget } from '../utils/validators.js';
import { readFileSync } from 'fs';
import logger from '../config/logger.js';

/**
 * Validate login request
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function validateLoginRequest(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return sendError(res, 400, 'Email and password are required');
    }

    if (!validateEmail(email)) {
      return sendError(res, 400, 'Invalid email format');
    }

    if (typeof password !== 'string' || password.length === 0) {
      return sendError(res, 400, 'Invalid password');
    }

    next();
  } catch (error) {
    logger.error(`Login validation error: ${error.message}`);
    sendError(res, 500, 'Validation error');
  }
}

/**
 * Validate registration request
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function validateRegisterRequest(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return sendError(res, 400, 'Email and password are required');
    }

    if (!validateEmail(email)) {
      return sendError(res, 400, 'Invalid email format');
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      return sendError(res, 400, passwordValidation.message);
    }

    next();
  } catch (error) {
    logger.error(`Registration validation error: ${error.message}`);
    sendError(res, 500, 'Validation error');
  }
}

/**
 * Validate scan upload request
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function validateScanUpload(req, res, next) {
  try {
    const { targetName } = req.body;

    if (!req.file) {
      return sendError(res, 400, 'No file uploaded');
    }

    if (!targetName || targetName.trim() === '') {
      return sendError(res, 400, 'Target name is required');
    }

    if (targetName.length > 100) {
      return sendError(res, 400, 'Target name exceeds 100 characters');
    }

    // Validate file content
    try {
      const fileContent = readFileSync(req.file.path, 'utf-8');
      const validation = validateTargetsFile(fileContent);

      if (validation.validTargets.length === 0) {
        return sendError(res, 400, 'No valid targets found in file', {
          invalidTargets: validation.invalidTargets
        });
      }


      // Attach validation result to request
      req.targetValidation = validation;
    } catch (readError) {
      logger.error(`Error reading upload file: ${readError.message}`);
      return sendError(res, 400, 'Error reading file');
    }

    next();
  } catch (error) {
    logger.error(`Scan upload validation error: ${error.message}`);
    sendError(res, 500, 'Validation error');
  }
}

export default {
  validateLoginRequest,
  validateRegisterRequest,
  validateScanUpload
};
