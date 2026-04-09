# Deployment Guide
## Attack Path Discovery and Severity Assessment Framework

---

## Table of Contents

1. [System Requirements](#system-requirements)
2. [Local Development Setup](#local-development-setup)
3. [WSL2 Kali Linux Deployment](#wsl2-kali-linux-deployment)
4. [Linux Server Deployment](#linux-server-deployment)
5. [Docker Deployment](#docker-deployment-optional)
6. [PM2 Process Management](#pm2-process-management)
7. [Nginx Reverse Proxy](#nginx-reverse-proxy)
8. [SSL/TLS Configuration](#ssltls-configuration)
9. [Log Management](#log-management)
10. [Monitoring & Health Checks](#monitoring--health-checks)
11. [Backup Strategy](#backup-strategy)
12. [Security Hardening](#security-hardening)
13. [Troubleshooting](#troubleshooting)

---

## System Requirements

### Minimum Requirements

```
CPU:           2+ cores
RAM:           2GB minimum (4GB recommended)
Disk:          10GB free space
OS:            Ubuntu 20.04+, Debian, or WSL2
Node.js:       v14.0.0 or higher
npm:           v6.0.0 or higher
```

### Software Dependencies

```
Node.js & npm           - Application runtime
Nuclei                  - Vulnerability scanner
Git                     - Version control (optional)
Nginx                   - Reverse proxy (optional)
PM2                     - Process manager (recommended)
SQLite/PostgreSQL       - Database (future)
```

### Network Requirements

```
Outbound:     443 (HTTPS), 53 (DNS)
Inbound:      3000 (app), 80 (HTTP), 443 (HTTPS)
Firewall:     Allow scanning targets (various ports)
```

---

## Local Development Setup

### Windows 10/11 with WSL2

#### Step 1: Enable WSL2

```powershell
# Open PowerShell as Administrator
wsl --install
wsl --list --verbose
wsl --set-default-version 2
```

#### Step 2: Install Ubuntu in WSL2

```powershell
wsl --install -d Ubuntu-22.04
# Launch Ubuntu and complete setup
```

#### Step 3: Update System

```bash
sudo apt update && sudo apt upgrade -y
```

#### Step 4: Install Node.js

```bash
# Using NodeSource repository (recommended)
curl -sL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # v18.x.x
npm --version   # 9.x.x
```

#### Step 5: Install Nuclei

```bash
# Install Go (required for Nuclei)
wget https://go.dev/dl/go1.21.0.linux-amd64.tar.gz
sudo tar -C /usr/local -xzf go1.21.0.linux-amd64.tar.gz
echo 'export PATH=$PATH:/usr/local/go/bin' >> ~/.bashrc
source ~/.bashrc

# Install Nuclei
go install -v github.com/projectdiscovery/nuclei/v3/cmd/nuclei@latest
echo 'export PATH=$PATH:$HOME/go/bin' >> ~/.bashrc
source ~/.bashrc

# Verify installation
nuclei -version
nuclei -update  # Update templates
```

#### Step 6: Clone Project & Install Dependencies

```bash
cd /path/to/Team-3
cp .env.example .env
npm install
```

#### Step 7: Start Development Server

```bash
npm run dev
# Should see: Server running on http://localhost:3000
```

---

## WSL2 Kali Linux Deployment

### Step 1: Setup WSL2 Kali

```powershell
# In PowerShell (as Administrator)
wsl --install -d kali-linux
```

### Step 2: Initial Kali Setup

```bash
# Login to Kali terminal
sudo apt update && sudo apt upgrade -y

# Install necessary tools
sudo apt install -y build-essential curl wget git vim nano
```

### Step 3: Install Node.js on Kali

```bash
# Kali has node available
sudo apt install -y nodejs npm

# Or use NodeSource for latest version
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo bash -
sudo apt install -y nodejs
```

### Step 4: Install Nuclei

```bash
# Nuclei is available in Kali
sudo apt install -y nuclei

# Or build from source for latest version
sudo apt install -y golang-go
go install -v github.com/projectdiscovery/nuclei/v3/cmd/nuclei@latest
export PATH=$PATH:$(go env GOPATH)/bin

# Update templates
nuclei -update
```

### Step 5: Project Setup

```bash
# Navigate to project
cd /root/Team-3  # Or your project path

# Copy environment config
cp .env.example .env
nano .env

# Ensure NUCLEI_PATH matches
# NUCLEI_PATH=/root/go/bin/nuclei
# Or: NUCLEI_PATH=/usr/bin/nuclei (if installed via apt)

# Install dependencies
npm install

# Start server
node src/app.js
```

### Step 6: Test the API

```bash
# In another Kali terminal
curl http://localhost:3000
# Should return JSON response
```

---

## Linux Server Deployment

### Ubuntu 22.04 Server Setup

#### Step 1: Initial Server Setup

```bash
# SSH into server
ssh root@your-server-ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install essential packages
sudo apt install -y build-essential curl wget git nano vim \
  software-properties-common apt-transport-https ca-certificates \
  gnupg lsb-release
```

#### Step 2: Create Application User

```bash
# Create dedicated user for application
sudo useradd -m -s /bin/bash appuser
sudo su - appuser

# Generate SSH key (optional but recommended)
ssh-keygen -t ed25519 -C "deployment@example.com"
```

#### Step 3: Install Node.js

```bash
# As appuser
curl -sL https://deb.nodesource.com/setup_18.x | bash -
node -v  # Verify installation
npm -v
```

#### Step 4: Install Nuclei

```bash
# Download pre-compiled binary
cd ~/bin  # Create if doesn't exist
mkdir -p ~/bin

wget https://github.com/projectdiscovery/nuclei/releases/download/v2.9.8/nuclei_2.9.8_linux_amd64.zip
unzip nuclei_2.9.8_linux_amd64.zip
chmod +x nuclei

# Update PATH
echo 'export PATH=$PATH:$HOME/bin' >> ~/.bashrc
source ~/.bashrc

# Verify
nuclei -version
nuclei -update
```

#### Step 5: Clone & Setup Project

```bash
# Clone repository (or transfer files)
cd ~
git clone https://github.com/your-repo/Team-3.git
cd Team-3

# Install dependencies
npm install --production

# Create .env file
cp .env.example .env

# Edit configuration
nano .env

# Critical settings:
# NODE_ENV=production
# NUCLEI_PATH=$HOME/bin/nuclei
# JWT_SECRET=<very_long_random_secret>
```

#### Step 6: Create Application Directories

```bash
mkdir -p db uploads output logs
chmod 755 db uploads output logs
chmod 644 db/db.json (after first run)
```

#### Step 7: Test Application

```bash
npm start
# Should start without errors
# Press Ctrl+C to stop
```

---

## Docker Deployment (Optional)

### Dockerfile

Create `Dockerfile` in project root:

```dockerfile
FROM node:18-alpine

# Install Nuclei and dependencies
RUN apk add --no-cache wget unzip

# Download Nuclei
RUN wget https://github.com/projectdiscovery/nuclei/releases/download/v2.9.8/nuclei_2.9.8_linux_amd64.zip \
    && unzip nuclei_2.9.8_linux_amd64.zip \
    && mv nuclei /usr/local/bin/ \
    && rm nuclei_2.9.8_linux_amd64.zip

# Create app directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application
COPY . .

# Create necessary directories
RUN mkdir -p db uploads output logs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# Start application
CMD ["node", "src/app.js"]
```

### Docker Compose

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  app:
    build: .
    container_name: apdf-app
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: production
      PORT: 3000
      JWT_SECRET: ${JWT_SECRET}
      NUCLEI_PATH: /usr/local/bin/nuclei
      LOG_LEVEL: info
    volumes:
      - ./db:/app/db
      - ./uploads:/app/uploads
      - ./output:/app/output
      - ./logs:/app/logs
    restart: unless-stopped
    networks:
      - apdf-network

  # Optional: PostgreSQL for future use
  # postgres:
  #   image: postgres:15-alpine
  #   environment:
  #     POSTGRES_USER: apdf_user
  #     POSTGRES_PASSWORD: ${DB_PASSWORD}
  #     POSTGRES_DB: apdf
  #   volumes:
  #     - postgres_data:/var/lib/postgresql/data
  #   networks:
  #     - apdf-network

networks:
  apdf-network:
    driver: bridge

volumes:
  postgres_data:
    driver: local
```

### Docker Deployment Commands

```bash
# Build image
docker build -t apdf:latest .

# Run container
docker run -d \
  --name apdf \
  -p 3000:3000 \
  -e JWT_SECRET="your-secret-key" \
  -v $(pwd)/db:/app/db \
  -v $(pwd)/uploads:/app/uploads \
  -v $(pwd)/output:/app/output \
  -v $(pwd)/logs:/app/logs \
  apdf:latest

# Using Docker Compose
docker-compose up -d
docker-compose logs -f
docker-compose down
```

---

## PM2 Process Management

### Installation

```bash
# Install PM2 globally
npm install -g pm2

# Setup PM2 to start on system boot
pm2 startup
pm2 save
```

### Configuration

Create `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [
    {
      name: 'apdf',
      script: './src/app.js',
      instances: 'max',  // Use all CPU cores
      exec_mode: 'cluster',
      
      // Environment variables
      env: {
        NODE_ENV: 'development',
        PORT: 3000
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      
      // Logging
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // Restart policies
      max_memory_restart: '1G',
      max_restarts: 10,
      min_uptime: '10s',
      
      // Watch files for restart (development only)
      watch: process.env.NODE_ENV === 'development' ? ['src/'] : false,
      ignore_watch: ['node_modules', 'logs', 'db', 'uploads', 'output'],
      
      // Graceful shutdown
      kill_timeout: 5000,
      wait_ready: true
    }
  ]
};
```

### PM2 Usage

```bash
# Start application
pm2 start ecosystem.config.js

# Start in production mode
pm2 start ecosystem.config.js --env production

# Monitor processes
pm2 monit

# View logs
pm2 logs apdf
pm2 logs apdf --err  # Error logs only

# Stop/Restart
pm2 stop apdf
pm2 restart apdf
pm2 delete apdf

# Save process list
pm2 save
pm2 startup

# List all processes
pm2 list

# Show process info
pm2 info apdf

# Watch application
pm2 watch
```

---

## Nginx Reverse Proxy

### Nginx Installation

```bash
sudo apt install -y nginx

sudo systemctl start nginx
sudo systemctl enable nginx
sudo systemctl status nginx
```

### Nginx Configuration

Create `/etc/nginx/sites-available/apdf`:

```nginx
upstream app_backend {
    server 127.0.0.1:3000;
    keepalive 64;
}

server {
    listen 80;
    listen [::]:80;
    server_name example.com www.example.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    
    server_name example.com www.example.com;
    
    # SSL certificates (see SSL section below)
    ssl_certificate /etc/ssl/certs/example.com.crt;
    ssl_certificate_key /etc/ssl/private/example.com.key;
    
    # SSL hardening
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    
    # HSTS header
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    
    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    
    # Logging
    access_log /var/log/nginx/apdf.access.log;
    error_log /var/log/nginx/apdf.error.log;
    
    # Rate limiting (5 requests per second)
    limit_req_zone $binary_remote_addr zone=apdf_limit:10m rate=5r/s;
    limit_req zone=apdf_limit burst=10 nodelay;
    
    # Proxy settings
    client_max_body_size 10M;
    
    location / {
        proxy_pass http://app_backend;
        proxy_http_version 1.1;
        
        # Headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # Cache control
        proxy_cache_bypass $http_upgrade;
    }
    
    # Health check endpoint
    location /health {
        proxy_pass http://app_backend;
        access_log off;
    }
}
```

### Enable Configuration

```bash
# Create symlink
sudo ln -s /etc/nginx/sites-available/apdf /etc/nginx/sites-enabled/apdf

# Remove default site
sudo rm /etc/nginx/sites-enabled/default

# Test Nginx configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

---

## SSL/TLS Configuration

### Let's Encrypt with Certbot

```bash
# Install certbot
sudo apt install -y certbot python3-certbot-nginx

# Obtain certificate
sudo certbot certonly --nginx -d example.com -d www.example.com

# Auto-renewal (automatic with certbot)
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

# Check renewal
sudo certbot renew --dry-run
```

### Self-Signed Certificate (Development)

```bash
# Generate private key
openssl genrsa -out /etc/ssl/private/example.com.key 2048

# Generate certificate
openssl req -new -x509 -key /etc/ssl/private/example.com.key \
  -out /etc/ssl/certs/example.com.crt \
  -days 365

# Set permissions
sudo chmod 600 /etc/ssl/private/example.com.key
sudo chmod 644 /etc/ssl/certs/example.com.crt
```

---

## Log Management

### Log Rotation

Create `/etc/logrotate.d/apdf`:

```
/root/Team-3/logs/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 appuser appuser
    sharedscripts
    postrotate
        pm2 reload apdf > /dev/null 2>&1 || true
    endscript
}
```

### Monitor Logs

```bash
# Real-time log monitoring
tail -f logs/error.log
tail -f logs/combined.log

# With PM2
pm2 logs
pm2 flush  # Clear all logs

# Using grep to filter
tail -f logs/error.log | grep "error\|ERROR"

# Log statistics
wc -l logs/*.log
du -sh logs/
```

### Centralized Logging (Optional)

```bash
# Install ELK stack (Elasticsearch, Logstash, Kibana)
# Or use external service like Papertrail, Loggly, DataDog
```

---

## Monitoring & Health Checks

### Health Check Endpoint

```bash
# Test health endpoint
curl http://localhost:3000/health

# Response:
# {
#   "success": true,
#   "message": "Server is running",
#   "timestamp": "2024-01-15T10:30:00.000Z"
# }
```

### System Monitoring Script

Create `./scripts/monitor.sh`:

```bash
#!/bin/bash

echo "=== APDF System Status ==="
echo ""

# Check if service is running
echo "Service Status:"
pm2 list | grep apdf

# Check CPU and memory usage
echo ""
echo "Resource Usage:"
ps aux | grep "node src/app.js" | grep -v grep

# Check disk space
echo ""
echo "Disk Usage:"
du -sh logs/ db/ uploads/ output/

# Check database size
echo ""
echo "Database Size:"
ls -lh db/db.json

# Check recent errors
echo ""
echo "Recent Errors (last 10):"
tail -10 logs/error.log

# Check API response
echo ""
echo "API Health:"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/health
```

Run it:
```bash
chmod +x scripts/monitor.sh
./scripts/monitor.sh
```

### Automated Monitoring

Add to crontab (`crontab -e`):

```cron
# Check service every 5 minutes
*/5 * * * * /root/Team-3/scripts/check-service.sh

# Daily system report
0 9 * * * /root/Team-3/scripts/monitor.sh > /tmp/apdf-report.txt

# Weekly log cleanup
0 0 * * 0 find /root/Team-3/logs -name "*.log" -mtime +30 -delete
```

---

## Backup Strategy

### Automated Daily Backup

Create `./scripts/backup.sh`:

```bash
#!/bin/bash

BACKUP_DIR="/backups/apdf"
DATE=$(date +%Y-%m-%d_%H-%M-%S)
SOURCE_DIR="/root/Team-3"

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup database and configuration
tar -czf $BACKUP_DIR/apdf-backup-$DATE.tar.gz \
  $SOURCE_DIR/db/ \
  $SOURCE_DIR/.env \
  $SOURCE_DIR/ecosystem.config.js \
  $SOURCE_DIR/package.json

# Keep only last 30 days of backups
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Backup completed: $BACKUP_DIR/apdf-backup-$DATE.tar.gz"
```

### Add to Crontab

```bash
# Daily backup at 2 AM
0 2 * * * /root/Team-3/scripts/backup.sh >> /var/log/apdf-backup.log 2>&1
```

### Restore from Backup

```bash
# Stop application
pm2 stop apdf

# Extract backup
cd /root/Team-3
tar -xzf /backups/apdf/apdf-backup-2024-01-15_02-00-00.tar.gz

# Restart application
pm2 restart apdf
```

### Remote Backup (Cloud)

```bash
#!/bin/bash
# Add to backup.sh for cloud backup

# AWS S3 backup
aws s3 cp $BACKUP_DIR/apdf-backup-$DATE.tar.gz \
  s3://your-bucket-name/apdf-backups/

# Google Drive backup (requires gdrive tool)
gdrive upload $BACKUP_DIR/apdf-backup-$DATE.tar.gz
```

---

## Security Hardening

### Firewall Configuration

```bash
# Install UFW (Uncomplicated Firewall)
sudo apt install -y ufw

# Enable firewall
sudo ufw enable

# Allow SSH (IMPORTANT: do this first!)
sudo ufw allow 22/tcp

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Deny all other inbound
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Check rules
sudo ufw status
```

### Fail2Ban (Brute Force Protection)

```bash
# Install Fail2Ban
sudo apt install -y fail2ban

# Create filter for Nuclei API
sudo nano /etc/fail2ban/filter.d/apdf.conf
```

```
[Definition]
failregex = ^<HOST>.*"401" 
ignoreregex =
```

```bash
# Create jail
sudo nano /etc/fail2ban/jail.d/apdf.conf
```

```
[apdf]
enabled = true
port = http,https
filter = apdf
logpath = /root/Team-3/logs/error.log
maxretry = 5
findtime = 600
bantime = 3600
```

```bash
# Start Fail2Ban
sudo systemctl restart fail2ban
sudo systemctl enable fail2ban

# Check status
sudo fail2ban-client status
```

### SSH Hardening

```bash
# Edit SSH config
sudo nano /etc/ssh/sshd_config

# Make these changes:
Port 2222  # Change from default 22
PermitRootLogin no
PasswordAuthentication no  # Use key-based auth only
PubkeyAuthentication yes
X11Forwarding no

# Restart SSH
sudo systemctl restart ssh

# Test new connection
ssh -p 2222 appuser@your-server
```

### Update Security

```bash
# Enable automatic security updates
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades

# Check update status
sudo unattended-upgrade -d
```

---

## Troubleshooting

### Common Deployment Issues

#### 1. Nuclei Not Found
```bash
# Check Nuclei path
which nuclei

# Update .env
nano .env
# NUCLEI_PATH=/usr/bin/nuclei

# Or
echo 'export PATH=$PATH:$HOME/go/bin' >> ~/.bashrc
```

#### 2. Port 3000 Already in Use
```bash
# Find process using port
lsof -i :3000

# Kill process
kill -9 <PID>

# Use different port
PORT=3001 npm start
```

#### 3. PM2 Won't Start
```bash
# Delete PM2 cache
pm2 kill
pm2 unstartup
pm2 startup
npm install -g pm2

# Try starting again
pm2 start ecosystem.config.js
```

#### 4. Node Modules Issues
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install

# Or use npm ci for production
npm ci --only=production
```

#### 5. Database Lock Error
```bash
# Check db file permissions
chmod 644 db/db.json

# Ensure write access
chmod 755 db/
```

#### 6. Nginx Returns 502 Bad Gateway
```bash
# Check if app is running
pm2 list

# Check Nginx logs
sudo tail -f /var/log/nginx/apdf.error.log

# Verify Nginx config
sudo nginx -t

# Test Nginx upstream
curl -v http://127.0.0.1:3000/health
```

#### 7. SSL Certificate Error
```bash
# Check certificate validity
sudo openssl x509 -in /etc/ssl/certs/example.com.crt -text -noout

# Renew Let's Encrypt
sudo certbot renew --force-renewal

# Check renewal logs
sudo tail -f /var/log/letsencrypt/letsencrypt.log
```

---

## Production Checklist

```
Pre-Deployment:
☐ Set NODE_ENV=production
☐ Generate strong JWT_SECRET (32+ characters)
☐ Configure .env with production values
☐ Set up SSL/TLS certificates
☐ Create database backups
☐ Test all API endpoints
☐ Run security audit
☐ Configure firewall
☐ Set up log rotation
☐ Configure monitoring

Deployment:
☐ Install dependencies: npm ci --only=production
☐ Create required directories (db, uploads, output, logs)
☐ Start with PM2: pm2 start ecosystem.config.js --env production
☐ Configure Nginx reverse proxy
☐ Enable Nginx: sudo systemctl enable nginx
☐ Set up SSL certificate renewal
☐ Verify health endpoint responds
☐ Test with curl/Postman

Post-Deployment:
☐ Monitor logs for errors
☐ Run load test
☐ Verify backups working
☐ Document deployment details
☐ Set up alerting/monitoring
☐ Perform security scan
☐ Archive configuration
```

---

## Performance Tuning

### Node.js Optimization

```javascript
// ecosystem.config.js
instances: 'max',  // Use all CPU cores
exec_mode: 'cluster'  // Cluster mode for load balancing
```

```bash
# Check CPU cores
nproc

# Monitor process usage
pm2 monit
```

### Database Optimization

For high-volume deployments, migrate to PostgreSQL:

```bash
sudo apt install -y postgresql
sudo -u postgres createuser apdf_user
sudo -u postgres createdb -O apdf_user apdf_db
```

### Caching Strategy

```bash
# Install Redis for caching
sudo apt install -y redis-server

# Start Redis
sudo systemctl start redis-server
sudo systemctl enable redis-server
```

---

## Conclusion

This deployment guide covers:
- Local development setup (Windows/WSL2/Kali)
- Single-server deployment (Ubuntu)
- Docker containerization
- Process management with PM2
- Reverse proxy with Nginx
- SSL/TLS security
- Logging and monitoring
- Backup and recovery
- Security hardening

For production deployments, follow the security hardening section and production checklist carefully.

---

**Deployment Guide Version:** 1.0  
**Last Updated:** January 2024
