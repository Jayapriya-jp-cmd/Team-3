# API Routes — Attack Path Discovery and Severity Assessment Framework

Base URL: `http://<host>:<port>` (e.g. `http://172.19.229.71:3000`)

Notes:
- Protected endpoints require header `Authorization: Bearer <token>`
- File uploads use `multipart/form-data` with `targetFile` field (or `outputFile` for framework tool imports)

---

## Authentication

### POST /auth/register
- Auth: none
- Body (application/json):
  {
    "email": "user@example.com",
    "password": "securePassword123"
  }
- Success (201):
  {
    "success": true,
    "message": "User registered successfully",
    "user": { "id": "user-...", "email": "user@example.com", "role": "user", "createdAt": "..." }
  }

### POST /auth/login
- Auth: none
- Body (application/json):
  {
    "email": "user@example.com",
    "password": "securePassword123"
  }
- Success (200):
  {
    "success": true,
    "message": "Login successful",
    "user": { ... },
    "token": "<jwt_token>"
  }
- Client should save `token` and send `Authorization: Bearer <token>` on protected routes.

### GET /auth/me
- Auth: required
- Returns current user profile (200):
  { "success": true, "user": { "id": "...", "email": "...", "role": "..." } }

### GET /auth/users
- Auth: required (admin)
- Returns list of users (200):
  { "success": true, "count": N, "users": [ {id,email,role,createdAt}, ... ] }

---

## Scans

### POST /scan
- Auth: required
- Content-Type: `multipart/form-data`
- Form fields:
  - `targetName` (text) — friendly name
  - `targetFile` (file) — line-separated targets (.txt)
- Response (202 Accepted):
  {
    "success": true,
    "message": "Scan initiated",
    "scanId": "scan-...",
    "status": "pending",
    "targetCount": 3
  }

Notes: server starts background Nuclei scan; client should poll `/scan/status/{scanId}`.

### GET /scan/status/{scanId}
- Auth: required
- Returns scan status (200):
  {
    "success": true,
    "scanId": "...",
    "status": "pending|running|completed|failed|terminated",
    "createdAt": "...",
    "startedAt": "...",
    "completedAt": "...",
    "error": null
  }

### GET /scan/info/{scanId}
- Auth: required
- Returns full scan information and vulnerabilities (200):
  {
    "success": true,
    "scanInfo": {
      "scanId": "...",
      "targetName": "...",
      "targetCount": N,
      "status": "completed",
      "totalVulnerabilities": M,
      "severityBreakdown": { "critical": {...}, "high": {...}, ... },
      "vulnerabilities": [ { id, scanId, templateId, templateName, severity, host, description, ... }, ... ]
    }
  }

### GET /scan/history?limit=10
- Auth: required
- Returns listing of user's scans (200):
  { "success": true, "count": N, "scans": [ { id, targetName, targetCount, status, createdAt, completedAt, totalVulnerabilities }, ... ] }

### DELETE /scan/{scanId}
- Auth: required (owner or admin)
- Deletes scan metadata and associated vulnerabilities (200):
  { "success": true, "message": "Scan deleted" }

---

## Vulnerabilities (Bug Endpoints)

Query param: `?scanId={scanId}` optional to filter by a specific scan.

### GET /bug/info
- Auth: required
- Returns all findings (200):
  { "success": true, "count": X, "vulnerabilities": [ { id, scanId, templateId, templateName, severity, host, description }, ... ] }

### GET /bug/critical
- Auth: required
- Returns only `critical` severity findings (200)

### GET /bug/high
- Auth: required
- Returns only `high` severity findings (200)

### GET /bug/medium
- Auth: required
- Returns only `medium` severity findings (200)

### GET /bug/low
- Auth: required
- Returns only `low` severity findings (200)

### GET /bug/info-level
- Auth: required
- Returns only informational findings (info) (200)

Each response follows the same structure as `/bug/info` but filtered by severity.

---

## Framework (Multi-Tool Attack Path Discovery)

Supported tools:
- `nmap`
- `openvas`
- `searchsploit`
- `linpeas`
- `bloodhound`
- `crackmapexec`

### POST /framework/start
- Auth: required
- Content-Type: `multipart/form-data`
- Form fields:
  - `targetName` (text)
  - `tools` (text, comma-separated) e.g. `nmap,openvas,bloodhound`
  - `targetFile` (file) line-separated targets
- Response (202):
  {
    "success": true,
    "scanId": "scan-...",
    "runId": "fwrun-...",
    "tools": ["nmap", "openvas", "bloodhound"]
  }

### POST /framework/{scanId}/import/{tool}
- Auth: required
- Content-Type: `multipart/form-data`
- Form fields:
  - `outputFile` (file) raw exported output from the tool
- Response (200):
  {
    "success": true,
    "tool": "openvas",
    "findingsImported": 24,
    "vulnerabilitiesGenerated": 16
  }

### POST /framework/{scanId}/graph/build
- Auth: required
- Body (application/json), optional:
  {
    "crownJewels": ["asset:dc01.corp.local"],
    "maxDepth": 7,
    "topK": 10
  }
- Response (200):
  {
    "success": true,
    "graph": { "nodes": 82, "edges": 143, "crownJewels": 2 },
    "paths": { "count": 10, "topScore": 31 }
  }

### GET /framework/{scanId}/summary
- Auth: required
- Response includes tool import status, finding count, and severity breakdown.

### GET /framework/{scanId}/graph
- Auth: required
- Returns full graph payload (`nodes`, `edges`, `crownJewels`).

### GET /framework/{scanId}/paths
- Auth: required
- Returns prioritized attack paths sorted by score.

---

## Health & Misc

### GET /health
- Auth: none
- Simple health check (200):
  { "success": true, "message": "Attack Path Discovery and Severity Assessment Framework" }

### GET /health/ready
- Auth: none
- Readiness check — verifies DB/init (200):
  { "success": true, "ready": true }

### GET /
- Auth: none
- API root info (200): lists available endpoints and links.

---

## Error Responses

- Common error format (4xx/5xx):
  {
    "success": false,
    "message": "Description of error",
    "details": { ... } // optional
  }

- Authentication errors: 401 with message `Unauthorized` or `Token expired`.
- Validation errors: 400 with field-specific messages.

---

## Notes & Best Practices

- Poll `/scan/status/{scanId}` after starting a scan; use exponential backoff for long scans.
- `templateId` is extracted from Nuclei JSONL output; if a template path is returned, the filename (without `.yaml`) is used.
- Keep `NUCLEI_PATH` in `.env` accurate and ensure Nuclei version supports `-jsonl` (Nuclei v3+).

---

