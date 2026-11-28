const API_BASE_URL = window.WMS_API_BASE_URL || 'http://localhost:3000/api';

export async function apiFetch(path, options = {}) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
            ...(options.body && !(options.body instanceof FormData)
                ? { 'Content-Type': 'application/json' }
                : {}),
            ...options.headers,
        },
    });
    const contentType = response.headers.get('content-type') || '';
    const result = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const message = result && typeof result === 'object' && result.error
            ? result.error
            : `La solicitud falló (${response.status}).`;
        throw new Error(message);
    }

    return result;
}
