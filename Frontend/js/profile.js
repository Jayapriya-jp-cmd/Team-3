/* js/profile.js - User Profile Logic */

import Auth from './auth.js';
import { $ } from './utils.js';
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

    const logoutBtnMain = $('#logout-main');
    if (logoutBtnMain) logoutBtnMain.addEventListener('click', () => Auth.logout());

    // Load User Data
    const user = Auth.getUser();
    if (user) {
        $('#profile-email').textContent = user.email;
        $('#profile-role').textContent = user.role || 'User';
        $('#profile-id').textContent = user.id || 'N/A';

        // Avatar Initial
        const initial = user.email.charAt(0).toUpperCase();
        $('.profile-avatar-large').textContent = initial;
    }
});
