/**
 * Helper Utility Functions
 */

import { randomBytes } from 'crypto';

/**
 * Generate unique scan ID
 * @returns {string} - Unique scan ID
 */
export function generateScanId() {
  return `scan-${Date.now()}-${randomBytes(8).toString('hex')}`;
}

/**
 * Generate unique user ID
 * @returns {string} - Unique user ID
 */
export function generateUserId() {
  return `user-${Date.now()}-${randomBytes(4).toString('hex')}`;
}

/**
 * Format date to ISO string
 * @param {Date|string} date - Date to format
 * @returns {string} - ISO formatted date
 */
export function formatDate(date = new Date()) {
  return new Date(date).toISOString();
}

/**
 * Parse and categorize vulnerability severity
 * @param {string} severity - Severity string
 * @returns {number} - Severity score (0-5)
 */
export function getSeverityScore(severity) {
  const severityMap = {
    unknown: 0,
    info: 1,
    low: 2,
    medium: 3,
    high: 4,
    critical: 5
  };
  return severityMap[severity?.toLowerCase()] || 0;
}

/**
 * Categorize severity level
 * @param {string} severity - Severity string
 * @returns {string} - Standardized severity
 */
export function categorizeSeverity(severity) {
  const normalized = severity?.toLowerCase().trim();
  const validSeverities = ['unknown', 'info', 'low', 'medium', 'high', 'critical'];
  return validSeverities.includes(normalized) ? normalized : 'unknown';
}

/**
 * Calculate scan duration
 * @param {string} startTime - Start timestamp
 * @param {string} endTime - End timestamp
 * @returns {Object} - Duration details
 */
export function calculateDuration(startTime, endTime) {
  const start = new Date(startTime);
  const end = new Date(endTime);
  const diffMs = end - start;
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);

  return {
    milliseconds: diffMs,
    seconds: diffSecs,
    minutes: diffMins,
    hours: diffHours,
    formatted: `${diffHours}h ${(diffMins % 60)}m ${(diffSecs % 60)}s`
  };
}

/**
 * Generate severity breakdown report
 * @param {Array} vulnerabilities - Vulnerability list
 * @returns {Object} - Breakdown by severity
 */
export function generateSeverityBreakdown(vulnerabilities = []) {
  const breakdown = {
    critical: { count: 0, percentage: 0 },
    high: { count: 0, percentage: 0 },
    medium: { count: 0, percentage: 0 },
    low: { count: 0, percentage: 0 },
    info: { count: 0, percentage: 0 },
    unknown: { count: 0, percentage: 0 },
    total: vulnerabilities.length
  };

  vulnerabilities.forEach((vuln) => {
    const severity = categorizeSeverity(vuln.severity);
    if (breakdown[severity]) {
      breakdown[severity].count++;
    }
  });

  // Calculate percentages
  if (breakdown.total > 0) {
    Object.keys(breakdown).forEach((key) => {
      if (key !== 'total') {
        breakdown[key].percentage = Math.round(
          (breakdown[key].count / breakdown.total) * 100
        );
      }
    });
  }

  return breakdown;
}

/**
 * Parse targets from file content
 * @param {string} content - File content
 * @returns {Array} - Array of targets
 */
export function parseTargets(content) {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

/**
 * Get CVSS score interpretation
 * @param {number} score - CVSS score
 * @returns {string} - Severity interpretation
 */
export function getCVSSInterpretation(score) {
  if (score >= 9.0) return 'Critical';
  if (score >= 7.0) return 'High';
  if (score >= 4.0) return 'Medium';
  if (score >= 0.1) return 'Low';
  return 'None';
}

export default {
  generateScanId,
  generateUserId,
  formatDate,
  getSeverityScore,
  categorizeSeverity,
  calculateDuration,
  generateSeverityBreakdown,
  parseTargets,
  getCVSSInterpretation
};
