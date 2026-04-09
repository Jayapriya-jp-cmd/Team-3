/**
 * Framework Controller
 * Endpoints for multi-tool attack path discovery workflow.
 */

import { readFileSync } from 'fs';
import { asyncHandler, sendError } from '../utils/errorHandler.js';
import logger from '../config/logger.js';
import {
  SUPPORTED_FRAMEWORK_TOOLS,
  createFrameworkAssessment,
  getFrameworkRunByScan,
  importToolOutput,
  getFrameworkSummary
} from '../services/frameworkService.js';
import {
  buildAttackGraph,
  computeTopAttackPaths,
  getAttackGraph,
  getAttackPaths
} from '../services/attackGraphService.js';
import { getScanById, updateScan } from '../services/scanService.js';
import { formatDate } from '../utils/helpers.js';

function parseToolList(rawTools) {
  if (Array.isArray(rawTools)) return rawTools;
  if (typeof rawTools === 'string') {
    return rawTools
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function ensureScanAccess(scan, user) {
  if (!scan) return false;
  return scan.userId === user.id || user.role === 'admin';
}

/**
 * POST /framework/start
 * Creates a framework scan run with selected tools.
 */
export const startFramework = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const uploadedFile = req.file;
  const { targetName } = req.body;
  const tools = parseToolList(req.body.tools);

  if (!uploadedFile) {
    return sendError(res, 400, 'No target file uploaded');
  }

  if (!tools.length) {
    return sendError(res, 400, `No tools selected. Supported tools: ${SUPPORTED_FRAMEWORK_TOOLS.join(', ')}`);
  }

  const validTargets = req.targetValidation?.validTargets || [];
  if (!validTargets.length) {
    return sendError(res, 400, 'No valid targets in file');
  }

  try {
    const { scan, run } = createFrameworkAssessment({
      userId,
      targetName: targetName || 'framework-assessment',
      targetFile: uploadedFile.path,
      targetCount: validTargets.length,
      tools
    });

    res.status(202).json({
      success: true,
      message: 'Framework assessment initialized. Import each tool output to continue.',
      scanId: scan.id,
      runId: run.id,
      tools: run.tools,
      supportedTools: SUPPORTED_FRAMEWORK_TOOLS
    });
  } catch (error) {
    logger.error(`Start framework error: ${error.message}`);
    return sendError(res, 400, error.message);
  }
});

/**
 * POST /framework/:scanId/import/:tool
 * Imports raw output from one tool for normalization.
 */
export const importToolResults = asyncHandler(async (req, res) => {
  const { scanId, tool } = req.params;
  const scan = getScanById(scanId);

  if (!ensureScanAccess(scan, req.user)) {
    return sendError(res, 403, 'Unauthorized');
  }

  if (!req.file) {
    return sendError(res, 400, 'No tool output file uploaded');
  }

  try {
    const rawText = readFileSync(req.file.path, 'utf-8');
    const result = importToolOutput({
      scanId,
      toolName: tool,
      rawText
    });

    return res.status(200).json({
      success: true,
      message: 'Tool output imported',
      ...result
    });
  } catch (error) {
    logger.error(`Import tool output error: ${error.message}`);
    return sendError(res, 400, error.message);
  }
});

/**
 * POST /framework/:scanId/graph/build
 * Builds the attack graph and computes top paths.
 */
export const buildGraph = asyncHandler(async (req, res) => {
  const { scanId } = req.params;
  const scan = getScanById(scanId);

  if (!ensureScanAccess(scan, req.user)) {
    return sendError(res, 403, 'Unauthorized');
  }

  try {
    const crownJewels = Array.isArray(req.body?.crownJewels) ? req.body.crownJewels : [];
    const maxDepth = parseInt(req.body?.maxDepth || '7', 10);
    const topK = parseInt(req.body?.topK || '10', 10);

    const graph = buildAttackGraph(scanId, { crownJewels });
    const paths = computeTopAttackPaths(scanId, { maxDepth, topK });

    updateScan(scanId, {
      status: 'completed',
      completedAt: formatDate()
    });

    res.status(200).json({
      success: true,
      graph: {
        nodes: graph.nodes.length,
        edges: graph.edges.length,
        crownJewels: graph.crownJewels.length
      },
      paths: {
        count: paths.length,
        topScore: paths[0]?.score || 0
      }
    });
  } catch (error) {
    logger.error(`Build graph error: ${error.message}`);
    return sendError(res, 400, error.message);
  }
});

/**
 * GET /framework/:scanId/graph
 */
export const fetchGraph = asyncHandler(async (req, res) => {
  const { scanId } = req.params;
  const scan = getScanById(scanId);

  if (!ensureScanAccess(scan, req.user)) {
    return sendError(res, 403, 'Unauthorized');
  }

  const graph = getAttackGraph(scanId);
  if (!graph) {
    return sendError(res, 404, 'Attack graph not found');
  }

  return res.status(200).json({
    success: true,
    graph
  });
});

/**
 * GET /framework/:scanId/paths
 */
export const fetchPaths = asyncHandler(async (req, res) => {
  const { scanId } = req.params;
  const scan = getScanById(scanId);

  if (!ensureScanAccess(scan, req.user)) {
    return sendError(res, 403, 'Unauthorized');
  }

  const paths = getAttackPaths(scanId);
  return res.status(200).json({
    success: true,
    count: paths.length,
    paths
  });
});

/**
 * GET /framework/:scanId/summary
 */
export const fetchFrameworkSummary = asyncHandler(async (req, res) => {
  const { scanId } = req.params;
  const scan = getScanById(scanId);

  if (!ensureScanAccess(scan, req.user)) {
    return sendError(res, 403, 'Unauthorized');
  }

  const run = getFrameworkRunByScan(scanId);
  if (!run) {
    return sendError(res, 404, 'Framework run not found');
  }

  const summary = getFrameworkSummary(scanId);
  return res.status(200).json({
    success: true,
    summary
  });
});

export default {
  startFramework,
  importToolResults,
  buildGraph,
  fetchGraph,
  fetchPaths,
  fetchFrameworkSummary
};
