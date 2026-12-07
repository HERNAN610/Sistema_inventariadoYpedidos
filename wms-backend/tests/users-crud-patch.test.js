const assert = require('node:assert/strict');
const test = require('node:test');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = require('../src/app');
const { PERMISSIONS, ROLES } = require('../src/config/permissions');
const usersModel = require('../src/models/administracion/users/users.model');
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

async function requestJson(baseUrl, path, options = {}) {
    const { token, method = 'GET', body, headers = {} } = options;
    const url = `${baseUrl}${path}`;
    const requestHeaders = {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
    };
    return fetch(url, {
        method,
        headers: requestHeaders,
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
}

function createMockExecutor(users = [], totalRecords = users.length) {
    return {
        calls: [],
        async execute(sql, parameters) {
            this.calls.push({ sql, parameters });
            if (sql.includes('COUNT(*)')) {
                return [[{ total: totalRecords }], []];
            }
            return [users, []];
        },
    };
}

function setupMocks(mockUsers, totalRecords) {
    const executor = createMockExecutor(mockUsers, totalRecords);
    const originalListUsers = usersModel.listUsers;
    usersModel.listUsers = async (filters) => originalListUsers(filters, executor);

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    return { executor, originalListUsers, originalFindActiveUserById };
}

function teardownMocks({ originalListUsers, originalFindActiveUserById }) {
    usersModel.listUsers = originalListUsers;
    authModel.findActiveUserById = originalFindActiveUserById;
}

function createMockUser(overrides = {}) {
    return {
        id: 1,
        username: 'admin',
        email: 'admin@demo.local',
        role: 'ADMINISTRADOR',
        active: 1,
        createdAt: new Date('2026-11-15T10:30:00.000Z'),
        updatedAt: new Date(),
        ...overrides,
    };
}

﻿

// PATCH /api/usuarios/:id/estado - Desactiva usuario
test('PATCH /api/usuarios/:id/estado - desactiva usuario', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async (id) => {
        if (id === 1) return createMockUser({ id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR', active: 0 });
        return null;
    };

    const originalSetUserActive = usersModel.setUserActive;
    usersModel.setUserActive = async () => true;

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1/estado', {
                token,
                method: 'PATCH',
                body: { active: 0 },
            });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.equal(body.message, 'Usuario desactivado correctamente.');
            assert.ok(body.data);
            assert.equal(body.data.active, 0);
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        usersModel.setUserActive = originalSetUserActive;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// PATCH /api/usuarios/:id/estado - Activa usuario
test('PATCH /api/usuarios/:id/estado - activa usuario', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async (id) => {
        if (id === 1) return createMockUser({ id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR', active: 1 });
        return null;
    };

    const originalSetUserActive = usersModel.setUserActive;
    usersModel.setUserActive = async () => true;

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1/estado', {
                token,
                method: 'PATCH',
                body: { active: 1 },
            });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.equal(body.message, 'Usuario activado correctamente.');
            assert.ok(body.data);
            assert.equal(body.data.active, 1);
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        usersModel.setUserActive = originalSetUserActive;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// PATCH /api/usuarios/:id/estado - 401 sin autenticación
test('PATCH /api/usuarios/:id/estado - 401 sin autenticación', async () => {
    process.env.JWT_SECRET = testSecret;

    await withServer(async (baseUrl) => {
        const response = await requestJson(baseUrl, '/api/usuarios/1/estado', {
            method: 'PATCH',
            body: { active: 0 },
        });
        const body = await response.json();
        assert.equal(response.status, 401);
        assert.equal(body.success, false);
    });
});

// PATCH /api/usuarios/:id/estado - 403 sin permiso (CAJERO)
test('PATCH /api/usuarios/:id/estado - 403 sin permiso (CAJERO)', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'cajero01',
        activo: 1,
        role: 'CAJERO',
    });

    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async (id) => createMockUser({ id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR' });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(4, ROLES.CAJERO);
            const response = await requestJson(baseUrl, '/api/usuarios/1/estado', {
                token,
                method: 'PATCH',
                body: { active: 0 },
            });
            const body = await response.json();

            assert.equal(response.status, 403);
            assert.equal(body.success, false);
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// PATCH /api/usuarios/:id/estado - Respuesta sin password_hash
test('PATCH /api/usuarios/:id/estado - respuesta sin password_hash', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async (id) => createMockUser({ id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR' });

    const originalSetUserActive = usersModel.setUserActive;
    usersModel.setUserActive = async () => true;

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1/estado', {
                token,
                method: 'PATCH',
                body: { active: 0 },
            });
            const body = await response.json();
            const jsonStr = JSON.stringify(body);

            assert.equal(response.status, 200);
            assert.equal(jsonStr.includes('password_hash'), false);
            assert.equal(jsonStr.includes('password'), false);
            assert.equal('password_hash' in body.data, false);
            assert.equal('password' in body.data, false);
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        usersModel.setUserActive = originalSetUserActive;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});


// Desactivar no elimina físicamente - usuario sigue existiendo
test('Desactivar no elimina físicamente - usuario sigue existiendo', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    const originalGetUserById = usersModel.getUserById;
    let userActive = 1;
    usersModel.getUserById = async (id) => createMockUser({ id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR', active: userActive });

    const originalSetUserActive = usersModel.setUserActive;
    usersModel.setUserActive = async (id, active) => {
        userActive = active;
        return true;
    };

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);

            // Desactivar usuario
            const response1 = await requestJson(baseUrl, '/api/usuarios/1/estado', {
                token,
                method: 'PATCH',
                body: { active: 0 },
            });
            const body1 = await response1.json();
            assert.equal(response1.status, 200);
            assert.equal(body1.data.active, 0);

            // Verificar que el usuario aún existe (GET by ID)
            const response2 = await requestJson(baseUrl, '/api/usuarios/1', { token });
            const body2 = await response2.json();
            assert.equal(response2.status, 200);
            assert.equal(body2.data.active, 0);
            assert.equal(body2.data.username, 'admin');
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        usersModel.setUserActive = originalSetUserActive;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// PATCH /api/usuarios/:id/estado - 400 si active inválido
test('PATCH /api/usuarios/:id/estado - 400 si active inválido', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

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
            const response = await requestJson(baseUrl, '/api/usuarios/1/estado', {
                token,
                method: 'PATCH',
                body: { active: 'invalid' },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'active'));
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// PATCH /api/usuarios/:id/estado - 404 si usuario no existe
test('PATCH /api/usuarios/:id/estado - 404 si usuario no existe', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async () => null;

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/999/estado', {
                token,
                method: 'PATCH',
                body: { active: 0 },
            });
            const body = await response.json();

            assert.equal(response.status, 404);
            assert.equal(body.success, false);
            assert.equal(body.message, 'Usuario no encontrado.');
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// PATCH /api/usuarios/:id/estado - 400 si ID no numérico
test('PATCH /api/usuarios/:id/estado - 400 si ID no numérico', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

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
            const response = await requestJson(baseUrl, '/api/usuarios/abc/estado', {
                token,
                method: 'PATCH',
                body: { active: 0 },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'id'));
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

