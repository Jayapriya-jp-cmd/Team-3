# Architecture & System Design Explanation
## Attack Path Discovery and Severity Assessment Framework

*For Viva Voce Presentation*

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architectural Pattern](#architectural-pattern)
3. [Component-Level Design](#component-level-design)
4. [Background Scanning Architecture](#background-scanning-architecture)
5. [Severity Assessment Methodology](#severity-assessment-methodology)
6. [Attack Path Discovery Conceptual Framework](#attack-path-discovery-conceptual-framework)
7. [Data Models](#data-models)
8. [Security Architecture](#security-architecture)
9. [Scalability Considerations](#scalability-considerations)

---

## System Overview

### Purpose
The Attack Path Discovery Framework automates vulnerability scanning, stores results persistently, and provides severity-based analytics for offensive security analysis.

### Key Stakeholders
- **Security Researchers:** Conduct vulnerability assessments
- **Penetration Testers:** Identify attack surfaces
- **Risk Managers:** Prioritize remediation based on severity
- **Developers:** Understand security posture

---

## Architectural Pattern

### MVC + Service Layer Pattern

The framework uses an enhanced MVC pattern with a dedicated service layer:

```
REQUEST → ROUTES → MIDDLEWARE → CONTROLLERS → SERVICES → DATA LAYER → RESPONSE
```

#### Why This Pattern?

1. **Separation of Concerns**
   - Routes: Handle URL mapping only
   - Middleware: Cross-cutting concerns (auth, validation)
   - Controllers: Request/response handling
   - Services: Business logic
   - Data Layer: Database operations

2. **Maintainability**
   - Easy to add new features
   - Simple to test individual components
   - Clear responsibility boundaries

3. **Reusability**
   - Services can be used by multiple controllers
   - Middleware can be composed
   - Shared utilities across application

4. **Scalability**
   - Horizontal scaling via services
   - Queue-based background tasks
   - Caching at service layer

### Layered Architecture

```
PRESENTATION LAYER
├── Routes
├── Controllers
└── Error Handlers

BUSINESS LOGIC LAYER
├── Auth Service
├── Nuclei Service
└── Scan Service

DATA ACCESS LAYER
├── LowDB Database
├── File System
└── Configuration

EXTERNAL INTEGRATIONS
├── Nuclei Scanner
└── File I/O
```

---

## Component-Level Design

### 1. Authentication Service (`authService.js`)

**Responsibility:** Manage user identity and access

**Key Functions:**

```javascript
// Password Security
async hashPassword(password)
// ├─ Uses bcryptjs with 10-round salt
// ├─ Prevents rainbow table attacks
// └─ Takes ~100ms per hash (intentional slowdown)

async comparePassword(password, hash)
// ├─ Time-constant comparison
// └─ Prevents timing attacks

// Token Management
function signToken(payload)
// ├─ Creates JWT with user claims
// ├─ Expires in 7 days by default
// └─ Signed with secret key

function verifyToken(token)
// ├─ Validates signature
// ├─ Checks expiration
// └─ Returns decoded payload or null

// User Management
async registerUser(email, password)
// ├─ Validates input format
// ├─ Checks email uniqueness
// ├─ Hashes password
// └─ Stores in LowDB

async loginUser(email, password)
// ├─ Finds user by email
// ├─ Compares passwords
// ├─ Issues JWT token
// └─ Returns user + token
```

**Security Measures:**
- Salted password hashing
- JWT expiration
- No password in responses
- Unique email constraints

---

### 2. Nuclei Service (`nucleiService.js`)

**Responsibility:** Execute vulnerability scans and parse results

**Key Functions:**

```javascript
function runNucleiScan(scanId, targetFile, outputFile)
// Returns: Promise
// 
// Process:
// 1. Verify target file exists
// 2. Update scan status → "running"
// 3. Spawn nuclei process with args:
//    - nuclei -list targets.txt
//    - -json -o output.json
//    - -es unknown,info (exclude severities)
//    - -rl 100 (rate limit)
//    - -timeout 30 (per-target timeout)
// 4. Handle stdout/stderr streams
// 5. Set timeout (1 hour default)
// 6. Update status on completion

function parseNucleiResults(outputFile, scanId)
// Returns: Array<Vulnerability>
// 
// Process:
// 1. Read JSON file line-by-line
// 2. Parse each Nuclei JSON object
// 3. Extract relevant fields:
//    - Template ID & Name
//    - Severity level
//    - Affected host/URL
//    - Description & references
//    - Tags & metadata
// 4. Categorize severity (critical → info)
// 5. Return structured vulnerability array

function updateScanStatus(scanId, status, additionalData)
// ├─ pending → running → completed/failed
// └─ Update with timestamps and errors

function storeVulnerabilities(vulnerabilities, scanId)
// ├─ Remove old results for scan
// ├─ Insert new vulnerabilities
// └─ Persist to LowDB
```

**How It Works:**

```
startScan() [HTTP Request]
    ↓
createScan() [Create record in DB]
    ↓
Return 202 Accepted
    ↓
[In Background]
runNucleiScan() [Spawn process]
    ├─ Validates target file
    ├─ Streams nuclei output
    ├─ Monitors progress
    ├─ Handles timeouts
    └─ Catches errors
        ↓
    parseNucleiResults() [Parse JSON]
        ├─ Reads line-by-line
        ├─ Extracts fields
        ├─ Categorizes severity
        └─ Returns array
            ↓
    storeVulnerabilities() [Save to DB]
        └─ Update scan record
            └─ updateScanStatus() → "completed"
```

---

### 3. Scan Service (`scanService.js`)

**Responsibility:** Manage scan lifecycle and query vulnerabilities

**Key Functions:**

```javascript
function createScan(scanData)
// ├─ Generate unique scanId
// ├─ Set initial status: "pending"
// ├─ Add timestamps
// └─ Store in LowDB

function getScanById(scanId)
// └─ Lookup scan record

function getScansByUser(userId, options)
// ├─ Filter scans by user
// ├─ Sort by creation date (newest first)
// └─ Apply pagination limit

function getVulnerabilitiesByScan(scanId, filterOptions)
// ├─ Query all vulns for scan
// ├─ Optional severity filter
// ├─ Sort by severity (critical first)
// └─ Return array

function getVulnerabilitiesBySeverity(userId, severity, scanId)
// ├─ Find user's scans
// ├─ Query vulns with matching severity
// ├─ Optional per-scan filter
// └─ Return filtered array

function generateScanSummary(scanId)
// ├─ Get scan metadata
// ├─ Get all vulnerabilities
// ├─ Calculate severity breakdown
// ├─ Compute duration
// └─ Return comprehensive summary

function generateSeverityBreakdown(vulnerabilities)
// ├─ Count by severity level
// ├─ Calculate percentages
// └─ Return statistics
```

**Data Query Patterns:**

```
User wants to see:             Query Used:
├─ All their scans             getScansByUser(userId)
├─ Specific scan details       getScanById(scanId) + auth check
├─ Vulnerability count         getVulnerabilitiesByScan(scanId).length
├─ Only critical vulns         getVulnerabilitiesBySeverity(userId, 'critical')
├─ Critical in scan X          getVulnerabilitiesByScan(scanId, {severity: 'critical'})
├─ Progress statistics        generateScanSummary(scanId)
└─ Severity breakdown         generateSeverityBreakdown(vulnArray)
```

---

## Background Scanning Architecture

### Problem: Nuclei Scans Are Long-Running

Nuclei scans can take 5-30 minutes depending on target count and network speed.

### Solution: Asynchronous Background Processing

```
HTTP Request
    │
    ├─ Validate input
    ├─ Create scan record
    │
    └─ Send 202 Accepted
       {scanId, status: "pending"}
    
[Return to client immediately]

[Background Process]
runScanBackgroundTask(scanId)
    │
    ├─ Execute nuclei (async)
    │
    ├─ Parse results (as available)
    │
    ├─ Store in database
    │
    └─ Update scan: status "completed"

[Client polls /scan/status/{scanId}]
    │
    ├─ Status: pending → Client: "Waiting..."
    ├─ Status: running → Client: "Scanning..."
    ├─ Status: completed → Client: "Show results"
    └─ Status: failed → Client: "Show error"
```

### Implementation Details

**File:** `src/controllers/scanController.js`

```javascript
// Main endpoint handler
async function startScan(req, res) {
  // 1. Validate and create scan
  
  // 2. Send response immediately (202)
  res.status(202).json({...});
  
  // 3. Start background task (don't await)
  runScanBackgroundTask(scanId).catch(error => {
    logger.error(`Background error: ${error.message}`);
  });
}

// Background task
async function runScanBackgroundTask(scanId, targetFile) {
  try {
    // 1. Run nuclei (awaited, can take 10+ minutes)
    await runNucleiScan(scanId, targetFile, outputFile);
    
    // 2. Parse results
    const vulnerabilities = parseNucleiResults(outputFile, scanId);
    
    // 3. Store in database
    storeVulnerabilities(vulnerabilities, scanId);
    
    // 4. Update scan status
    updateScan(scanId, {status: 'completed', completedAt: now});
    
  } catch (error) {
    updateScan(scanId, {status: 'failed', error: error.message});
  }
}
```

**Benefits:**

1. **Non-blocking API**
   - Returns immediately with scanId
   - Client doesn't wait for scan to complete
   - Server resources freed for other requests

2. **Async Execution**
   - Nuclei runs independently
   - Process can be killed without affecting API
   - Multiple scans can run in parallel

3. **Status Polling**
   - Client polls `/scan/status/{scanId}`
   - Updates UI in real-time
   - No long-lived HTTP connections

4. **Error Isolation**
   - Scan failures don't crash API
   - Error logged and stored
   - Client notified on next poll

---

## Severity Assessment Methodology

### Severity Levels (Nuclei Standard)

```
CRITICAL (CVSS 9.0-10.0)
├─ Remote Code Execution (RCE)
├─ SQL Injection with data exfiltration
├─ Authentication bypass in critical systems
└─ Privilege escalation exploits

HIGH (CVSS 7.0-8.9)
├─ SQL Injection without authentication
├─ Cross-Site Scripting (XSS) persistent
├─ Path traversal with sensitive data access
└─ Weak encryption implementations

MEDIUM (CVSS 4.0-6.9)
├─ Cross-Site Scripting (XSS) reflected
├─ Information disclosure
├─ Weak password policies
└─ Missing security headers

LOW (CVSS 0.1-3.9)
├─ Outdated library versions
├─ Missing non-critical patches
├─ Weak configuration
└─ Best practice violations

INFO (CVSS 0.0)
├─ Service version fingerprinting
├─ Non-exploitable findings
└─ Audit/compliance notes
```

### Assignment Logic

**File:** `src/utils/helpers.js`

```javascript
function categorizeSeverity(severity) {
  const normalized = severity?.toLowerCase().trim();
  
  // Nuclei returns: critical, high, medium, low, info, unknown
  const validSeverities = ['critical', 'high', 'medium', 'low', 'info', 'unknown'];
  
  return validSeverities.includes(normalized) ? normalized : 'unknown';
}

function getSeverityScore(severity) {
  // Used for sorting and prioritization
  return {
    'critical': 5,
    'high': 4,
    'medium': 3,
    'low': 2,
    'info': 1,
    'unknown': 0
  }[severity.toLowerCase()] || 0;
}
```

### Breakdown Calculation

**File:** `src/utils/helpers.js`

```javascript
function generateSeverityBreakdown(vulnerabilities) {
  const breakdown = {
    critical: {count: 0, percentage: 0},
    high: {count: 0, percentage: 0},
    medium: {count: 0, percentage: 0},
    low: {count: 0, percentage: 0},
    info: {count: 0, percentage: 0},
    unknown: {count: 0, percentage: 0},
    total: vulnerabilities.length
  };

  // Count by severity
  vulnerabilities.forEach(vuln => {
    const sev = categorizeSeverity(vuln.severity);
    if (breakdown[sev]) breakdown[sev].count++;
  });

  // Calculate percentages
  if (breakdown.total > 0) {
    Object.keys(breakdown).forEach(key => {
      if (key !== 'total') {
        breakdown[key].percentage = Math.round(
          (breakdown[key].count / breakdown.total) * 100
        );
      }
    });
  }

  return breakdown;
}
```

### Example Breakdown

```json
{
  "total": 50,
  "critical": { "count": 2, "percentage": 4 },
  "high": { "count": 8, "percentage": 16 },
  "medium": { "count": 15, "percentage": 30 },
  "low": { "count": 20, "percentage": 40 },
  "info": { "count": 5, "percentage": 10 },
  "unknown": { "count": 0, "percentage": 0 }
}
```

---

## Attack Path Discovery Conceptual Framework

### Overview

Attack Path Discovery identifies chains of vulnerabilities that attackers could exploit sequentially to compromise a system.

### Three-Phase Approach

#### Phase 1: Vulnerability Collection (CURRENT)
```
┌─────────────────────┐
│  Nuclei Scanner     │
│                     │
│ ┌─────────────────┐ │
│ │ Scans targets   │ │
│ │ Finds vulns     │ │
│ │ Tags each one   │ │
│ └────────┬────────┘ │
└─────────┬────────────┘
          │
          ▼
┌──────────────────────────┐
│ Vulnerability Database   │
│                          │
│ Vuln-001: XXE in /api    │
│ Vuln-002: SQL Injection  │
│ Vuln-003: Weak Auth      │
│ Vuln-004: RCE in upload  │
└──────────────────────────┘
```

#### Phase 2: Correlation & Path Discovery (FUTURE)
```
┌──────────────────────────┐
│ Correlation Engine       │
│                          │
│ Link vulns that:         │
│ ├─ Affect same target    │
│ ├─ Chain logically       │
│ └─ Enable escalation     │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│ Attack Graph             │
│                          │
│ User Without Auth        │
│    ↓                     │
│ SQL Injection            │ (Vuln-002)
│ Extract creds            │
│    ↓                     │
│ Weak Password            │ (Vuln-003)
│ Escalate privilege       │
│    ↓                     │
│ File Upload RCE          │ (Vuln-004)
│ Execute commands         │
│    ↓                     │
│ System Compromise        │
└──────────────────────────┘
```

#### Phase 3: Risk Assessment & Reporting
```
┌──────────────────────────┐
│ Risk Calculation         │
│                          │
│ Attack Path Score:       │
│ ├─ Vuln count: 4         │
│ ├─ Max severity: Critical│
│ ├─ Exploitability: High  │
│ ├─ Business impact: High │
│ └─ Risk Score: 95/100    │
└────────────────┬─────────┘
                 │
                 ▼
┌──────────────────────────┐
│ Remediation Plan         │
│                          │
│ 1. Fix RCE (Vuln-004)    │
│    Priority: IMMEDIATE   │
│ 2. Fix SQL Injection     │
│    Priority: HIGH        │
│ 3. Implement Auth        │
│    Priority: HIGH        │
│ 4. Enforce Passwords     │
│    Priority: MEDIUM      │
└──────────────────────────┘
```

### Conceptual Algorithm (for future implementation)

```
FUNCTION findAttackPaths(vulnerabilities):
  paths = []
  
  FOR EACH vulnerability AS start_point:
    path = [start_point]
    
    FOR EACH other_vulnerability:
      IF canChain(path[-1], other):
        IF not_already_in_path(other, path):
          path.append(other)
          
          IF reaches_objective(path):
            paths.append(path)
            continue_searching(path)
          
          IF severity_increases(path[-2], path[-1]):
            continue_searching(path)
  
  RETURN rank_paths_by_risk(paths)


FUNCTION canChain(vuln1, vuln2):
  RETURN (
    vuln2.affected_host == vuln1.affected_host AND
    vuln2.requires_access <= vuln1.access_provided AND
    vuln2.severity >= vuln1.severity // escalates attack
  )


FUNCTION reaches_objective(path):
  RETURN path[-1].allows_rce OR 
         path[-1].allows_data_exfil OR
         path[-1].allows_privilege_escalation
```

### Benefits of Attack Path Discovery

1. **Realistic Risk Assessment**
   - Not just individual vuln severity
   - Considers exploitability combined
   - Reflects actual attacker behavior

2. **Prioritization**
   - Focus on fixing critical chains first
   - Break attack paths by fixing key vulns
   - Reduce overall risk efficiently

3. **Root Cause Analysis**
   - Identifies systemic issues
   - Shows configuration flaws
   - Helps prevent future similar vulns

---

## Data Models

### User Document

```json
{
  "id": "user-1705318200000-a1b2c3d4",
  "email": "researcher@example.com",
  "password": "$2a$10$... [bcryptjs hash]",
  "role": "user",
  "createdAt": "2024-01-15T10:30:00.000Z"
}
```

**Fields:**
- `id`: Unique identifier (timestamp + random)
- `email`: User's email (unique key)
- `password`: Bcryptjs hashed password (salted)
- `role`: Authorization level (admin | user)
- `createdAt`: Account creation timestamp

**Indexes (for optimization):**
- `email` (unique)
- `role`

---

### Scan Document

```json
{
  "id": "scan-1705318200000-f5g6h7i8",
  "userId": "user-1705318200000-a1b2c3d4",
  "targetName": "Production Servers",
  "targetFile": "./uploads/scan-xxx.txt",
  "targetCount": 4,
  "status": "completed",
  "createdAt": "2024-01-15T10:30:00.000Z",
  "startedAt": "2024-01-15T10:31:00.000Z",
  "completedAt": "2024-01-15T11:45:00.000Z",
  "outputFile": "./output/scan-xxx.json",
  "vulnerabilities": 23,
  "severityBreakdown": {...},
  "error": null
}
```

**Status Lifecycle:**
```
pending → running → completed
              ↓
             failed
              ↓
           terminated
```

**Indexes:**
- `userId` (foreign key)
- `status` (for filtering)
- `createdAt` (for sorting)

---

### Vulnerability Document

```json
{
  "id": "scan-1705318200000-f5g6h7i8-0",
  "scanId": "scan-1705318200000-f5g6h7i8",
  "templateId": "http-response-disclosure",
  "templateName": "HTTP Response Disclosure",
  "severity": "medium",
  "host": "https://example.com:443",
  "type": "http",
  "description": "The application exposes sensitive information in HTTP response headers",
  "reference": [
    "https://example.com",
    "https://owasp.org/..."
  ],
  "tags": ["exposure", "http"],
  "author": ["geeknik"],
  "metadata": {
    "max_request": 1,
    "shodan-query": "..."
  },
  "extractedData": [],
  "timestamp": "2024-01-15T10:35:00.000Z"
}
```

**Indexes:**
- `scanId` (foreign key)
- `severity` (filter)
- `host` (for attack path discovery)

---

## Security Architecture

### Authentication Flow

```
┌──────────────┐
│   Client     │
└──────┬───────┘
       │
       │ 1. POST /auth/login
       │    {email, password}
       ▼
┌──────────────────────────┐
│ Auth Controller          │
│ - Validate input         │
└──────┬───────────────────┘
       │
       ▼
┌──────────────────────────┐
│ Auth Service             │
│ - Find user by email     │
│ - Compare password hash  │
│ - Sign JWT token        │
└──────┬───────────────────┘
       │
       │ 2. Return {user, token}
       ▼
┌──────────────┐
│   Client     │
│ Stores token │
└──────┬───────┘
       │
       │ 3. GET /scan/history
       │    Authorization: Bearer {token}
       ▼
┌──────────────────────────┐
│ Auth Middleware          │
│ - Extract token          │
│ - Verify JWT signature   │
│ - Check expiration       │
│ - Attach user to request │
└──────┬───────────────────┘
       │ ✓ Token valid
       ▼
┌──────────────────────────┐
│ Scan Controller          │
│ - Access req.user        │
│ - Query user's scans     │
└──────┬───────────────────┘
       │
       │ 4. Return results
       ▼
┌──────────────┐
│   Client     │
└──────────────┘
```

### Authorization Layers

```
Layer 1: Route Protection
├─ Public: /auth/register, /auth/login, /health
└─ Protected: /scan, /bug (require JWT)

Layer 2: Ownership Verification
├─ Can only see own scans (unless admin)
├─ Can only modify own data
└─ Admin can access everything

Layer 3: Role-Based Access
├─ Admin endpoints protected by adminMiddleware
├─ User can't access admin functions
└─ Future: Fine-grained permissions

Layer 4: Input Validation
├─ Email format validation
├─ File type & size checks
├─ Target format validation
└─ SQL injection prevention (via parameterized queries)
```

### Password Security

```
Hashing Process (Registration):
┌──────────────┐
│  Plain Pwd   │
│ "SecurePass" │
└──────┬───────┘
       │
       ▼
┌──────────────────────┐
│ bcryptjs.hash()      │
│ - Generate salt      │
│ - 10 hash iterations │
│ - Takes ~100ms       │
└──────┬───────────────┘
       │
       ▼
┌─────────────────────────────────────────┐
│ Hashed: $2a$10$NiUPppq... [60 chars]   │
│ (different every time due to random salt)│
└─────────────────────────────────────────┘

Verification Process (Login):
┌──────────────┐
│  Login Pwd   │
│ "SecurePass" │
└──────┬───────┘
       │
       ▼
┌──────────────────────────┐
│ bcryptjs.compare()       │
│ - Extract salt from hash │
│ - Hash input with salt   │
│ - Compare byte-by-byte   │
└──────┬───────────────────┘
       │
       ├─ Match → Issue JWT
       │
       └─ No Match → Return 401
```

---

## Scalability Considerations

### Current Architecture Limits

**LowDB Limitations:**
- Single file database
- ~10MB file size practical limit
- Not suitable for >10,000 records
- No concurrent write safety

**Process Limitations:**
- Single Nuclei process per scan
- One request handler per scan
- Blocking file I/O on large scans

### Scaling Strategy (for Future)

#### 1. Database Scaling
```
LowDB (Development)
    ↓ (when reaching 10k records)
PostgreSQL (Production)
    ├─ ACID compliance
    ├─ Concurrent writes
    ├─ Full-text search
    ├─ Advanced queries
    └─ Replication & backups
```

#### 2. Processing Scaling
```
Current: Single Nuclei process
    ↓
Distributed: Queue-based scanning
    ├─ Message queue (Redis, RabbitMQ)
    ├─ Multiple scan workers
    ├─ Horizontal scaling
    └─ Load balancing
```

#### 3. Caching Strategy
```
High-frequency queries:
├─ User scans → Redis cache (1 hour TTL)
├─ Severity breakdown → In-memory cache
├─ Vulnerability list → Paginated queries
└─ User sessions → Redis-based sessions
```

#### 4. API Performance
```
Optimization Progression:
├─ Pagination (limit=10, offset=0)
├─ Database indexes (userId, severity)
├─ Result caching (1-hour TTL)
├─ GraphQL (alternative to REST)
└─ API versioning for backwards compatibility
```

### Example Scaling Timeline

```
Phase 1 (Current): < 100 users, < 1000 scans
├─ LowDB sufficient
├─ Single server
└─ Manual backups

Phase 2: 100-1000 users, 1000-10,000 scans
├─ Migrate to PostgreSQL
├─ Add Redis cache
├─ Implement pagination
└─ Automated backups

Phase 3: 1000+ users, 10,000+ scans
├─ Microservices architecture
├─ Distributed scanning
├─ Load balancing
├─ Multi-region deployment
└─ Advanced monitoring/alerting
```

---

## Conclusion

The Attack Path Discovery Framework provides a solid foundation for automated vulnerability assessment with:

1. **Security:** JWT auth, bcryptjs hashing, input validation, user isolation
2. **Scalability:** Service-based architecture, background tasks, queryable data
3. **Maintainability:** Clear separation of concerns, logging, error handling
4. **Extensibility:** Framework for attack path discovery, integration points

Future enhancements will add attack path correlation, risk scoring, and enterprise-grade scalability.

---

**Document Version:** 1.0  
**Created:** January 2024  
**For:** Final-Year Cybersecurity Project Viva
