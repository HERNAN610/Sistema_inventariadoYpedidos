import { clearSession, getSessionToken } from './session.js';

const API_BASE_URL = window.WMS_API_BASE_URL || 'http://localhost:3000/api';

export async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const hasJsonBody = options.body
        && !(options.body instanceof FormData)
        && !headers.has('Content-Type');

    if (hasJsonBody) {
        headers.set('Content-Type', 'application/json');
    }

    if (path !== '/auth/login' && path !== '/health'
        && !headers.has('Authorization')) {
        const token = getSessionToken();
        if (token) headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
    });
    const contentType = response.headers.get('content-type') || '';
    const responseText = await response.text();
    const result = responseText
        ? contentType.includes('application/json')
            ? JSON.parse(responseText)
            : responseText
        : null;

    if (!response.ok) {
        const message = result && typeof result === 'object'
            && (result.message || result.error)
            ? result.message || result.error
            : `La solicitud falló (${response.status}).`;
        const error = new Error(message);
        error.status = response.status;
        error.errors = result && typeof result === 'object'
            && Array.isArray(result.errors)
            ? result.errors
            : [];

        if (response.status === 401 && path !== '/auth/login') {
            clearSession();
            window.dispatchEvent(new Event('wms:session-expired'));
        }

        throw error;
    }

    return result;
}
