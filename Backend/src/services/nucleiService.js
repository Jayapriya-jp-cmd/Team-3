/**
 * Nuclei Scanning Service
 * Handles execution of Nuclei vulnerability scanner
 */

import { spawn } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import db from '../config/database.js';
import logger from '../config/logger.js';
import { generateSeverityBreakdown, categorizeSeverity, formatDate } from '../utils/helpers.js';

const NUCLEI_PATH = process.env.NUCLEI_PATH || 'nuclei';
const NUCLEI_TIMEOUT = parseInt(process.env.NUCLEI_TIMEOUT) || 3600000; // 1 hour
const NUCLEI_CONCURRENCY = process.env.NUCLEI_CONCURRENCY || '50';
const NUCLEI_TAGS = process.env.NUCLEI_TAGS || 'http,network';
const NUCLEI_TEMPLATES = process.env.NUCLEI_TEMPLATES || '';
const NUCLEI_EXCLUDE_SEVERITY = process.env.NUCLEI_EXCLUDE_SEVERITY || '';

/**
 * Run Nuclei scan
 * @param {string} scanId - Unique scan identifier
 * @param {string} targetFile - Path to targets file
 * @param {string} outputFile - Path for JSON output
 * @returns {Promise<Object>} - Scan result
 */
export function runNucleiScan(scanId, targetFile, outputFile) {
  return new Promise((resolve, reject) => {
    try {
      // Verify target file exists
      if (!existsSync(targetFile)) {
        return reject(new Error(`Target file not found: ${targetFile}`));
      }

      logger.info(`Starting Nuclei scan: ${scanId}`);

      // Update scan status to running
      updateScanStatus(scanId, 'running', { startedAt: formatDate() });

      // Nuclei command arguments.
      // NOTE: -t expects template paths, while tags must be passed via -tags.
      const nucleiArgs = [
        '-l', targetFile,           // -l for targets file
        '-o', outputFile,           // Output file path
        '-jsonl',                   // JSON Lines format (one per line)
        '-c', NUCLEI_CONCURRENCY
      ];

      if (NUCLEI_EXCLUDE_SEVERITY) {
        nucleiArgs.push('-es', NUCLEI_EXCLUDE_SEVERITY);
      }

      if (NUCLEI_TAGS) {
        nucleiArgs.push('-tags', NUCLEI_TAGS);
      }

      if (NUCLEI_TEMPLATES) {
        nucleiArgs.push('-t', NUCLEI_TEMPLATES);
      }

      // Spawn Nuclei process
      const nucleiProcess = spawn(NUCLEI_PATH, nucleiArgs);

      // Set timeout for the entire scan
      const timeoutHandle = setTimeout(() => {
        nucleiProcess.kill('SIGTERM');
        logger.warn(`Nuclei scan timeout: ${scanId}`);
        updateScanStatus(scanId, 'terminated', { error: 'Scan timeout exceeded' });
        reject(new Error('Nuclei scan timeout'));
      }, NUCLEI_TIMEOUT);

      let stdout = '';
      let stderr = '';

      // Capture stdout
      nucleiProcess.stdout.on('data', (data) => {
        stdout += data.toString();
        logger.debug(`[${scanId}] Nuclei stdout: ${data.toString().trim()}`);
      });

      // Capture stderr
      nucleiProcess.stderr.on('data', (data) => {
        stderr += data.toString();
        logger.debug(`[${scanId}] Nuclei stderr: ${data.toString().trim()}`);
      });

      // Process exit
      nucleiProcess.on('close', (code) => {
        clearTimeout(timeoutHandle);

        if (code === 0 || code === null) {
          logger.info(`Nuclei scan completed successfully: ${scanId}`);
          updateScanStatus(scanId, 'completed', { completedAt: formatDate() });
          resolve({
            success: true,
            scanId,
            outputFile,
            stdout,
            stderr
          });
        } else {
          logger.error(`Nuclei scan failed: ${scanId} with code ${code}`);
          logger.error(`Nuclei stderr: ${stderr}`);
          logger.error(`Nuclei command: ${NUCLEI_PATH} ${nucleiArgs.join(' ')}`);

          let diagnosticError = `Exit code: ${code}\n${stderr}`;
          if (/no templates provided for scan|could not find templates/i.test(stderr)) {
            diagnosticError += '\nHint: install/update templates with "nuclei -update-templates" or set NUCLEI_TEMPLATES.';
          }
          if (/flag provided but not defined|unknown flag/i.test(stderr)) {
            diagnosticError += '\nHint: your Nuclei version does not support one or more flags used by this service.';
          }

          updateScanStatus(scanId, 'failed', { error: diagnosticError });
          reject(new Error(`Nuclei process exited with code ${code}: ${stderr}`));
        }
      });

      // Process error
      nucleiProcess.on('error', (error) => {
        clearTimeout(timeoutHandle);
        logger.error(`Nuclei process error: ${error.message}`);
        logger.error(`Nuclei path used: ${NUCLEI_PATH}`);
        logger.error(`Error code: ${error.code}`);

        let processError = error.message;
        if (error.code === 'ENOENT') {
          processError = `Nuclei binary not found at \"${NUCLEI_PATH}\". Install Nuclei and/or set NUCLEI_PATH in .env.`;
        }

        updateScanStatus(scanId, 'failed', { error: processError });
        reject(error);
      });
    } catch (error) {
      logger.error(`Nuclei scan initialization error: ${error.message}`);
      updateScanStatus(scanId, 'failed', { error: error.message });
      reject(error);
    }
  });
}

