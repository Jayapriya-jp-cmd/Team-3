/** 
 * QUICK START GUIDE - Attack Path Discovery Framework
 * ====================================================
 * 
 * This file provides a quick reference for getting started with the project.
 * For detailed documentation, see README.md and docs/ folder.
 */

// ============================================
// 1. INSTALLATION (5 minutes)
// ============================================

/*
Prerequisites:
- Node.js v14+ (https://nodejs.org)
- Nuclei installed (https://nuclei.projectdiscovery.io)
- Git (optional)

Steps:
1. cd Team-3
2. cp .env.example .env
3. nano .env  (Update values if needed)
4. npm install
5. npm run dev  (Development mode)
   OR npm start  (Production mode)

Expected Output:
  ✓ Database initialized successfully
  ✓ Server started on http://localhost:3000
*/

// ============================================
// 2. TEST THE API (10 minutes)
// ============================================

/*
Register User:
  curl -X POST http://localhost:3000/auth/register \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@example.com","password":"admin123"}'

Login:
  curl -X POST http://localhost:3000/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@example.com","password":"admin123"}'

Store the returned TOKEN for next requests.

Get Current User:
  curl -H "Authorization: Bearer YOUR_TOKEN_HERE" \
    http://localhost:3000/auth/me

Check Health:
  curl http://localhost:3000/health
*/

// ============================================
// 3. RUN A SCAN (15 minutes)
// ============================================

/*
Create targets.txt:
  example.com
  192.168.1.1
  api.example.com

Upload and Start Scan:
  curl -X POST http://localhost:3000/scan \
    -H "Authorization: Bearer YOUR_TOKEN_HERE" \
    -F "targetName=My First Scan" \
    -F "targetFile=@targets.txt"

Note: This starts the scan in background (returns 202 Accepted)

Check Scan Status (every 30 seconds until completed):
  curl -H "Authorization: Bearer YOUR_TOKEN_HERE" \
    http://localhost:3000/scan/status/scan-xxxxx

Get Full Results (once completed):
  curl -H "Authorization: Bearer YOUR_TOKEN_HERE" \
    http://localhost:3000/scan/info/scan-xxxxx

Get Only Critical Vulns:
  curl -H "Authorization: Bearer YOUR_TOKEN_HERE" \
    http://localhost:3000/bug/critical?scanId=scan-xxxxx
*/

// ============================================
// 4. FILE STRUCTURE
// ============================================

/*
src/
  ├── app.js                    - Main Express app entry point
  ├── config/
  │   ├── database.js          - LowDB initialization
  │   └── logger.js            - Winston logging setup
  ├── middlewares/             - Express middleware
  │   ├── authMiddleware.js    - JWT verification
  │   ├── uploadMiddleware.js  - File upload handling
  │   └── validationMiddleware.js - Input validation
  ├── services/                - Business logic
  │   ├── authService.js       - User auth
  │   ├── nucleiService.js     - Nuclei integration
  │   └── scanService.js       - Scan management
  ├── controllers/             - HTTP request handlers
  │   ├── authController.js
  │   ├── scanController.js
  │   └── vulnerabilityController.js
  ├── routes/                  - Express routes
  │   ├── authRoutes.js
  │   ├── scanRoutes.js
  │   ├── vulnerabilityRoutes.js
  │   └── healthRoutes.js
  └── utils/                   - Helper functions
      ├── validators.js        - Input validation
      ├── helpers.js          - Utility functions
      └── errorHandler.js     - Error handling

db/
  └── db.json                  - LowDB database (auto-created)

uploads/
  └── scan-xxxxx.txt          - Uploaded target files

output/
  └── scan-xxxxx.json         - Nuclei JSON results

logs/
  ├── error.log               - Error logs
  └── combined.log            - All logs

docs/
  ├── ARCHITECTURE.md         - System design explanation
  ├── DEPLOYMENT.md           - Deployment guide
  └── PROJECT_REPORT.md       - Final project report
*/

// ============================================
// 5. SAMPLE TEST ACCOUNTS
// ============================================

/*
Two accounts are pre-created in db.json:

Admin Account:
  Email: admin@example.com
  Password: admin123
  Role: admin

User Account:
  Email: user@example.com
  Password: admin123
  Role: user

Note: Passwords are bcryptjs-hashed. These are the plaintext originals.
*/

// ============================================
// 6. API ENDPOINTS SUMMARY
// ============================================

/*
Authentication:
  POST   /auth/register         - Create new user
  POST   /auth/login            - Get JWT token
  GET    /auth/me               - Current user profile

Scanning:
  POST   /scan                  - Start new scan (upload file)
  GET    /scan/status/:id       - Check scan progress
  GET    /scan/info/:id         - Full scan details
  GET    /scan/history          - User's scan history
  DELETE /scan/:id              - Delete scan

Vulnerabilities:
  GET    /bug/info              - All vulnerabilities
  GET    /bug/critical          - Critical only
  GET    /bug/high              - High severity
  GET    /bug/medium            - Medium severity
  GET    /bug/low               - Low severity

Health:
  GET    /health                - API health check
  GET    /health/ready          - Readiness check
*/

// ============================================
// 7. ENVIRONMENT CONFIGURATION
// ============================================

