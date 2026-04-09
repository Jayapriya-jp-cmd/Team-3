/**
 * Framework Service
 * Multi-tool ingestion and normalization for attack path discovery.
 */

import { randomBytes } from 'crypto';
import db from '../config/database.js';
import logger from '../config/logger.js';
import { formatDate, categorizeSeverity, getSeverityScore } from '../utils/helpers.js';
import { createScan, updateScan } from './scanService.js';

export const SUPPORTED_FRAMEWORK_TOOLS = [
  'nmap',
  'openvas',
  'searchsploit',
  'linpeas',
  'bloodhound',
  'crackmapexec'
];

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${randomBytes(6).toString('hex')}`;
}

export function normalizeToolName(toolName) {
  const normalized = String(toolName || '').trim().toLowerCase();
  if (normalized === 'cme') return 'crackmapexec';
  if (normalized === 'open-vas') return 'openvas';
  return normalized;
}

export function createFrameworkAssessment({ userId, targetName, targetFile, targetCount, tools = [] }) {
  const normalizedTools = tools.map(normalizeToolName).filter((t) => SUPPORTED_FRAMEWORK_TOOLS.includes(t));

  if (!normalizedTools.length) {
    throw new Error(`No valid tools selected. Supported tools: ${SUPPORTED_FRAMEWORK_TOOLS.join(', ')}`);
  }

  const scan = createScan({
    userId,
    targetName,
    targetFile,
    targetCount
  });

  const run = {
    id: makeId('fwrun'),
    scanId: scan.id,
    userId,
    tools: normalizedTools,
    toolStatus: normalizedTools.reduce((acc, tool) => {
      acc[tool] = {
        status: 'pending',
        importedFindings: 0,
        lastUpdatedAt: formatDate(),
        note: 'Waiting for tool output import'
      };
      return acc;
    }, {}),
    status: 'collecting',
    createdAt: formatDate(),
    completedAt: null
  };

  db.data.frameworkRuns.push(run);
  db.write();

  updateScan(scan.id, {
    status: 'running',
    startedAt: formatDate()
  });

  return { scan, run };
}

export function getFrameworkRunByScan(scanId) {
  return db.data.frameworkRuns.find((item) => item.scanId === scanId) || null;
}

export function updateFrameworkToolStatus(scanId, tool, patch) {
  const run = getFrameworkRunByScan(scanId);
  if (!run || !run.toolStatus[tool]) return null;

  run.toolStatus[tool] = {
    ...run.toolStatus[tool],
    ...patch,
    lastUpdatedAt: formatDate()
  };

  const allFinished = Object.values(run.toolStatus).every(
    (entry) => ['imported', 'failed', 'skipped'].includes(entry.status)
  );

  if (allFinished && run.status !== 'completed') {
    run.status = 'completed';
    run.completedAt = formatDate();
  }

  db.write();
  return run;
}

function safeJsonParse(rawText) {
  try {
    return JSON.parse(rawText);
  } catch (error) {
    return null;
  }
}

function toSeverityFromText(text) {
  const source = String(text || '').toLowerCase();
  if (/critical/.test(source)) return 'critical';
  if (/high/.test(source)) return 'high';
  if (/medium/.test(source)) return 'medium';
  if (/low/.test(source)) return 'low';
  if (/info/.test(source)) return 'info';
  return 'unknown';
}

function normalizeFinding(scanId, tool, finding) {
  const normalizedSeverity = categorizeSeverity(finding.severity || toSeverityFromText(finding.title));
  return {
    id: makeId('finding'),
    scanId,
    tool,
    category: finding.category || 'observation',
    asset: finding.asset || null,
    sourceAsset: finding.sourceAsset || null,
    targetAsset: finding.targetAsset || null,
    identity: finding.identity || null,
    service: finding.service || null,
    port: finding.port || null,
    title: finding.title || 'Unnamed finding',
    description: finding.description || '',
    severity: normalizedSeverity,
    severityScore: getSeverityScore(normalizedSeverity),
    cve: finding.cve || null,
    exploit: finding.exploit || null,
    evidence: finding.evidence || '',
    metadata: finding.metadata || {},
    createdAt: formatDate()
  };
}

function parseNmap(rawText) {
  const findings = [];
  const lines = rawText.split(/\r?\n/);

  for (const line of lines) {
    const hostMatch = line.match(/^Host:\s*([^\s]+).*Ports:\s*(.+)$/i);
    if (!hostMatch) continue;

    const host = hostMatch[1];
    const portsText = hostMatch[2];
    const portEntries = portsText.split(',').map((entry) => entry.trim()).filter(Boolean);

    for (const entry of portEntries) {
      const parts = entry.split('/');
      const port = parseInt(parts[0], 10);
      const state = parts[1] || 'unknown';
      const protocol = parts[2] || 'tcp';
      const serviceName = parts[4] || 'unknown-service';

      if (state === 'open') {
        findings.push({
          category: 'service',
          asset: host,
          port,
          service: `${serviceName}/${protocol}`,
          title: `Open service detected: ${serviceName}`,
          description: `Host ${host} has open ${protocol} port ${port} running ${serviceName}`,
          severity: 'info',
          evidence: entry,
          metadata: { state, protocol }
        });
      }
    }
  }

  return findings;
}

function parseOpenVas(rawText) {
  const json = safeJsonParse(rawText);
  const findings = [];

  const records = Array.isArray(json)
    ? json
    : Array.isArray(json?.results)
      ? json.results
      : [];

  if (records.length) {
    for (const item of records) {
      findings.push({
        category: 'vulnerability',
        asset: item.host || item.ip || null,
        title: item.name || item.title || 'OpenVAS finding',
        description: item.description || item.summary || '',
        severity: item.severity || item.threat || 'unknown',
        cve: item.cve || null,
        evidence: item.solution || '',
        metadata: item
      });
    }
    return findings;
  }

  // Fallback parser for plaintext exports.
  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    if (!/cve-|critical|high|medium|low|log/i.test(line)) continue;

    findings.push({
      category: 'vulnerability',
      asset: null,
      title: line.slice(0, 140),
      description: line,
      severity: toSeverityFromText(line),
      cve: (line.match(/CVE-\d{4}-\d+/i) || [null])[0],
      evidence: line
    });
  }

  return findings;
}

function parseSearchsploit(rawText) {
  const findings = [];
  const lines = rawText.split(/\r?\n/);

  for (const line of lines) {
    if (!line.includes('|')) continue;
    const [titlePart, pathPart] = line.split('|').map((item) => item.trim());
    if (!titlePart || !pathPart) continue;

    findings.push({
      category: 'exploit',
      title: titlePart,
      description: `Potential exploit available in Exploit-DB: ${pathPart}`,
      severity: 'high',
      exploit: pathPart,
      evidence: line,
      metadata: { exploitPath: pathPart }
    });
  }

  return findings;
}

function parseLinpeas(rawText) {
  const findings = [];
  const lines = rawText.split(/\r?\n/);

  for (const line of lines) {
    if (/sudoers|nopasswd|writable|kernel exploit|suid|cap_setuid/i.test(line)) {
      findings.push({
        category: 'privilege-escalation',
        title: 'Local privilege escalation indicator',
        description: line.trim(),
        severity: /kernel exploit|nopasswd|cap_setuid/i.test(line) ? 'high' : 'medium',
        evidence: line.trim()
      });
    }
  }

  return findings;
}

function parseBloodhound(rawText) {
  const json = safeJsonParse(rawText);
  const findings = [];

  if (Array.isArray(json?.edges)) {
    for (const edge of json.edges) {
      findings.push({
        category: 'identity-path',
        sourceAsset: edge.source || null,
        targetAsset: edge.target || null,
        identity: edge.principal || null,
        title: `AD relationship: ${edge.type || 'relationship'}`,
        description: `${edge.source || 'unknown'} -> ${edge.target || 'unknown'} via ${edge.type || 'relation'}`,
        severity: 'high',
        evidence: JSON.stringify(edge),
        metadata: edge
      });
    }
  }

  if (!findings.length) {
    const lines = rawText.split(/\r?\n/);
    for (const line of lines) {
      const match = line.match(/([^\s]+)\s*->\s*([^\s]+)\s*\(([^\)]+)\)/);
      if (!match) continue;
      findings.push({
        category: 'identity-path',
        sourceAsset: match[1],
        targetAsset: match[2],
        title: `AD relationship: ${match[3]}`,
        description: line.trim(),
        severity: 'high',
        evidence: line.trim(),
        metadata: { relation: match[3] }
      });
    }
  }

  return findings;
}

function parseCrackMapExec(rawText) {
  const findings = [];
  const lines = rawText.split(/\r?\n/);

  for (const line of lines) {
    const success = /\[\+\]|Pwn3d!/i.test(line);
    const failed = /\[-\]|STATUS_LOGON_FAILURE|FAIL/i.test(line);

    if (success) {
      findings.push({
        category: 'credential-access',
        title: 'Valid credential or privileged access confirmed',
        description: line.trim(),
        severity: /Pwn3d!/i.test(line) ? 'critical' : 'high',
        evidence: line.trim(),
        metadata: { authResult: 'success' }
      });
    } else if (failed) {
      findings.push({
        category: 'credential-check',
        title: 'Credential attempt failed',
        description: line.trim(),
        severity: 'info',
        evidence: line.trim(),
        metadata: { authResult: 'failed' }
      });
    }
  }

  return findings;
}

function parseByTool(tool, rawText) {
  switch (tool) {
    case 'nmap':
      return parseNmap(rawText);
    case 'openvas':
      return parseOpenVas(rawText);
    case 'searchsploit':
      return parseSearchsploit(rawText);
    case 'linpeas':
      return parseLinpeas(rawText);
    case 'bloodhound':
      return parseBloodhound(rawText);
    case 'crackmapexec':
      return parseCrackMapExec(rawText);
    default:
      return [];
  }
}

function findingToVulnerability(finding) {
  if (!['vulnerability', 'exploit', 'privilege-escalation'].includes(finding.category)) {
    return null;
  }

  return {
    id: makeId('vuln'),
    scanId: finding.scanId,
    templateId: finding.cve || finding.tool,
    templateName: finding.title,
    severity: finding.severity,
    matched: finding.asset || '',
    host: finding.asset || '',
    type: finding.category,
    description: finding.description,
    reference: finding.cve ? [finding.cve] : [],
    tags: [finding.tool, finding.category],
    author: [finding.tool],
    extractedData: [finding.exploit].filter(Boolean),
    metadata: finding.metadata,
    timestamp: finding.createdAt
  };
}

export function importToolOutput({ scanId, toolName, rawText }) {
  const tool = normalizeToolName(toolName);

  if (!SUPPORTED_FRAMEWORK_TOOLS.includes(tool)) {
    throw new Error(`Unsupported tool: ${toolName}`);
  }

  if (!rawText || !rawText.trim()) {
    throw new Error('Tool output is empty');
  }

  const run = getFrameworkRunByScan(scanId);
  if (!run) {
    throw new Error('Framework run not found for scan');
  }

  const parsedFindings = parseByTool(tool, rawText);
  const normalizedFindings = parsedFindings.map((item) => normalizeFinding(scanId, tool, item));

  db.data.toolFindings = db.data.toolFindings.filter(
    (item) => !(item.scanId === scanId && item.tool === tool)
  );

  db.data.toolFindings.push(...normalizedFindings);

  const generatedVulns = normalizedFindings
    .map(findingToVulnerability)
    .filter(Boolean);

  db.data.vulnerabilities = db.data.vulnerabilities.filter((item) => {
    const sameScan = item.scanId === scanId;
    const ownedByTool = (item.tags || []).includes(tool) || (item.author || []).includes(tool);
    return !(sameScan && ownedByTool);
  });

  db.data.vulnerabilities.push(...generatedVulns);
  db.write();

  updateFrameworkToolStatus(scanId, tool, {
    status: 'imported',
    importedFindings: normalizedFindings.length,
    note: `Imported ${normalizedFindings.length} normalized findings`
  });

  logger.info(`Imported ${normalizedFindings.length} findings from ${tool} for scan ${scanId}`);

  return {
    tool,
    findingsImported: normalizedFindings.length,
    vulnerabilitiesGenerated: generatedVulns.length
  };
}

export function getToolFindingsByScan(scanId) {
  return db.data.toolFindings.filter((item) => item.scanId === scanId);
}

export function getFrameworkSummary(scanId) {
  const run = getFrameworkRunByScan(scanId);
  if (!run) return null;

  const findings = getToolFindingsByScan(scanId);
  const vulnerabilities = db.data.vulnerabilities.filter((item) => item.scanId === scanId);

  const findingsByTool = findings.reduce((acc, item) => {
    acc[item.tool] = (acc[item.tool] || 0) + 1;
    return acc;
  }, {});

  const severityBreakdown = vulnerabilities.reduce(
    (acc, vuln) => {
      const sev = categorizeSeverity(vuln.severity);
      acc[sev] = (acc[sev] || 0) + 1;
      return acc;
    },
    { critical: 0, high: 0, medium: 0, low: 0, info: 0, unknown: 0 }
  );

  return {
    scanId,
    status: run.status,
    tools: run.tools,
    toolStatus: run.toolStatus,
    findingCount: findings.length,
    vulnerabilityCount: vulnerabilities.length,
    findingsByTool,
    severityBreakdown,
    createdAt: run.createdAt,
    completedAt: run.completedAt
  };
}

export default {
  SUPPORTED_FRAMEWORK_TOOLS,
  normalizeToolName,
  createFrameworkAssessment,
  getFrameworkRunByScan,
  updateFrameworkToolStatus,
  importToolOutput,
  getToolFindingsByScan,
  getFrameworkSummary
};
