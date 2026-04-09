/**
 * Framework Routes
 */

import express from 'express';
import {
  startFramework,
  importToolResults,
  buildGraph,
  fetchGraph,
  fetchPaths,
  fetchFrameworkSummary
} from '../controllers/frameworkController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { upload, multerErrorHandler } from '../middlewares/uploadMiddleware.js';
import { validateScanUpload } from '../middlewares/validationMiddleware.js';

const router = express.Router();

/**
 * POST /framework/start
 * Start multi-tool framework assessment.
 */
router.post(
  '/start',
  authMiddleware,
  upload.single('targetFile'),
  multerErrorHandler,
  validateScanUpload,
  startFramework
);

/**
 * POST /framework/:scanId/import/:tool
 * Import tool output file (.txt/.json exported as text).
 */
router.post(
  '/:scanId/import/:tool',
  authMiddleware,
  upload.single('outputFile'),
  multerErrorHandler,
  importToolResults
);

/**
 * POST /framework/:scanId/graph/build
 */
router.post('/:scanId/graph/build', authMiddleware, buildGraph);

/**
 * GET /framework/:scanId/graph
 */
router.get('/:scanId/graph', authMiddleware, fetchGraph);

/**
 * GET /framework/:scanId/paths
 */
router.get('/:scanId/paths', authMiddleware, fetchPaths);

/**
 * GET /framework/:scanId/summary
 */
router.get('/:scanId/summary', authMiddleware, fetchFrameworkSummary);

export default router;
