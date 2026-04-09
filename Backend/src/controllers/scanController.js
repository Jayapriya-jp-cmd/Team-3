/**
 * Scan Controller
 * Handles vulnerability scanning endpoints
 */

import { asyncHandler, sendError } from '../utils/errorHandler.js';
import { createScan, getScanById, getScansByUser, getVulnerabilitiesByScan, generateScanSummary, deleteScan, updateScan } from '../services/scanService.js';
import { runNucleiScan, parseNucleiResults, storeVulnerabilities } from '../services/nucleiService.js';
import { readFileSync } from 'fs';
import { basename } from 'path';
import logger from '../config/logger.js';
import { formatDate } from '../utils/helpers.js';

/**
 * POST /scan
 * Upload targets and start scan
 */
export const startScan = asyncHandler(async (req, res) => {
  try {
    const { targetName } = req.body;
    const userId = req.user.id;
    const uploadedFile = req.file;

    if (!uploadedFile) {
      return sendError(res, 400, 'No file uploaded');
    }

    // Get valid targets from validation result
    const validTargets = req.targetValidation?.validTargets || [];
    if (validTargets.length === 0) {
      return sendError(res, 400, 'No valid targets in file');
    }

    // Create scan record
    const scan = createScan({
      userId,
      targetName,
      targetFile: uploadedFile.path,
      targetCount: validTargets.length
    });

    // Send response immediately
    res.status(202).json({
      success: true,
      message: 'Scan initiated',
      scanId: scan.id,
      status: scan.status,
      targetCount: validTargets.length
    });

    logger.info(`Scan started: ${scan.id} for user ${userId}`);

    // Run scan in background (don't await)
    runScanBackgroundTask(scan.id, uploadedFile.path).catch((error) => {
      logger.error(`Background scan error for ${scan.id}: ${error.message}`);
    });
  } catch (error) {
    logger.error(`Scan start error: ${error.message}`);
    sendError(res, 500, 'Error starting scan');
  }
});

/**
 * Background task to run Nuclei scan
 * @param {string} scanId - Scan ID
 * @param {string} targetFile - Target file path
 */
async function runScanBackgroundTask(scanId, targetFile) {
  try {
    const outputDir = process.env.OUTPUT_DIR || './output';
    const outputFile = `${outputDir}/${scanId}.json`;

    // Run Nuclei scan
    await runNucleiScan(scanId, targetFile, outputFile);

    // Parse results
    const vulnerabilities = parseNucleiResults(outputFile, scanId);

    // Store in database
    storeVulnerabilities(vulnerabilities, scanId);

    // Update scan with results
    updateScan(scanId, {
      outputFile,
      totalVulnerabilities: vulnerabilities.length,
      completedAt: formatDate()
    });

    logger.info(`Scan completed: ${scanId}, found ${vulnerabilities.length} vulnerabilities`);
  } catch (error) {
    logger.error(`Background scan task error: ${error.message}`);
    updateScan(scanId, {
      status: 'failed',
      error: error.message,
      completedAt: formatDate()
    });
  }
}

/**
 * GET /status/{scanId}
 * Get scan status
 */
export const getScanStatus = asyncHandler(async (req, res) => {
  try {
    const { scanId } = req.params;
    const userId = req.user.id;

    const scan = getScanById(scanId);
    if (!scan) {
      return sendError(res, 404, 'Scan not found');
    }

    // Check authorization
    if (scan.userId !== userId && req.userInfo?.role !== 'admin') {
      return sendError(res, 403, 'Unauthorized');
    }

    res.status(200).json({
      success: true,
      scanId: scan.id,
      status: scan.status,
      createdAt: scan.createdAt,
      startedAt: scan.startedAt,
      completedAt: scan.completedAt,
      error: scan.error || null
    });
  } catch (error) {
    logger.error(`Get scan status error: ${error.message}`);
    sendError(res, 500, 'Error fetching scan status');
  }
});

/**
 * GET /scaninfo/{scanId}
 * Get complete scan information
 */
export const getScanInfo = asyncHandler(async (req, res) => {
  try {
    const { scanId } = req.params;
    const userId = req.user.id;

    const scan = getScanById(scanId);
    if (!scan) {
      return sendError(res, 404, 'Scan not found');
    }

    // Check authorization
    if (scan.userId !== userId && req.userInfo?.role !== 'admin') {
      return sendError(res, 403, 'Unauthorized');
    }

    const summary = generateScanSummary(scanId);

    res.status(200).json({
      success: true,
      scanInfo: summary
    });
  } catch (error) {
    logger.error(`Get scan info error: ${error.message}`);
    sendError(res, 500, 'Error fetching scan info');
  }
});

/**
 * GET /history
 * Get user's scan history
 */
export const getScanHistory = asyncHandler(async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 10 } = req.query;

    const scans = getScansByUser(userId, { limit: parseInt(limit) });

    res.status(200).json({
      success: true,
      count: scans.length,
      scans: scans.map((scan) => ({
        id: scan.id,
        targetName: scan.targetName,
        targetCount: scan.targetCount,
        status: scan.status,
        createdAt: scan.createdAt,
        completedAt: scan.completedAt,
        totalVulnerabilities: scan.totalVulnerabilities
      }))
    });
  } catch (error) {
    logger.error(`Get scan history error: ${error.message}`);
    sendError(res, 500, 'Error fetching scan history');
  }
});

/**
 * DELETE /scan/{scanId}
 * Delete a scan
 */
export const deleteScanEndpoint = asyncHandler(async (req, res) => {
  try {
    const { scanId } = req.params;
    const userId = req.user.id;

    const scan = getScanById(scanId);
    if (!scan) {
      return sendError(res, 404, 'Scan not found');
    }

    // Check authorization
    if (scan.userId !== userId && req.userInfo?.role !== 'admin') {
      return sendError(res, 403, 'Unauthorized');
    }

    deleteScan(scanId);

    res.status(200).json({
      success: true,
      message: 'Scan deleted successfully'
    });

    logger.info(`Scan deleted: ${scanId}`);
  } catch (error) {
    logger.error(`Delete scan error: ${error.message}`);
    sendError(res, 500, 'Error deleting scan');
  }
});

export default {
  startScan,
  getScanStatus,
  getScanInfo,
  getScanHistory,
  deleteScanEndpoint
};
