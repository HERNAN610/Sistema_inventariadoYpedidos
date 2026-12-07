const assert = require('node:assert/strict');
const test = require('node:test');
const jwt = require('jsonwebtoken');

const app = require('../src/app');
const { PERMISSIONS, ROLES } = require('../src/config/permissions');
const authModel = require('../src/models/administracion/auth/auth.model');

const testSecret = 'test-secret-with-at-least-thirty-two-characters';

async function withServer(callback) {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));

    try {
        const address = server.address();
        await callback(`http://127.0.0.1:${address.port}`);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
}

function createToken(userId, role = ROLES.ADMINISTRADOR) {
    return jwt.sign({ role, username: `user-${userId}` }, testSecret, {
        subject: String(userId),
        expiresIn: '1h',
    });
}

async function requestListUsers(baseUrl, token, queryParams = {}) {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(queryParams)) {
        if (value !== undefined && value !== null && value !== '') {
            searchParams.set(key, String(value));
        }
    }
    const queryString = searchParams.toString();
    const url = `${baseUrl}/api/usuarios${queryString ? `?${queryString}` : ''}`;
    return fetch(url, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
    });
}

test('GET /api/usuarios - página 0 rechazada con 400', async () => {
    process.env.JWT_SECRET = testSecret;

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestListUsers(baseUrl, token, { page: 0 });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'page'));
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
    }
});

test('GET /api/usuarios - límite no permitido rechazado con 400', async () => {
    process.env.JWT_SECRET = testSecret;

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestListUsers(baseUrl, token, { limit: 15 });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'limit'));
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
    }
});

test('GET /api/usuarios - rol inexistente rechazado con 400', async () => {
    process.env.JWT_SECRET = testSecret;

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestListUsers(baseUrl, token, { role: 'ROLE_INEXISTENTE' });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'role'));
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
    }
});