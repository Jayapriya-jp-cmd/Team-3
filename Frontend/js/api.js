/* js/api.js - API Wrapper */

function resolveApiBaseUrl() {
    if (typeof window !== 'undefined' && typeof window.__API_BASE_URL__ === 'string' && window.__API_BASE_URL__.trim()) {
        return window.__API_BASE_URL__.trim();
    }

    if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem('api_base_url');
        if (stored && stored.trim()) {
            return stored.trim();
        }
    }

    if (typeof window !== 'undefined' && window.location && /^https?:$/.test(window.location.protocol)) {
        return window.location.origin;
    }

    return 'http://localhost:3000';
}

const API_BASE_URL = resolveApiBaseUrl().replace(/\/+$/, '');

class API {
    static get token() {
        return localStorage.getItem('jwt_token');
    }

    static get headers() {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        return headers;
    }

    static async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`;

        try {
            const response = await fetch(url, options);

            // Handle 401 Unauthorized
            if (response.status === 401) {
                localStorage.removeItem('jwt_token');
                if (!window.location.pathname.includes('index.html') && !window.location.pathname.includes('register.html')) {
                    window.location.href = 'index.html';
                }
                throw new Error('Unauthorized');
            }

            const data = await response.json();
            return data;
        } catch (error) {
            if (error instanceof TypeError) {
                throw new Error('Unable to reach API server. Verify backend is running and CORS is configured.');
            }
            console.error('API Error:', error);
            throw error;
        }
    }

    static async get(endpoint) {
        return this.request(endpoint, {
            method: 'GET',
            headers: this.headers
        });
    }

    static async post(endpoint, body) {
        return this.request(endpoint, {
            method: 'POST',
            headers: this.headers,
            body: JSON.stringify(body)
        });
    }

    static async upload(endpoint, formData) {
        // Content-Type is multipart/form-data, but fetch sets it automatically with boundary if body is FormData
        // We only add Authorization header manually
        const headers = {};
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        const url = `${API_BASE_URL}${endpoint}`;
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: headers,
                body: formData
            });

            if (response.status === 401) {
                localStorage.removeItem('jwt_token');
                window.location.href = 'index.html';
                throw new Error('Unauthorized');
            }

            return await response.json();
        } catch (error) {
            console.error('Upload Error:', error);
            throw error;
        }
    }
}

export default API;
