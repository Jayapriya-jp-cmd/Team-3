/* js/scans.js - Scan Management Logic */

import API from './api.js?v=20260329';
import Auth from './auth.js';
import { $, createElement, formatDate, getStatusBadge, getSeverityBadge, showToast } from './utils.js';
import { initTheme, toggleTheme } from './theme.js';

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    Auth.requireAuth();

    // Theme Toggle
    const themeBtn = $('#theme-toggle');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

    // Logout
    const logoutBtn = $('#logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => Auth.logout());

    // Router
    const path = window.location.pathname;
    if (path.includes('scan-new.html')) initNewScan();
    else if (path.includes('scan-history.html')) initScanHistory();
    else if (path.includes('scan-details.html')) initScanDetails();
});

// --- New Scan Page ---
function initNewScan() {
    const form = $('#new-scan-form');
    const dropZone = $('#drop-zone');
    const fileInput = $('#targetFile');
    const fileLabel = $('#file-label');

    // Drag & Drop
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            fileInput.files = e.dataTransfer.files;
            updateFileLabel(fileInput.files[0]);
        }
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) updateFileLabel(fileInput.files[0]);
    });

    function updateFileLabel(file) {
        fileLabel.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
        fileLabel.style.color = 'var(--text-primary)';
        fileLabel.style.fontWeight = 'bold';
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const targetName = $('#targetName').value;
        const file = fileInput.files[0];

        if (!file) {
            showToast('Please select a file to upload', 'error');
            return;
        }

        const formData = new FormData();
        formData.append('targetName', targetName);
        formData.append('targetFile', file);

        const btn = form.querySelector('button[type="submit"]');
        const originalText = btn.textContent;

        try {
            btn.textContent = 'Initiating Scan...';
            btn.disabled = true;

            const response = await API.upload('/scan', formData);

            if (response.success) {
                showToast('Scan initiated successfully!', 'success');
                setTimeout(() => {
                    window.location.href = `scan-details.html?id=${response.scanId}`;
                }, 1000);
            } else {
                showToast(response.message || 'Scan initiation failed', 'error');
                btn.textContent = originalText;
                btn.disabled = false;
            }
        } catch (error) {
            showToast('Failed to start scan', 'error');
            btn.textContent = originalText;
            btn.disabled = false;
        }
    });
}

// --- Scan History Page ---
async function initScanHistory() {
    const tbody = $('#scan-history-body');

    try {
        const response = await API.get('/scan/history?limit=50'); // Reasonable limit

        if (response.success) {
            tbody.innerHTML = '';
            if (response.scans.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" class="text-center">No scans found</td></tr>';
                return;
            }

            response.scans.forEach(scan => {
                const tr = createElement('tr');
                tr.innerHTML = `
                    <td>${scan.targetName || 'Unknown'}</td>
                    <td>${formatDate(scan.createdAt)}</td>
                    <td></td>
                    <td>${scan.totalVulnerabilities || 0}</td>
                    <td>
                        <a href="scan-details.html?id=${scan.id}" class="btn btn-secondary" style="padding: 4px 8px; font-size: 12px;">Details</a>
                    </td>
                `;
                tr.children[2].appendChild(getStatusBadge(scan.status));
                tbody.appendChild(tr);
            });
        }
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="color: var(--status-failed)">Failed to load history</td></tr>';
    }
}

// --- Scan Details Page ---
async function initScanDetails() {
    const params = new URLSearchParams(window.location.search);
    const scanId = params.get('id');

    if (!scanId) {
        window.location.href = 'scan-history.html';
        return;
    }

    $('#scan-id-display').textContent = `ID: ${scanId}`;

    // Poll for status
    await loadScanDetails(scanId);

    // Simple polling mechanism
    const poller = setInterval(async () => {
        const status = $('#scan-status').textContent.toLowerCase();
        if (status === 'completed' || status === 'failed' || status === 'terminated') {
            clearInterval(poller);
        } else {
            await loadScanDetails(scanId, false); // false = don't clear list to avoid flicker
        }
    }, 5000);
}

async function loadScanDetails(scanId, fullRender = true) {
    try {
        const response = await API.get(`/scan/info/${scanId}`);

        if (response.success) {
            const info = response.scanInfo;

            // Header Stats
            $('#scan-target').textContent = info.targetName;
            $('#scan-status').innerHTML = '';
            $('#scan-status').appendChild(getStatusBadge(info.status));
            $('#scan-targets-count').textContent = info.targetCount;
            $('#scan-vuln-count').textContent = info.totalVulnerabilities;

            // Severity Breakdown
            if (info.severityBreakdown) {
                // Helper to safely get count from value which might be a number or object
                const getCount = (val) => {
                    if (typeof val === 'number') return val;
                    if (typeof val === 'object' && val !== null) return val.count || val.value || 0;
                    return 0;
                };

                $('#count-critical').textContent = getCount(info.severityBreakdown.critical);
                $('#count-high').textContent = getCount(info.severityBreakdown.high);
                $('#count-medium').textContent = getCount(info.severityBreakdown.medium);
                $('#count-low').textContent = getCount(info.severityBreakdown.low);
                $('#count-info').textContent = getCount(info.severityBreakdown.info);
            }

            // Vulnerabilities List
            if (fullRender || info.vulnerabilities.length > document.querySelectorAll('#vuln-list tr').length) {
                renderVulnerabilities(info.vulnerabilities);
            }
        }
    } catch (error) {
        console.error('Failed to load scan details', error);
    }
}

function renderVulnerabilities(vulns) {
    const tbody = $('#vuln-list');
    tbody.innerHTML = '';

    if (!vulns || vulns.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center">No vulnerabilities found yet</td></tr>';
        return;
    }

    vulns.forEach(v => {
        const tr = createElement('tr');
        tr.innerHTML = `
            <td></td>
            <td>${v.templateName || v.id}</td>
            <td>${v.host}</td>
            <td style="max-width: 300px; white-space: nowrap; overflow-x: auto; text-overflow: clip;">${v.description || 'N/A'}</td>
        `;
        tr.children[0].appendChild(getSeverityBadge(v.severity));
        tbody.appendChild(tr);
    });
}
