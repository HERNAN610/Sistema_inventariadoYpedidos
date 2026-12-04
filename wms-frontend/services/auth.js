
import { apiFetch } from './api.js';
import {
    clearSession,
    getSessionToken,
    storeSessionToken,
} from './session.js';

function createAuthError(message, status) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function readUser(result) {
    const user = result?.data?.user;
    const permissions = result?.data?.permissions;

    if (!user
        || !Number.isSafeInteger(user.id)
        || typeof user.username !== 'string'
        || typeof user.role !== 'string'
        || !Array.isArray(permissions)
        || !permissions.every((permission) => typeof permission === 'string')) {
        throw createAuthError('La respuesta de autenticación no es válida.', 500);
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
        throw createAuthError('El servidor no devolvió una sesión válida.', 500);
    }

    storeSessionToken(token);

    try {
        return await getCurrentUser();
    } catch (error) {
        if (error.status === 401) clearSession();
        throw error;
    }
}

export async function getCurrentUser() {
    if (!getSessionToken()) {
        throw createAuthError('Se requiere autenticación.', 401);
    }

    return readUser(await apiFetch('/auth/me'));
}

export function logout() {
    clearSession();
}
