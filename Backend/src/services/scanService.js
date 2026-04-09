/**
 * Scan Service
 * Handles scan management and orchestration
 */

import db from '../config/database.js';
import logger from '../config/logger.js';
import { generateScanId, formatDate, calculateDuration, generateSeverityBreakdown } from '../utils/helpers.js';

/**
 * Create new scan
 * @param {Object} scanData - Scan data
 * @returns {Object} - Created scan object
 */
export function createScan(scanData) {
  try {
    const scan = {
      id: generateScanId(),
      userId: scanData.userId,
      targetName: scanData.targetName,
      targetFile: scanData.targetFile,
      targetCount: scanData.targetCount || 0,
      status: 'pending',
      createdAt: formatDate(),
      startedAt: null,
      completedAt: null,
      outputFile: null,
      vulnerabilities: [],
      totalVulnerabilities: 0,
      severityBreakdown: {},
      error: null
    };

    db.data.scans.push(scan);
    db.write();

    logger.info(`Scan created: ${scan.id}`);
    return scan;
  } catch (error) {
    logger.error(`Error creating scan: ${error.message}`);
    throw error;
  }
}

/**
 * Get scan by ID
 * @param {string} scanId - Scan ID
 * @returns {Object|null} - Scan object
 */
export function getScanById(scanId) {
  try {
    const scan = db.data.scans.find((s) => s.id === scanId);
    return scan || null;
  } catch (error) {
    logger.error(`Error getting scan: ${error.message}`);
    return null;
  }
}

/**
 * Get scans by user ID
 * @param {string} userId - User ID
 * @param {Object} options - Query options
 * @returns {Array} - Array of scan objects
 */
export function getScansByUser(userId, options = {}) {
  try {
    let scans = db.data.scans.filter((s) => s.userId === userId);

    // Sort by createAt descending (newest first)
    scans.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Limit results if specified
    if (options.limit) {
      scans = scans.slice(0, options.limit);
    }

    return scans;
  } catch (error) {
    logger.error(`Error getting user scans: ${error.message}`);
    return [];
  }
}

/**
 * Update scan
 * @param {string} scanId - Scan ID
 * @param {Object} updateData - Data to update
 * @returns {Object|null} - Updated scan object
 */
export function updateScan(scanId, updateData) {
  try {
    const scan = db.data.scans.find((s) => s.id === scanId);
    if (!scan) return null;

    Object.assign(scan, updateData);
    db.write();

    logger.info(`Scan updated: ${scanId}`);
    return scan;
  } catch (error) {
    logger.error(`Error updating scan: ${error.message}`);
    return null;
  }
}

/**
 * Get scan status
 * @param {string} scanId - Scan ID
 * @returns {string|null} - Scan status
 */
export function getScanStatus(scanId) {
  try {
    const scan = db.data.scans.find((s) => s.id === scanId);
    return scan ? scan.status : null;
  } catch (error) {
    logger.error(`Error getting scan status: ${error.message}`);
    return null;
  }
}

/**
 * Get vulnerabilities for scan
 * @param {string} scanId - Scan ID
 * @param {Object} filterOptions - Filter options
 * @returns {Array} - Filtered vulnerabilities
 */
export function getVulnerabilitiesByScan(scanId, filterOptions = {}) {
  try {
    let vulns = db.data.vulnerabilities.filter((v) => v.scanId === scanId);

    // Filter by severity if specified
    if (filterOptions.severity) {
      vulns = vulns.filter(
        (v) => v.severity === filterOptions.severity.toLowerCase()
      );
    }

    // Sort by severity score descending
    vulns.sort((a, b) => {
      const severityMap = { critical: 5, high: 4, medium: 3, low: 2, info: 1, unknown: 0 };
      return (severityMap[b.severity] || 0) - (severityMap[a.severity] || 0);
    });

    return vulns;
  } catch (error) {
    logger.error(`Error getting vulnerabilities: ${error.message}`);
    return [];
  }
}

/**
 * Get vulnerabilities by severity
 * @param {string} userId - User ID
 * @param {string} severity - Severity level
 * @param {string} scanId - Optional scan ID filter
 * @returns {Array} - Vulnerabilities matching criteria
 */
export function getVulnerabilitiesBySeverity(userId, severity, scanId = null) {
  try {
    const userScans = db.data.scans
      .filter((s) => s.userId === userId)
      .map((s) => s.id);

    let vulns = db.data.vulnerabilities.filter(
      (v) =>
        userScans.includes(v.scanId) &&
        v.severity === severity.toLowerCase()
    );

    if (scanId) {
      vulns = vulns.filter((v) => v.scanId === scanId);
    }

    return vulns;
  } catch (error) {
    logger.error(`Error getting vulnerabilities by severity: ${error.message}`);
    return [];
  }
}

/**
 * Generate scan summary
 * @param {string} scanId - Scan ID
 * @returns {Object} - Scan summary
 */
export function generateScanSummary(scanId) {
  try {
    const scan = getScanById(scanId);
    if (!scan) return null;

    const vulns = getVulnerabilitiesByScan(scanId);
    const breakdown = generateSeverityBreakdown(vulns);

    let duration = null;
    if (scan.startedAt && scan.completedAt) {
      duration = calculateDuration(scan.startedAt, scan.completedAt);
    }

    return {
      scanId: scan.id,
      userId: scan.userId,
      targetName: scan.targetName,
      targetCount: scan.targetCount,
      status: scan.status,
      createdAt: scan.createdAt,
      startedAt: scan.startedAt,
      completedAt: scan.completedAt,
      duration,
      totalVulnerabilities: vulns.length,
      severityBreakdown: breakdown,
      vulnerabilities: vulns
    };
  } catch (error) {
    logger.error(`Error generating scan summary: ${error.message}`);
    return null;
  }
}

/**
 * Delete scan
 * @param {string} scanId - Scan ID
 * @returns {boolean} - True if deleted
 */
export function deleteScan(scanId) {
  try {
    db.data.scans = db.data.scans.filter((s) => s.id !== scanId);
    db.data.vulnerabilities = db.data.vulnerabilities.filter(
      (v) => v.scanId !== scanId
    );
    db.data.toolFindings = (db.data.toolFindings || []).filter(
      (f) => f.scanId !== scanId
    );
    db.data.attackGraphs = (db.data.attackGraphs || []).filter(
      (g) => g.scanId !== scanId
    );
    db.data.attackPaths = (db.data.attackPaths || []).filter(
      (p) => p.scanId !== scanId
    );
    db.data.frameworkRuns = (db.data.frameworkRuns || []).filter(
      (r) => r.scanId !== scanId
    );
    db.write();

    logger.info(`Scan deleted: ${scanId}`);
    return true;
  } catch (error) {
    logger.error(`Error deleting scan: ${error.message}`);
    return false;
  }
}

export default {
  createScan,
  getScanById,
  getScansByUser,
  updateScan,
  getScanStatus,
  getVulnerabilitiesByScan,
  getVulnerabilitiesBySeverity,
  generateScanSummary,
  deleteScan
};
