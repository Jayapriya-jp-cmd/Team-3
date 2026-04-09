# CyberSec Dashboard Frontend

A modern, vanilla JS/CSS frontend for the Cybersecurity Dashboard API.

## 🚀 Features

- **Modern UI**: Dark/Light theme support, responsive SOC-style design.
- **Authentication**: Login & Register with JWT management.
- **Dashboard**: Real-time overview of scans and vulnerabilities.
- **Scan Management**: 
  - Drag & Drop file upload for new scans.
  - Scan history and detailed breakdown.
  - Live status polling.
- **Vulnerability Tracking**: Filterable list of security issues.

## 🛠️ Setup & Usage

### Prerequisites
- A web server to serve the static files (e.g., `Live Server` in VS Code, `python -m http.server`, `http-server`).
- The Backend API running at `http://localhost:3000`.

### Running the Frontend
1. Open the project folder in your terminal.
2. Start a local server:
   ```bash
   # Python 3
   python -m http.server 8080
   
   # Node.js http-server
   npx http-server .
   ```
3. Open your browser to `http://localhost:8080/index.html`.

### Configuration
If your backend API is running on a different port/host, update the `API_BASE_URL` in `js/api.js`:

```javascript
// js/api.js
const API_BASE_URL = 'http://your-api-host:port';
```

## 📁 Project Structure

```
frontend/
 ├── index.html       # Login Page
 ├── register.html    # Registration
 ├── dashboard.html   # Main Dashboard
 ├── scan-new.html    # Create Scan
 ├── scan-history.html# Past Scans
 ├── scan-details.html# Scan Results
 ├── bugs.html        # Vulnerabilities
 ├── profile.html     # User Settings
 ├── css/
 │   ├── main.css     # Layout & Typography
 │   ├── theme.css    # Variables (Colors, Dark Mode)
 │   └── components.css # UI Components
 └── js/
     ├── api.js       # API Wrapper
     ├── auth.js      # Auth Logic
     ├── dashboard.js # Dashboard Stats
     ├── scans.js     # Scan Management
     ├── bugs.js      # Vulnerability Rendering
     ├── theme.js     # Theme Toggling
     └── utils.js     # Helpers
```

## 🎨 Customization

- **Themes**: Edit `css/theme.css` to change color palettes for light/dark modes.
- **Components**: Reusable styles are in `css/components.css`.