/*
Key .env Variables:

PORT=3000                              - API listening port
NODE_ENV=development                   - environment
JWT_SECRET=<change_this>              - JWT signing key (IMPORTANT!)
JWT_EXPIRE=7d                          - Token expiration
NUCLEI_PATH=/usr/bin/nuclei           - Nuclei binary path
NUCLEI_TIMEOUT=3600000                - 1 hour timeout
MAX_FILE_SIZE=10485760                - 10MB max upload
UPLOAD_DIR=./uploads                  - Target upload directory
OUTPUT_DIR=./output                   - Results output directory
LOG_DIR=./logs                        - Logs directory

For wsl/Kali:
  NUCLEI_PATH=~/go/bin/nuclei
*/

// ============================================
// 8. TROUBLESHOOTING
// ============================================

/*
Problem: Nuclei not found
Solution: 
  1. Check: which nuclei
  2. Update .env with correct path
  3. For Kali: apt install nuclei

Problem: Port 3000 already in use
Solution:
  1. Find process: lsof -i :3000
  2. Kill: kill -9 <PID>
  3. Or use different port: PORT=3001 npm start

Problem: File upload fails
Solution:
  1. Ensure uploads/ directory exists
  2. Check file is .txt format
  3. Verify file size < 10MB

Problem: Scan stuck in "running"
Solution:
  1. Check if nuclei is running: ps aux | grep nuclei
  2. Check logs: tail -f logs/error.log
  3. Kill hung process: pkill -f "nuclei -list"

Problem: JWT token invalid
Solution:
  1. Re-login to get new token
  2. Token expires after 7 days
*/

// ============================================
// 9. DEPLOYMENT
// ============================================

/*
Quick Deployment (WSL2 Kali):
  1. apt update && apt install -y nodejs nuclei
  2. cd Team-3
  3. npm install
  4. npm start

Production (Ubuntu Server):
  1. Follow docs/DEPLOYMENT.md
  2. Install PM2: npm install -g pm2
  3. Start: pm2 start ecosystem.config.js --env production
  4. Setup Nginx reverse proxy
  5. Configure SSL/TLS
  6. Setup monitoring and backups

Docker:
  1. docker build -t apdf .
  2. docker-compose up -d
*/

// ============================================
// 10. ADDITIONAL DOCUMENTATION
// ============================================

/*
For more information, see:

README.md
  - Complete API documentation
  - Detailed setup instructions
  - Feature overview
  - Security considerations

docs/ARCHITECTURE.md
  - System design explanation
  - Component descriptions
  - Data flow diagrams
  - Attack path discovery concepts

docs/DEPLOYMENT.md
  - Step-by-step deployment guides
  - PM2 process management
  - Nginx configuration
  - SSL/TLS setup
  - Monitoring and logging
  - Security hardening

docs/PROJECT_REPORT.md
  - Full project report
  - Objectives and methodology
  - Implementation details
  - Results and limitations
  - Future enhancements
*/

// ============================================
// 11. SUPPORTED TARGETS
// ============================================

/*
Valid target formats in targets.txt:

IPv4 Addresses:
  192.168.1.1
  10.0.0.1
  172.16.0.1

Domain Names:
  example.com
  api.example.com
  sub.domain.example.com

Comments:
  # This is a comment
  # Comments are ignored

Empty lines are ignored.

Nuclei will scan all targets and identify vulnerabilities 
based on its template database.
*/

// ============================================
// 12. PERFORMANCE NOTES
// ============================================

/*
Scan Duration Factors:
  - Number of targets (3 targets ≈ 4-6 minutes)
  - Target size (larger sites ≈ longer scans)
  - Target availability/speed (timeout: 30s per target)
  - Nuclei template count (100+ templates per target)

Optimization Tips:
  - Use specific IP ranges to limit scan scope
  - Break large scans into smaller batches
  - Run multiple scans in parallel (API allows it)
  - Update Nuclei templates regularly: nuclei -update

Resource Usage:
  - Memory: ~150MB for Node.js + ~500MB for Nuclei
  - Disk: Database grows ~1KB per finding
  - CPU: Scales with Nuclei workload
*/

// ============================================
// 13. NEXT STEPS
// ============================================

/*
1. Start the server: npm run dev
2. Register a test user via /auth/register
3. Login and get JWT token: /auth/login
4. Create targets.txt with 2-3 targets
5. Upload and start a scan: /scan
6. Monitor status: /scan/status/{scanId}
7. View results: /scan/info/{scanId}
8. Filter by severity: /bug/critical?scanId={scanId}
9. Read docs for deployment and additional features

Questions? See:
- README.md (API documentation)
- docs/ARCHITECTURE.md (System design)
- docs/DEPLOYMENT.md (Setup guides)
*/

// ============================================
// 14. SECURITY REMINDER
// ============================================

/*
Before Production:

[] Change JWT_SECRET to a long random string
   Example: openssl rand -base64 32

[] Remove default test users from db.json
   Or change their passwords

[] Set NODE_ENV=production

[] Enable HTTPS/SSL with proper certificate

[] Restrict CORS_ORIGIN to your domain

[] Setup firewall rules

[] Configure Fail2Ban for brute force protection

[] Enable automatic backups

[] Setup monitoring and alerting

See docs/DEPLOYMENT.md "Security Hardening" section for details.
*/

// ============================================
// FINAL NOTES
// ============================================

/*
This framework:
  ✓ Automates vulnerability scanning
  ✓ Stores results persistently
  ✓ Enables severity-based filtering
  ✓ Provides REST API for integration
  ✓ Implements security best practices
  ✓ Scales for your needs
  ✓ Documented for your reference

Good luck with your final-year project!
Questions? Check the documentation files in docs/ folder.
*/
