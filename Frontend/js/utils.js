/* js/utils.js - Helper Functions */

export function $(selector) {
    return document.querySelector(selector);
}

export function $$(selector) {
    return document.querySelectorAll(selector);
}

export function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString();
}

export function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
}

export function showToast(message, type = 'success') {
    let container = $('.toast-container');
    if (!container) {
        container = createElement('div', 'toast-container');
        document.body.appendChild(container);
    }

    const toast = createElement('div', `toast ${type}`, message);

    // Icon based on type
    const icon = createElement('span', 'toast-icon', type === 'success' ? '✓' : '⚠');
    toast.prepend(icon);

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

export function getStatusBadge(status) {
    const span = createElement('span', `badge status-${status.toLowerCase()}`, status);
    const dot = createElement('span', 'badge-dot');
    dot.style.backgroundColor = 'currentColor';
    span.prepend(dot);
    return span;
}

export function getSeverityBadge(severity) {
    return createElement('span', `badge severity-${severity.toLowerCase()}`, severity);
}

export function showModal(title, content) {
    let backdrop = $('.modal-backdrop');
    if (!backdrop) {
        backdrop = createElement('div', 'modal-backdrop');
        const modal = createElement('div', 'modal');
        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) closeModal();
        });
    }

    const modal = backdrop.querySelector('.modal');
    modal.innerHTML = `
        <div class="modal-header">
            <h3 class="modal-title">${title}</h3>
            <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
            ${content}
        </div>
        <div class="modal-footer">
            <button class="btn btn-primary modal-close-btn">Close</button>
        </div>
    `;

    const closeBtns = modal.querySelectorAll('.modal-close, .modal-close-btn');
    closeBtns.forEach(btn => btn.addEventListener('click', closeModal));

    // Force reflow
    backdrop.offsetHeight;
    backdrop.classList.add('show');
}

export function closeModal() {
    const backdrop = $('.modal-backdrop');
    if (backdrop) {
        backdrop.classList.remove('show');
    }
}
