/**
 * Attack Graph Service
 * Builds attack graph and calculates top attack paths.
 */

import { randomBytes } from 'crypto';
import db from '../config/database.js';
import logger from '../config/logger.js';
import { formatDate, getSeverityScore } from '../utils/helpers.js';
import { getToolFindingsByScan } from './frameworkService.js';

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${randomBytes(6).toString('hex')}`;
}

function nodeId(type, value) {
  return `${type}:${value}`;
}

function ensureNode(map, type, value, payload = {}) {
  if (!value) return null;
  const id = nodeId(type, value);
  if (!map.has(id)) {
    map.set(id, {
      id,
      type,
      label: value,
      ...payload
    });
  }
  return id;
}

function addEdge(edges, from, to, type, score = 1, metadata = {}) {
  if (!from || !to) return;
  edges.push({
    id: makeId('edge'),
    from,
    to,
    type,
    score,
    metadata
  });
}

function pathScore(path, nodeMap, edgeMap) {
  let score = 0;

  for (const nodeIdValue of path) {
    const node = nodeMap.get(nodeIdValue);
    if (node?.severity) {
      score += getSeverityScore(node.severity);
    }
  }

  for (let i = 0; i < path.length - 1; i += 1) {
    const key = `${path[i]}=>${path[i + 1]}`;
    const edge = edgeMap.get(key);
    if (edge) score += edge.score || 1;
  }

  return score;
}

function findAllPaths(adjacency, source, targets, maxDepth = 6) {
  const paths = [];

  function dfs(current, visited, route) {
    if (route.length > maxDepth) return;

    if (targets.has(current)) {
      paths.push([...route]);
      return;
    }

    const next = adjacency.get(current) || [];
    for (const node of next) {
      if (visited.has(node)) continue;
      visited.add(node);
      route.push(node);
      dfs(node, visited, route);
      route.pop();
      visited.delete(node);
    }
  }

  dfs(source, new Set([source]), [source]);
  return paths;
}

export function buildAttackGraph(scanId, options = {}) {
  const vulnerabilities = db.data.vulnerabilities.filter((item) => item.scanId === scanId);
  const findings = getToolFindingsByScan(scanId);

  const nodes = new Map();
  const edges = [];

  const attackerNode = ensureNode(nodes, 'actor', 'external-attacker', {
    role: 'entry'
  });

  for (const finding of findings) {
    const asset = ensureNode(nodes, 'asset', finding.asset, { tool: finding.tool });
    const sourceAsset = ensureNode(nodes, 'asset', finding.sourceAsset, { tool: finding.tool });
    const targetAsset = ensureNode(nodes, 'asset', finding.targetAsset, { tool: finding.tool });
    const identity = ensureNode(nodes, 'identity', finding.identity, { tool: finding.tool });

    if (asset) {
      addEdge(edges, attackerNode, asset, 'network-reachability', 1, { tool: finding.tool });
    }

    if (finding.category === 'service' && asset && finding.service) {
      const serviceNode = ensureNode(nodes, 'service', `${finding.asset}:${finding.port || 'unknown'} ${finding.service}`, {
        tool: finding.tool,
        port: finding.port || null
      });
      addEdge(edges, asset, serviceNode, 'exposes-service', 1, { port: finding.port, tool: finding.tool });
    }

    if (finding.category === 'identity-path' && sourceAsset && targetAsset) {
      addEdge(edges, sourceAsset, targetAsset, 'ad-relationship', 4, { tool: finding.tool });
    }

    if (finding.category === 'credential-access' && identity && asset) {
      addEdge(edges, identity, asset, 'credential-access', 5, { tool: finding.tool });
      addEdge(edges, attackerNode, identity, 'identity-compromise', 4, { tool: finding.tool });
    }

    if (finding.category === 'privilege-escalation' && asset) {
      const peNode = ensureNode(nodes, 'privilege', `privesc:${finding.id}`, {
        severity: finding.severity,
        title: finding.title
      });
      addEdge(edges, asset, peNode, 'local-privesc', 5, { tool: finding.tool });
      addEdge(edges, peNode, asset, 'elevated-access', 5, { tool: finding.tool });
    }
  }

  for (const vuln of vulnerabilities) {
    const asset = ensureNode(nodes, 'asset', vuln.host || vuln.matched || null);
    const vulnNode = ensureNode(nodes, 'vulnerability', vuln.id, {
      severity: vuln.severity,
      title: vuln.templateName,
      cve: (vuln.reference || []).find((item) => /^CVE-/i.test(item)) || null
    });

    if (asset && vulnNode) {
      addEdge(edges, asset, vulnNode, 'has-vulnerability', getSeverityScore(vuln.severity) + 1, {
        severity: vuln.severity
      });
      addEdge(edges, attackerNode, asset, 'network-reachability', 1, {});
    }
  }

  const crownJewels = new Set(options.crownJewels || []);

  if (!crownJewels.size) {
    for (const node of nodes.values()) {
      if (node.type === 'asset' && /dc|domain|admin|prod|database|db/i.test(node.label)) {
        crownJewels.add(node.id);
      }
    }
  }

  if (!crownJewels.size) {
    for (const node of nodes.values()) {
      if (node.type === 'vulnerability' && getSeverityScore(node.severity) >= 4) {
        crownJewels.add(node.id);
      }
    }
  }

  const graph = {
    id: makeId('graph'),
    scanId,
    nodes: Array.from(nodes.values()),
    edges,
    crownJewels: Array.from(crownJewels),
    generatedAt: formatDate()
  };

  db.data.attackGraphs = db.data.attackGraphs.filter((item) => item.scanId !== scanId);
  db.data.attackGraphs.push(graph);
  db.write();

  logger.info(`Attack graph built for scan ${scanId}: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
  return graph;
}

