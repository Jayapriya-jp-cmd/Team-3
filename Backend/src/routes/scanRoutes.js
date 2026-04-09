/**
 * Scan Routes
 */

import express from 'express';
import { startScan, getScanStatus, getScanInfo, getScanHistory, deleteScanEndpoint } from '../controllers/scanController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { upload, multerErrorHandler } from '../middlewares/uploadMiddleware.js';
import { validateScanUpload } from '../middlewares/validationMiddleware.js';

const router = express.Router();

/**
 * POST /scan
 * Upload targets and start scan
 * Requires authentication and file upload
 */
router.post(
  '/',
  authMiddleware,
  upload.single('targetFile'),
  multerErrorHandler,
  validateScanUpload,
  startScan
);

/**
 * GET /status/{scanId}
 * Get scan status
 */
router.get('/status/:scanId', authMiddleware, getScanStatus);

/**
 * GET /scaninfo/{scanId}
 * Get complete scan information with vulnerabilities
 */
router.get('/info/:scanId', authMiddleware, getScanInfo);

/**
 * GET /history
 * Get user's scan history
 */
router.get('/history', authMiddleware, getScanHistory);

/**
 * DELETE /scan/{scanId}
 * Delete a scan
 */
router.delete('/:scanId', authMiddleware, deleteScanEndpoint);

export default router;
