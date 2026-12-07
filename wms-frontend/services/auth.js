
import { apiFetch } from './api.js';
import {
    clearSession,
    getSessionToken,
    storeSessionToken,
} from './session.js';

function createAuthError(message, { status, code } = {}) {
    const error = new Error(message);
    error.name = 'AuthError';
    if (status !== undefined) error.status = status;
    if (code) error.code = code;
    return error;
}

function readUser(result) {
    const user = result?.data?.user;
    const permissions = result?.data?.permissions;

    if (!result
        || typeof result !== 'object'
        || !user
        || typeof user !== 'object'
        || !Number.isSafeInteger(user.id)
        || user.id <= 0
        || typeof user.username !== 'string'
        || user.username.trim() === ''
        || typeof user.role !== 'string'
        || user.role.trim() === ''
        || !Array.isArray(permissions)
        || !permissions.every((permission) => (
            typeof permission === 'string' && permission.trim() !== ''
        ))) {
        throw createAuthError('La respuesta de autenticación no es válida.', {
            code: 'INVALID_AUTH_RESPONSE',
        });
    }

    return {
        id: user.id,
        username: user.username,
        role: user.role,
        permissions,
    };
}

export async function login(credentials) {
    const result = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
            username: credentials.username,
            password: credentials.password,
        }),
    });

    const token = result?.data?.token;
    if (typeof token !== 'string' || token.trim() === '') {
        throw createAuthError('El servidor no devolvió una sesión válida.', {
            code: 'INVALID_AUTH_RESPONSE',
        });
    }

    storeSessionToken(token);

    try {
        return await getCurrentUser();
    } catch (error) {
        clearSession();
        throw error;
    }
}

export async function getCurrentUser() {
    if (!getSessionToken()) {
        throw createAuthError('Se requiere autenticación.', {
            status: 401,
            code: 'AUTH_REQUIRED',
        });
    }

    return readUser(await apiFetch('/auth/me'));
}

export function logout() {
    clearSession();
}
