const SESSION_TOKEN_KEY = 'wms.session.token';

export function getSessionToken() {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
}

export function hasSession() {
    return Boolean(getSessionToken());
}

export function storeSessionToken(token) {
    if (typeof token !== 'string' || token.trim() === '') {
        throw new TypeError('El token de sesión no es válido.');
    }

    window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
}

export function clearSession() {
    window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
}
