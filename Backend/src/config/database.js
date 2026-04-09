/**
 * Database Configuration and Initialization
 * Using LowDB for JSON-based data storage
 */

import { JSONFile, Low } from 'lowdb';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, mkdirSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Database file path
const dbPath = join(__dirname, '../../db/db.json');
const dbDir = dirname(dbPath);

// Ensure db directory exists
if (!existsSync(dbDir)) {
  mkdirSync(dbDir, { recursive: true });
}

// Define default database structure
const defaultData = {
  users: [
    {
      id: 'karthithehacker',
      email: 'ceo@cappriciosec.com',
      password: '$2a$10$yq7J6QH1B4cpnEyL8gJn1eD1m.2fppF3K2kL.n0GQ1k1.yN1e3Ube', // password: admin123
      createdAt: new Date().toISOString(),
      role: 'admin'
    },
    {
      id: 'cappriciosec',
      email: 'university@cappriciosec.com',
      password: '$2a$10$yq7J6QH1B4cpnEyL8gJn1eD1m.2fppF3K2kL.n0GQ1k1.yN1e3Ube', // password: admin123
      createdAt: new Date().toISOString(),
      role: 'user'
    }
  ],
  scans: [],
  vulnerabilities: [],
  toolFindings: [],
  attackGraphs: [],
  attackPaths: [],
  frameworkRuns: []
};

// Create database adapter
const adapter = new JSONFile(dbPath);
const db = new Low(adapter);

/**
 * Initialize database
 * @returns {Promise<Object>} Database instance
 */
export async function initializeDatabase() {
  try {
    await db.read();

    // Set default data if empty
    if (!db.data) {
      db.data = defaultData;
      await db.write();
      console.log('✓ Database initialized with default data');
    }

    // Ensure required collections exist
    if (!db.data.users) db.data.users = [];
    if (!db.data.scans) db.data.scans = [];
    if (!db.data.vulnerabilities) db.data.vulnerabilities = [];
    if (!db.data.toolFindings) db.data.toolFindings = [];
    if (!db.data.attackGraphs) db.data.attackGraphs = [];
    if (!db.data.attackPaths) db.data.attackPaths = [];
    if (!db.data.frameworkRuns) db.data.frameworkRuns = [];

    return db;
  } catch (error) {
    console.error('✗ Database initialization error:', error.message);
    throw error;
  }
}

export default db;
