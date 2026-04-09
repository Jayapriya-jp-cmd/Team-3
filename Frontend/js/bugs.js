/* js/bugs.js - Vulnerability Management Logic */

import API from './api.js?v=20260329';
import Auth from './auth.js';
import { $, createElement, getSeverityBadge, showModal } from './utils.js';
import { initTheme, toggleTheme } from './theme.js';

document.addEventListener('DOMContentLoaded', async () => {
    initTheme();
    Auth.requireAuth();

    // Theme Toggle
    const themeBtn = $('#theme-toggle');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

    // Logout
    const logoutBtn = $('#logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => Auth.logout());

    // Filters
    const severitySelect = $('#severity-filter');
    const scanIdInput = $('#scan-id-filter');
    const filterBtn = $('#apply-filter');

    if (filterBtn) {
        filterBtn.addEventListener('click', () => loadVulnerabilities());
    }

    // Initial Load
    await loadVulnerabilities();
});

async function loadVulnerabilities() {
    const tbody = $('#vuln-body');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center"><div class="spinner spinner-dark" style="margin: 0 auto;"></div></td></tr>';

    const severity = $('#severity-filter').value;
    const scanId = $('#scan-id-filter').value.trim();

    const severities = severity === 'all'
        ? ['critical', 'high', 'medium', 'low', 'info-level']
        : [severity];

    try {
        let allVulns = [];

        const promises = severities.map(async (sev) => {
            let endpoint = `/bug/${sev}`;
            if (scanId) {
                endpoint += `?scanId=${scanId}`;
            }
            try {
                const response = await API.get(endpoint);
                return response.success ? response.vulnerabilities : [];
            } catch (err) {
                console.warn(`Failed to fetch ${sev} bugs`, err);
                return [];
            }
        });

        const results = await Promise.all(promises);
        results.forEach(vulns => allVulns = allVulns.concat(vulns));

        renderVulnerabilities(allVulns);

    } catch (error) {
        console.error('Failed to load vulnerabilities', error);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="color: var(--status-failed)">Failed to load data</td></tr>';
    }
}

function renderVulnerabilities(vulns) {
    const tbody = $('#vuln-body');
    tbody.innerHTML = '';

    if (vulns.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center">No vulnerabilities found</td></tr>';
        return;
    }

    vulns.forEach(v => {
        const tr = createElement('tr');
        tr.innerHTML = `
            <td></td>
            <td>${v.templateName || v.templateId}</td>
            <td>${v.host}</td>
            <td>${v.scanId}</td>
            <td></td>
        `;

        // Severity Badge
        tr.children[0].appendChild(getSeverityBadge(v.severity));

        // View Button
        const btn = createElement('button', 'btn btn-secondary', 'View');
        btn.style.fontSize = '11px';
        btn.style.padding = '2px 6px';

        btn.addEventListener('click', () => {
            const content = `
                <div class="form-group">
                    <label class="form-label">Vulnerability Name</label>
                    <div class="form-control" style="background: var(--bg-body); border: none;">${v.templateName || v.templateId}</div>
                </div>
                <div class="form-group">
                    <label class="form-label">Severity</label>
                    <div style="margin-bottom: 8px;">${getSeverityBadge(v.severity).outerHTML}</div>
                </div>
                <div class="form-group">
                    <label class="form-label">Host / location</label>
                    <div class="form-control" style="background: var(--bg-body); border: none;">${v.host}</div>
                </div>
                <div class="form-group">
                    <label class="form-label">Description</label>
                    <div class="form-control" style="background: var(--bg-body); border: none; height: auto; min-height: 40px; white-space: pre-wrap;">${v.description || 'No description provided.'}</div>
                </div>
                <div class="form-group">
                    <label class="form-label">Scan ID</label>
                    <div class="form-control" style="background: var(--bg-body); border: none;">${v.scanId}</div>
                </div>
            `;
            showModal('Vulnerability Details', content);
        });

        tr.children[4].appendChild(btn);

        tbody.appendChild(tr);
    });
}
