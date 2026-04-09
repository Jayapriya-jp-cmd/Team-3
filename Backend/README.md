# Attack Path Discovery and Severity Assessment Framework

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Features](#features)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [Installation & Setup](#installation--setup)
7. [API Documentation](#api-documentation)
8. [Example Requests & Responses](#example-requests--responses)
9. [Configuration](#configuration)
10. [Security Considerations](#security-considerations)
11. [Future Scope](#future-scope)
12. [Troubleshooting](#troubleshooting)

---

## 🎯 Project Overview

**Attack Path Discovery and Severity Assessment Framework** is a comprehensive cybersecurity analysis tool designed for offensive security researchers and penetration testers. It automates vulnerability scanning using Nuclei, tracks scan results, and provides severity-based vulnerability analytics.

**Key Purpose:**
- Automate continuous vulnerability scanning across multiple targets
- Identify and categorize vulnerabilities by severity
- Provide attack surface insights for security assessments
- Track vulnerability trends and scan history
- Enable efficient remediation prioritization

**Technology Stack:**
- **Backend:** Node.js with Express.js
- **Database:** LowDB (JSON-based)
- **Scanner:** Nuclei (OWASP sponsored vulnerability scanner)
- **Authentication:** JWT with bcryptjs password hashing
- **File Upload:** Multer
- **Logging:** Winston

---

## 🎓 Problem Statement

### Challenges in Current Vulnerability Management:

1. **Fragmented Scanning:** Multiple tools requiring separate configuration and execution
2. **Manual Result Processing:** No centralized storage or analysis of scan results
3. **Severity Ambiguity:** Difficulty in filtering and prioritizing vulnerabilities
4. **Lack of Audit Trail:** No historical tracking of scan results and trends
5. **Access Control:** Individual scanners lack proper authentication mechanisms
6. **Attack Path Visibility:** No correlation of vulnerabilities to identify potential attack chains

### Solution:

This framework provides:
- ✅ Unified interface for target management and scanning
- ✅ Centralized vulnerability database with persistent storage
- ✅ Severity-based filtering and analytics
- ✅ Complete audit trail with timestamps
- ✅ JWT-based access control
- ✅ Foundation for attack path discovery through vulnerability correlation

---

## ✨ Features

### Authentication & Authorization
- User registration with email and password
- JWT-based stateless authentication (7-day expiry)
- Role-based access control (admin, user)
- Bcryptjs password hashing (10-round salt)
- Secure token verification middleware

### Scan Management
- **Target Upload:** Accept .txt files with domain/IP targets
- **Scan Orchestration:** Background task execution without blocking API
- **Status Tracking:** Real-time scan status (pending → running → completed/failed)
- **Scan History:** Complete audit trail with timestamps
- **Scan Deletion:** Secure removal of scan records and results

### Vulnerability Analysis
- **Multi-Severity Filtering:**
  - Critical (CVSS 9.0-10.0)
  - High (CVSS 7.0-8.9)
  - Medium (CVSS 4.0-6.9)
  - Low (CVSS 0.1-3.9)
  - Info/Note (for informational findings)

- **Vulnerability Details:**
  - Template information (ID, name, author)
  - Affected host and service
  - Attack vector and description
  - Reference links and tags
  - Extracted data and metadata

### Scanning Engine
- **Nuclei Integration:** Spawn Nuclei with optimized parameters
- **JSON Parsing:** Machine-readable result extraction
- **Timeout Management:** Configurable scan timeout (default 1 hour)
- **Rate Limiting:** 100 requests/second rate limiting
- **Error Handling:** Graceful failure handling with logging

### Data Organization
- **LowDB Storage:** JSON-based persistent database
- **Three Collections:**
  - Users (with encrypted passwords)
  - Scans (metadata and status)
  - Vulnerabilities (detailed findings)
- **Efficient Filtering:** Quick lookup by scan ID, user ID, severity

### Logging & Monitoring
- **Winston Logger:** Structured logging with multiple transports
- **Log Levels:** info, warn, error, debug
- **File Rotation:** Separate error and combined logs
- **Request Logging:** HTTP request/response tracking

---

## 🏗️ Architecture

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                             │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│  │   Web UI     │  │  REST Client  │  │  CLI Tool    │       │
│  └──────┬───────┘  └──────┬────────┘  └──────┬───────┘       │
└─────────┼──────────────────┼──────────────────┼───────────────┘
          │                  │                  │
          └──────────────────┼──────────────────┘
                             │
┌────────────────────────────▼──────────────────────────────────┐
│                    EXPRESS REST API                            │
│                                                                │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐   │
│  │   Routes    │  │  Middleware  │  │   Error Handler    │   │
│  │ - Auth      │  │ - Auth       │  │   - Validation     │   │
│  │ - Scan      │  │ - Upload     │  │   - Global Error   │   │
│  │ - Bug       │  │ - Validation │  │   - CORS           │   │
│  └─────────────┘  └──────────────┘  └────────────────────┘   │
│                                                                │
└────────────────────────────┬─────────────────────────────────┘
                             │
┌────────────────────────────▼─────────────────────────────────┐
│                    CONTROLLERS LAYER                          │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │    Auth      │  │     Scan     │  │ Vulnerability    │   │
│  │ - register   │  │ - startScan  │  │ - getBugInfo     │   │
│  │ - login      │  │ - getStatus  │  │ - getCritical    │   │
│  │ - getCurrentUser  │ - getScanInfo│  │ - getHigh        │   │
│  └──────────────┘  │ - getHistory │  │ - getMedium      │   │
│                    │ - deleteScan │  │ - getLow         │   │
│                    └──────────────┘  └──────────────────┘   │
│                                                               │
└────────────────────────────┬─────────────────────────────────┘
                             │
┌────────────────────────────▼─────────────────────────────────┐
│                    SERVICES LAYER                             │
│                                                               │
│  ┌──────────────────┐  ┌─────────────┐  ┌────────────────┐  │
│  │ Auth Service     │  │Nuclei Service│  │ Scan Service   │  │
│  │ - hashPassword   │  │ - runScan   │  │ - createScan   │  │
│  │ - comparePassword│  │ - parseJSON │  │ - getScan      │  │
│  │ - signToken      │  │ - updateScan│  │ - getVulns     │  │
│  │ - verifyToken    │  │ - storeVulns│  │ - getSummary   │  │
│  │ - registerUser   │  │             │  │ - deleteScan   │  │
│  │ - loginUser      │  │             │  │                │  │
│  └──────────────────┘  └─────────────┘  └────────────────┘  │
│                                                               │
└────────────────────────────┬─────────────────────────────────┘
                             │
┌────────────────────────────▼─────────────────────────────────┐
│                    DATA LAYER                                 │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │            LowDB (db/db.json)                         │   │
│  │                                                       │   │
│  │  ┌─────────────┐ ┌─────────┐ ┌─────────────────┐    │   │
│  │  │ Users       │ │ Scans   │ │Vulnerabilities  │    │   │
│  │  │             │ │         │ │                 │    │   │
│  │  │ - id        │ │ - id    │ │ - id            │    │   │
│  │  │ - email     │ │ - userId│ │ - scanId        │    │   │
│  │  │ - password  │ │ - status│ │ - templateId    │    │   │
│  │  │ - role      │ │ - target│ │ - severity      │    │   │
│  │  │ - createdAt │ │ - file  │ │ - host          │    │   │
│  │  └─────────────┘ │ - created│ │ - description   │    │   │
│  │                  └─────────┘ │ - references    │    │   │
│  │                              └─────────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             │ File I/O
                             │
┌────────────────────────────▼─────────────────────────────────┐
│                    FILE SYSTEM                                │
│                                                               │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────────┐     │
│  │ uploads/     │ │  output/     │ │  logs/           │     │
│  │ - {scanId}   │ │ - {scanId}.  │ │ - error.log      │     │
│  │   .txt       │ │   json       │ │ - combined.log   │     │
│  └──────────────┘ └──────────────┘ └──────────────────┘     │
│                                                               │
└────────────────────────────┬─────────────────────────────────┘
                             │
┌────────────────────────────▼─────────────────────────────────┐
│                 NUCLEI SCANNER (External)                    │
│                                                               │
│  nuclei -list targets.txt -json-export output.json           │
│                                                               │
│  ┌────────────────────────────────────────────────────┐     │
│  │ Template Categories:                               │     │
│  │ - Web Vulnerabilities (SQLi, XSS, LFI, etc.)     │     │
│  │ - Network Services (RDP, SSH, FTP, DNS, etc.)    │     │
│  │ - Cloud Services (AWS, Azure, GCP config issues) │     │
│  │ - Misconfiguration (CORS, JSONP, etc.)          │     │
│  │ - CVEs & Known Exploits                          │     │
│  └────────────────────────────────────────────────────┘     │
│                                                               │
└────────────────────────────────────────────────────────────────┘
```

### Data Flow Diagram

```
┌─────────────┐
│   User      │
└──────┬──────┘
       │
       │ 1. Register/Login
       ▼
┌──────────────────────────┐
│ AUTH SERVICE             │
│ - Hash password (bcrypt) │
│ - Issue JWT Token        │
└──────────┬───────────────┘
           │
           │ 2. Access API with JWT
           ▼
┌──────────────────────────┐
│ AUTH MIDDLEWARE          │
│ - Verify JWT             │
│ - Attach user info       │
└──────────┬───────────────┘
           │
           │ 3. Upload targets file
           ▼
┌──────────────────────────┐
│ SCAN CONTROLLER          │
│ - Validate file          │
│ - Create scan record     │
│ - Return scanId (202)    │
└──────────┬───────────────┘
           │
           │ 4. Background scan task starts
           ▼
┌──────────────────────────────────┐
│ NUCLEI SERVICE (Background)      │
│ - Execute nuclei process         │
│ - Stream output to JSON file     │
│ - Update scan status on progress │
└──────────┬──────────────────────┘
           │
           │ 5. Parse JSON results
           ▼
┌──────────────────────────────────┐
│ SCAN SERVICE                     │
│ - Parse Nuclei JSON output       │
│ - Categorize by severity         │
│ - Store vulnerabilities in DB    │
│ - Update scan completion status  │
└──────────┬──────────────────────┘
           │
           │ 6. Query vulnerabilities
           ▼
┌──────────────────────────────────┐
│ BUG CONTROLLER                   │
│ - Filter by severity             │
│ - Return formatted results       │
└──────────────────────────────────┘
```

### Authentication Flow

```
CLIENT                                SERVER

  │                                     │
  │ POST /auth/register                │
  │ {email, password}                   │
  ├────────────────────────────────────>│
  │                                     │ Validate email format
  │                                     │ Hash password (bcryptjs)
  │                                     │ Store in DB
  │  {user, token}                      │
  │<────────────────────────────────────┤
  │                                     │
  │ POST /auth/login                    │
  │ {email, password}                   │
  ├────────────────────────────────────>│
  │                                     │ Get user from DB
  │                                     │ Compare password hash
  │                                     │ Sign JWT token
  │  {user, token}                      │
  │<────────────────────────────────────┤
  │                                     │
  │ GET /scan/history                   │
  │ Authorization: Bearer {token}       │
  ├────────────────────────────────────>│
  │                                     │ Verify JWT signature
  │                                     │ Extract user ID from payload
  │                                     │ Query scans by user
  │  {scans: [...]}                     │
  │<────────────────────────────────────┤
```

---

## 📁 Project Structure

```
Team-3/
├── src/
│   ├── app.js                          # Main Express application
│   │
│   ├── config/
│   │   ├── database.js                 # LowDB configuration & initialization
│   │   └── logger.js                   # Winston logger setup
│   │
│   ├── middlewares/
│   │   ├── authMiddleware.js           # JWT verification & role-based access
│   │   ├── uploadMiddleware.js         # Multer file upload configuration
│   │   └── validationMiddleware.js     # Request validation rules
│   │
│   ├── services/
│   │   ├── authService.js             # Authentication logic
│   │   ├── nucleiService.js           # Nuclei execution & result parsing
│   │   └── scanService.js             # Scan management logic
│   │
│   ├── controllers/
│   │   ├── authController.js          # Auth endpoint handlers
│   │   ├── scanController.js          # Scan endpoint handlers
│   │   └── vulnerabilityController.js # Bug endpoint handlers
│   │
│   ├── routes/
│   │   ├── authRoutes.js              # /auth endpoints
│   │   ├── scanRoutes.js              # /scan endpoints
│   │   ├── vulnerabilityRoutes.js     # /bug endpoints
│   │   └── healthRoutes.js            # /health endpoints
│   │
│   └── utils/
│       ├── validators.js              # Input validation functions
│       ├── helpers.js                 # Utility functions
│       └── errorHandler.js            # Error handling utilities
│
├── db/
│   └── db.json                         # LowDB database file (auto-created)
│
├── uploads/
│   └── scan-*.txt                      # Uploaded target files
│
├── output/
│   └── scan-*.json                     # Nuclei JSON results
│
├── logs/
│   ├── error.log                       # Error log file
│   └── combined.log                    # Combined log file
│
├── docs/
│   ├── ARCHITECTURE.md                 # Architecture documentation
│   ├── DEPLOYMENT.md                   # Deployment guide
│   └── PROJECT_REPORT.md               # Project report content
│
├── package.json                        # Node.js dependencies
├── .env.example                        # Environment variables template
├── .gitignore                          # Git ignore rules
└── README.md                           # This file
```

---

## 💻 Installation & Setup

### Prerequisites

- **Node.js:** v14+ (Download from [nodejs.org](https://nodejs.org))
- **npm:** v6+ (Comes with Node.js)
- **Nuclei:** Latest version installed and in PATH
- **Git:** For version control

### Step 1: Clone or Download Project

```bash
cd Team-3
```

### Step 2: Install Dependencies

```bash
npm install
```

This will install:
- express (web framework)
- bcryptjs (password hashing)
- jsonwebtoken (JWT handling)
- lowdb (JSON database)
- multer (file upload)
- dotenv (environment variables)
- winston (logging)

### Step 3: Setup Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Edit `.env` with your settings:

```env
PORT=3000
NODE_ENV=development
JWT_SECRET=your_super_secret_key_here
NUCLEI_PATH=/usr/bin/nuclei
```

### Step 4: Verify Nuclei Installation

```bash
# Check if Nuclei is installed
which nuclei

# Update Nuclei templates (recommended)
nuclei -update
```

### Step 5: Start the Server

**Development mode with auto-reload:**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

### Step 6: Verify Server is Running

Open browser and visit: `http://localhost:3000`

You should see:
```json
{
  "success": true,
  "message": "Attack Path Discovery and Severity Assessment Framework",
  "endpoints": {...}
}
```

---

## 📡 API Documentation

### Base URL
```
http://localhost:3000
```

### Authentication

All protected endpoints require Bearer token in Authorization header:

```
Authorization: Bearer <jwt_token>
```

### Endpoints

#### **1. Authentication Endpoints**

##### Register User
```
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "user": {
    "id": "user-xxx",
    "email": "user@example.com",
    "role": "user",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

##### Login User
```
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "user": {
    "id": "user-xxx",
    "email": "user@example.com",
    "role": "user",
    "createdAt": "2024-01-15T10:30:00Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

##### Get Current User
```
GET /auth/me
Authorization: Bearer <token>
```

#### **2. Scan Endpoints**

##### Start Scan
```
POST /scan
Authorization: Bearer <token>
Content-Type: multipart/form-data

targetName: "Production Servers"
targetFile: <file.txt>  # Line-separated targets
```

**Target File Format (targets.txt):**
```
example.com
192.168.1.1
api.example.com
192.168.1.2
# Comments are allowed
```

**Response (202):**
```json
{
  "success": true,
  "message": "Scan initiated",
  "scanId": "scan-1705318200000-a1b2c3d4",
  "status": "pending",
  "targetCount": 4
}
```

##### Get Scan Status
```
GET /scan/status/{scanId}
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "scanId": "scan-1705318200000-a1b2c3d4",
  "status": "running",
  "createdAt": "2024-01-15T10:30:00Z",
  "startedAt": "2024-01-15T10:31:00Z",
  "completedAt": null,
  "error": null
}
```

##### Get Full Scan Info
```
GET /scan/info/{scanId}
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "scanInfo": {
    "scanId": "scan-xxx",
    "targetName": "Production Servers",
    "targetCount": 4,
    "status": "completed",
    "totalVulnerabilities": 23,
    "severity Breakdown": {
      "critical": { "count": 2, "percentage": 9 },
      "high": { "count": 5, "percentage": 22 },
      "medium": { "count": 8, "percentage": 35 },
      "low": { "count": 7, "percentage": 30 },
      "info": { "count": 1, "percentage": 4 }
    },
    "vulnerabilities": [...]
  }
}
```

##### Get Scan History
```
GET /scan/history?limit=10
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "count": 3,
  "scans": [
    {
      "id": "scan-xxx",
      "targetName": "Production Servers",
      "targetCount": 4,
      "status": "completed",
      "createdAt": "2024-01-15T10:30:00Z",
      "completedAt": "2024-01-15T11:45:00Z",
      "totalVulnerabilities": 23
    }
  ]
}
```

##### Delete Scan
```
DELETE /scan/{scanId}
Authorization: Bearer <token>
```

#### **3. Vulnerability Endpoints**

##### Get All Vulnerabilities
```
GET /bug/info?scanId={scanId}
Authorization: Bearer <token>
```

**Optional Parameters:**
- `scanId`: Filter by specific scan (if not provided, returns all user's vulns)

**Response (200):**
```json
{
  "success": true,
  "count": 23,
  "vulnerabilities": [...]
}
```

##### Get Critical Vulnerabilities
```
GET /bug/critical?scanId={scanId}
Authorization: Bearer <token>
```

##### Get High Severity
```
GET /bug/high?scanId={scanId}
Authorization: Bearer <token>
```

##### Get Medium Severity
```
GET /bug/medium?scanId={scanId}
Authorization: Bearer <token>
```

##### Get Low Severity
```
GET /bug/low?scanId={scanId}
Authorization: Bearer <token>
```

---

## 🧪 Example Requests & Responses

### Complete Workflow Example

#### 1. Register User
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "researcher@security.local",
    "password": "SecurePassword123"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "user": {
    "id": "user-1705318200000-a1b2c3d4",
    "email": "researcher@security.local",
    "role": "user",
    "createdAt": "2024-01-15T10:30:00.000Z"
  }
}
```

#### 2. Login
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "ceo@cappriciosec.com",
    "password": "SecurePassword123"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "user": {...},
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InVzZXItMTcwNTMxODIwMDAwMC1hMWIyYzNkNCIsImVtYWlsIjoicmVzZWFyY2hlckBzZWN1cml0eS5sb2NhbCIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxNjk0NzE4MjAwLCJleHAiOjE2OTQ3MjQ0MDB9.signature"
}
```

#### 3. Create targets.txt
```
example.com
192.168.1.100
api.example.com
```

#### 4. Upload and Start Scan
```bash
curl -X POST http://localhost:3000/scan \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -F "targetName=Production Environment" \
  -F "targetFile=@targets.txt"
```

**Response:**
```json
{
  "success": true,
  "message": "Scan initiated",
  "scanId": "scan-1705318200000-f5g6h7i8",
  "status": "pending",
  "targetCount": 3
}
```

#### 5. Check Scan Status (Poll)
```bash
# Wait 2-3 minutes, then check status
curl -H "Authorization: Bearer ..." \
  http://localhost:3000/scan/status/scan-1705318200000-f5g6h7i8
```

**Response (Running):**
```json
{
  "success": true,
  "scanId": "scan-1705318200000-f5g6h7i8",
  "status": "running",
  "createdAt": "2024-01-15T10:30:00Z",
  "startedAt": "2024-01-15T10:31:00Z",
  "completedAt": null,
  "error": null
}
```

#### 6. Get Full Results (After Completion)
```bash
curl -H "Authorization: Bearer ..." \
  http://localhost:3000/scan/info/scan-1705318200000-f5g6h7i8
```

#### 7. Filter by Severity
```bash
# Get critical vulnerabilities
curl -H "Authorization: Bearer ..." \
  "http://localhost:3000/bug/critical?scanId=scan-1705318200000-f5g6h7i8"

# Get high severity
curl -H "Authorization: Bearer ..." \
  "http://localhost:3000/bug/high?scanId=scan-1705318200000-f5g6h7i8"
```

---

## ⚙️ Configuration

### Environment Variables (.env)

```env
# Server
PORT=3000
NODE_ENV=development
API_BASE_URL=http://localhost:3000

# JWT
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRE=7d

# Database
DB_PATH=./db/db.json

# Nuclei
NUCLEI_PATH=/usr/bin/nuclei
NUCLEI_TIMEOUT=3600000  # 1 hour in milliseconds

# File Upload
MAX_FILE_SIZE=10485760  # 10MB
UPLOAD_DIR=./uploads
OUTPUT_DIR=./output

# Logging
LOG_DIR=./logs
LOG_LEVEL=info

# Security
BCRYPT_ROUNDS=10

# CORS
CORS_ORIGIN=http://localhost:3000,http://localhost:3001
```

### Nuclei Customization

Edit the nuclei command in [src/services/nucleiService.js](src/services/nucleiService.js):

```javascript
const nucleiArgs = [
  '-list', targetFile,
  '-json', '-o', outputFile,
  '-es', 'unknown,info',     // Exclude these severities
  '-rl', '100',              // Rate limit
  '-timeout', '30',          // Per-target timeout
  // Add more flags:
  // '-t', 'cves/',         // Specific templates
  // '-authors', 'pdteam',  // By authors
];
```

---

## 🔒 Security Considerations

### Implemented Security Measures

1. **Authentication & Authorization**
   - JWT tokens with expiration
   - Bcryptjs password hashing (10-round salt)
   - Role-based access control
   - Token verification on protected routes

2. **Input Validation**
   - Email format validation
   - File size limits (10MB default)
   - File type restrictions (.txt only)
   - Target format validation (IPv4 and domains)

3. **API Security**
   - CORS headers for cross-origin control
   - Error message sanitization
   - Rate limiting via Nuclei configuration
   - No sensitive data in error responses

4. **Database Security**
   - Encrypted password storage
   - User isolation (can only see own scans)
   - Admin role for sensitive operations

5. **File Handling**
   - Sanitized file names
   - Controlled upload directory
   - Automatic file cleanup (recommended)

6. **Logging**
   - Comprehensive audit logging
   - Error tracking without exposing internals
   - Access tracking with timestamps

### Recommendations for Production

1. **Use HTTPS/TLS**
   ```javascript
   const https = require('https');
   const fs = require('fs');
   
   const options = {
     key: fs.readFileSync('private-key.pem'),
     cert: fs.readFileSync('certificate.pem')
   };
   https.createServer(options, app).listen(443);
   ```

2. **Environment Variables**
   - Store `.env` securely
   - Never commit `.env` to git
   - Use strong JWT_SECRET

3. **Database Backup**
   - Regularly backup `db/db.json`
   - Consider switching to PostgreSQL for large scale

4. **Rate Limiting**
   - Implement API-level rate limiting
   - Limit file upload frequency per user

5. **API Key Management**
   - Consider API keys instead of user login
   - Implement token refresh mechanism

6. **Monitoring**
   - Monitor log files for suspicious activity
   - Set up alerts for errors
   - Track scan execution metrics

7. **Nuclei Security**
   - Run Nuclei in sandboxed environment
   - Limit template categories
   - Monitor for excessive resource usage

---

## 🚀 Future Scope

### Phase 2: Attack Path Discovery

1. **Vulnerability Correlation**
   - Link vulnerabilities across scans
   - Identify attack chains
   - Visualize attack paths

2. **Risk Scoring**
   - CVSS score integration
   - Business impact assessment
   - Exploitability metrics

3. **Remediation Guidance**
   - Automated fix suggestions
   - Reference documentation links
   - Patch availability tracking

### Phase 3: Advanced Analytics

1. **Trend Analysis**
   - Vulnerability trending over time
   - New vs. persistent findings
   - Remediation effectiveness

2. **Comparative Scans**
   - Before/after scan comparison
   - Regression detection
   - Progress tracking

3. **Custom Reports**
   - PDF export functionality
   - Executive summaries
   - Technical deep dives

### Phase 4: Scalability

1. **Distributed Scanning**
   - Queue-based scan orchestration
   - Multiple Nuclei instances
   - Horizontal scaling

2. **Database Migration**
   - PostgreSQL/MongoDB support
   - Scalable storage for large datasets
   - Performance optimization

3. **Multi-Tenancy**
   - Organization/team support
   - Collaborative scanning
   - Shared result repositories

### Phase 5: Integration

1. **Tool Integration**
   - Slack/Teams notifications
   - JIRA ticket creation
   - ServiceNow integration

2. **External Data**
   - CISA KEV feed integration
   - Exploit-db correlation
   - Threat intelligence feeds

3. **CI/CD Pipeline**
   - GitHub Actions integration
   - Automated scanning on commits
   - Security gates

---

## 🐛 Troubleshooting

### Common Issues

#### 1. Nuclei Command Not Found
**Error:** `spawn ENOENT: nuclei not found`

**Solution:**
```bash
# Install Nuclei
brew install nuclei  # macOS
apt-get install nuclei  # Ubuntu
# Or pre-compiled binary
wget https://github.com/projectdiscovery/nuclei/releases/download/.../nuclei

# Verify installation
which nuclei
nuclei -version

# Update ~/.env
NUCLEI_PATH=/usr/local/bin/nuclei
```

#### 2. Port Already in Use
**Error:** `Error: listen EADDRINUSE: address already in use :::3000`

**Solution:**
```bash
# Find process using port 3000
lsof -i :3000

# Kill the process
kill -9 <PID>

# Or use different port
PORT=3001 npm start
```

#### 3. File Upload Fails
**Error:** `File too large` or `MulterError: LIMIT_FILE_COUNT`

**Solution:**
```env
# Increase in .env
MAX_FILE_SIZE=52428800  # 50MB instead of 10MB
```

#### 4. Database Lock Error
**Error:** `Error: ENOENT: no such file or directory`

**Solution:**
```bash
# Ensure db directory exists
mkdir -p db

# Check permissions
chmod 755 db
chmod 644 db/db.json
```

#### 5. JWT Token Expired
**Error:** `401 Token expired`

**Solution:**
- Re-login to get new token
- Extend JWT_EXPIRE in `.env`
```env
JWT_EXPIRE=30d  # Longer expiration
```

#### 6. Scan Stuck in "Running" State
**Issue:** Scan remains running indefinitely

**Solutions:**
- Check Nuclei process: `ps aux | grep nuclei`
- Check scan timeout setting in `.env`
- Kill hung processes: `pkill -f "nuclei -list"`
- Increase NUCLEI_TIMEOUT if scans are legitimately long

#### 7. No Vulnerabilities Found
**Issue:** Scan completes but finds 0 vulnerabilities

**Possible Reasons:**
- Target doesn't have vulnerabilities
- Nuclei templates not updated
- Target filtering too strict

**Solutions:**
```bash
# Update Nuclei templates
nuclei -update

# Check with test template
nuclei -h example.com -t nuclei-templates/http/default/dir-listing.yaml

# Adjust severity filter in .env
# Currently excludes: 'unknown,info'
```

---

## 📚 Additional Resources

- **Nuclei Documentation:** https://nuclei.projectdiscovery.io
- **Express.js Guide:** https://expressjs.com
- **LowDB:** https://github.com/typicode/lowdb
- **JWT Best Practices:** https://tools.ietf.org/html/rfc7519
- **OWASP Vulnerability Standards:** https://owasp.org

---

## 📄 License

MIT License - Feel free to use for educational and professional purposes.

---

## 👤 Author karthithehacker

Created as a final-year cybersecurity project.

For questions or issues, please refer to the documentation or troubleshooting section.

**Happy Scanning! 🔍**
