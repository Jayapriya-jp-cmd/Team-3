/**
 * File Upload Middleware
 * Handles file upload validation and storage
 */

import multer from 'multer';
import path from 'path';
import { existsSync, mkdirSync } from 'fs';
import { sendError } from '../utils/errorHandler.js';
import logger from '../config/logger.js';

const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE) || 10485760; // 10MB default
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

// Ensure upload directory exists
if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    // Use scan ID if available, otherwise generate timestamp-based name
    const scanId = req.body.scanId || `upload-${Date.now()}`;
    cb(null, `${scanId}.txt`);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  // Allow common scanner export file formats.
  const allowedExtensions = ['.txt', '.json', '.log', '.xml', '.csv'];
  const extension = path.extname(file.originalname || '').toLowerCase();

  if (!allowedExtensions.includes(extension)) {
    return cb(
      new Error('Only .txt, .json, .log, .xml, and .csv files are allowed'),
      false
    );
  }

  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return cb(
      new Error(`File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`),
      false
    );
  }

  cb(null, true);
};

// Create multer instance
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE
  }
});

/**
 * Middleware to rename uploaded file with custom scan ID
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function renameUploadedFile(req, res, next) {
  try {
    if (!req.file) {
      return next();
    }

    // If scanId is provided, rename the file
    if (req.body.scanId) {
      const oldPath = path.join(UPLOAD_DIR, req.file.filename);
      const newPath = path.join(UPLOAD_DIR, `${req.body.scanId}.txt`);

      // Update req.file.path to new path
      req.file.path = newPath;
      req.file.filename = `${req.body.scanId}.txt`;
    }

    next();
  } catch (error) {
    logger.error(`Error renaming uploaded file: ${error.message}`);
    sendError(res, 500, 'File processing error');
  }
}

/**
 * Custom error handler for multer errors
 * @param {Error} error - Multer error
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next
 */
export function multerErrorHandler(error, req, res, next) {
  if (error instanceof multer.MulterError) {
    if (error.code === 'FILE_TOO_LARGE') {
      return sendError(
        res,
        413,
        'File too large',
        { maxSize: `${MAX_FILE_SIZE / 1024 / 1024}MB` }
      );
    }

    if (error.code === 'LIMIT_FILE_COUNT') {
      return sendError(res, 413, 'Too many files');
    }

    return sendError(res, 400, error.message);
  }

  if (error) {
    return sendError(res, 400, error.message);
  }

  next();
}

export default {
  upload,
  renameUploadedFile,
  multerErrorHandler
};
