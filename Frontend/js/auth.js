/* js/auth.js - Authentication Logic */

import API from './api.js?v=20260329';

class Auth {
    static async login(email, password) {
        try {
            const response = await API.post('/auth/login', { email, password });
            if (response.success && response.token) {
                localStorage.setItem('jwt_token', response.token);
                localStorage.setItem('user', JSON.stringify(response.user));
                return { success: true };
            } else {
                return { success: false, message: response.message || 'Login failed' };
            }
        } catch (error) {
            return { success: false, message: error.message };
        }
    }

    static async register(email, password) {
        try {
            const response = await API.post('/auth/register', { email, password });
            if (response.success) {
                return { success: true };
            } else {
                return { success: false, message: response.message || 'Registration failed' };
            }
        } catch (error) {
            return { success: false, message: error.message };
        }
    }

    static logout() {
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('user');
        window.location.href = 'index.html';
    }

    static isAuthenticated() {
        return !!localStorage.getItem('jwt_token');
    }

    static getUser() {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    }

    static requireAuth() {
        if (!this.isAuthenticated()) {
            window.location.href = 'index.html';
        }
    }

    static redirectIfAuthenticated() {
        if (this.isAuthenticated()) {
            window.location.href = 'dashboard.html';
        }
    }
}

export default Auth;