export function computeTopAttackPaths(scanId, options = {}) {
  const graph = db.data.attackGraphs.find((item) => item.scanId === scanId);
  if (!graph) {
    throw new Error('Attack graph not found. Build graph first.');
  }

  const nodeMap = new Map(graph.nodes.map((node) => [node.id, node]));
  const adjacency = new Map();
  const edgeMap = new Map();

  for (const edge of graph.edges) {
    if (!adjacency.has(edge.from)) adjacency.set(edge.from, []);
    adjacency.get(edge.from).push(edge.to);
    edgeMap.set(`${edge.from}=>${edge.to}`, edge);
  }

  const targetSet = new Set(graph.crownJewels);
  const source = 'actor:external-attacker';

  const discoveredPaths = findAllPaths(adjacency, source, targetSet, options.maxDepth || 7);

  const scored = discoveredPaths.map((nodesInPath) => ({
    id: makeId('path'),
    scanId,
    nodes: nodesInPath,
    hops: Math.max(0, nodesInPath.length - 1),
    score: pathScore(nodesInPath, nodeMap, edgeMap),
    generatedAt: formatDate()
  }));

  scored.sort((a, b) => b.score - a.score || a.hops - b.hops);
  const topK = scored.slice(0, options.topK || 10);

  db.data.attackPaths = db.data.attackPaths.filter((item) => item.scanId !== scanId);
  db.data.attackPaths.push(...topK);
  db.write();

  logger.info(`Computed ${topK.length} attack paths for scan ${scanId}`);
  return topK;
}

export function getAttackGraph(scanId) {
  return db.data.attackGraphs.find((item) => item.scanId === scanId) || null;
}

export function getAttackPaths(scanId) {
  return db.data.attackPaths
    .filter((item) => item.scanId === scanId)
    .sort((a, b) => b.score - a.score || a.hops - b.hops);
}

export default {
  buildAttackGraph,
  computeTopAttackPaths,
  getAttackGraph,
  getAttackPaths
};
