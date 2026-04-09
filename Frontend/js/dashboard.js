/* js/dashboard.js - Dashboard Logic */

import API from './api.js?v=20260329';
import Auth from './auth.js';
import { $, createElement, formatDate, getStatusBadge } from './utils.js';
import { initTheme, toggleTheme } from './theme.js';

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    initTheme();
    Auth.requireAuth();

    const user = Auth.getUser();
    if (user) {
        $('#user-name').textContent = user.email;
    }

    // Logout Handler
    $('#logout-btn').addEventListener('click', (e) => {
        e.preventDefault();
        Auth.logout();
    });

    // Theme Toggle
    $('#theme-toggle').addEventListener('click', toggleTheme);

    // Load Data
    await loadDashboardData();
});

async function loadDashboardData() {
    try {
        // Fetch User Info (Verify Token)
        await API.get('/auth/me');

        // Fetch Scans History for Recent Activity
        const historyData = await API.get('/scan/history?limit=5');

        if (historyData.success) {
            updateStats(historyData.scans);
            renderRecentScans(historyData.scans);
        }

    } catch (error) {
        console.error('Failed to load dashboard data', error);
    }
}

function updateStats(scans) {
    // This is a simple client-side calculation based on recent scans
    // In a real app, you might want a dedicated /stats endpoint
    const totalScans = scans.length;
    const completedScans = scans.filter(s => s.status === 'completed').length;
    const pendingScans = scans.filter(s => ['pending', 'running'].includes(s.status)).length;

    let totalVulns = 0;
    scans.forEach(s => totalVulns += (s.totalVulnerabilities || 0));

    $('#stat-total-scans').textContent = totalScans;
    $('#stat-completed').textContent = completedScans;
    $('#stat-active').textContent = pendingScans;
    $('#stat-vulns').textContent = totalVulns;
}

function renderRecentScans(scans) {
    const tbody = $('#recent-scans-body');
    tbody.innerHTML = '';

    if (scans.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center">No recent scans found</td></tr>';
        return;
    }

    scans.forEach(scan => {
        const tr = createElement('tr');

        tr.innerHTML = `
            <td>${scan.targetName || 'Unknown Target'}</td>
            <td>${formatDate(scan.createdAt)}</td>
            <td></td>
            <td>${scan.totalVulnerabilities || 0}</td>
            <td>
                <a href="scan-details.html?id=${scan.id}" class="btn btn-secondary" style="padding: 4px 8px; font-size: 12px;">View</a>
            </td>
        `;

        // Insert Status Badge
        const statusCell = tr.children[2];
        statusCell.appendChild(getStatusBadge(scan.status));

        tbody.appendChild(tr);
    });
}