/**
 * Parse Nuclei JSON output
 * @param {string} outputFile - Path to Nuclei JSON output file
 * @param {string} scanId - Scan ID for reference
 * @returns {Array} - Parsed vulnerabilities
 */
export function parseNucleiResults(outputFile, scanId) {
  try {
    if (!existsSync(outputFile)) {
      logger.warn(`Output file not found: ${outputFile}`);
      return [];
    }

    const fileContent = readFileSync(outputFile, 'utf-8');
    const lines = fileContent.trim().split('\n');
    const vulnerabilities = [];

    lines.forEach((line, index) => {
      if (!line.trim()) return;

      try {
        const result = JSON.parse(line);

        // Normalize template id/name across Nuclei versions/keys
        const templateId = result['template-id'] || result.template_id || (() => {
          if (result.template && typeof result.template === 'string') {
            // template may be a path like "dns/dns-waf-detect.yaml" — use filename without extension
            const parts = result.template.split('/');
            const file = parts[parts.length - 1] || result.template;
            return file.replace(/\.ya?ml$/i, '');
          }
          if (result.info && result.info.id) return result.info.id;
          return 'unknown';
        })();

        const templateName = result.info?.name || result['template'] || result.template || 'Unknown Template';

        const vuln = {
          id: `${scanId}-${index}`,
          scanId,
          templateId,
          templateName,
          severity: categorizeSeverity(result.info?.severity || result.severity || 'unknown'),
          matched: result.matched_at || result['matched-at'] || '',
          host: result.host || result.url || '',
          type: result.type || 'unknown',
          description: result.info?.description || result.description || '',
          reference: result.info?.reference || result.info?.references || [],
          tags: result.info?.tags || [],
          author: result.info?.author || [],
          extractedData: result.extracted_results || result.extracted || [],
          metadata: result.info?.metadata || {},
          timestamp: result.timestamp || formatDate()
        };

        vulnerabilities.push(vuln);
      } catch (parseError) {
        logger.debug(`Failed to parse result line ${index + 1}: ${parseError.message}`);
      }
    });

    logger.info(`Parsed ${vulnerabilities.length} vulnerabilities from ${scanId}`);
    return vulnerabilities;
  } catch (error) {
    logger.error(`Error parsing Nuclei results: ${error.message}`);
    return [];
  }
}

/**
 * Update scan status in database
 * @param {string} scanId - Scan ID
 * @param {string} status - New status
 * @param {Object} additionalData - Additional data to update
 */
export function updateScanStatus(scanId, status, additionalData = {}) {
  try {
    const scan = db.data.scans.find((s) => s.id === scanId);
    if (scan) {
      scan.status = status;
      Object.assign(scan, additionalData);
      db.write();
      logger.info(`Scan status updated: ${scanId} -> ${status}`);
    }
  } catch (error) {
    logger.error(`Error updating scan status: ${error.message}`);
  }
}

/**
 * Store vulnerabilities in database
 * @param {Array} vulnerabilities - Vulnerabilities to store
 * @param {string} scanId - Scan ID
 */
export function storeVulnerabilities(vulnerabilities, scanId) {
  try {
    // Remove existing vulnerabilities for this scan
    db.data.vulnerabilities = db.data.vulnerabilities.filter(
      (v) => v.scanId !== scanId
    );

    // Add new vulnerabilities
    db.data.vulnerabilities.push(...vulnerabilities);
    db.write();

    logger.info(`Stored ${vulnerabilities.length} vulnerabilities for scan ${scanId}`);
  } catch (error) {
    logger.error(`Error storing vulnerabilities: ${error.message}`);
  }
}

export default {
  runNucleiScan,
  parseNucleiResults,
  updateScanStatus,
  storeVulnerabilities
};
