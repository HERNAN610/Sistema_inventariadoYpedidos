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

// GET /api/usuarios/:id - Obtiene usuario existente
test('GET /api/usuarios/:id - obtiene usuario existente', async () => {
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

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1', { token });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.ok(body.data);
            assert.equal(body.data.id, 1);
            assert.equal(body.data.username, 'admin');
            assert.equal(body.data.email, 'admin@demo.local');
            assert.equal(body.data.role, 'ADMINISTRADOR');
            assert.equal('password_hash' in body.data, false);
            assert.equal('password' in body.data, false);
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// GET /api/usuarios/:id - 404 si usuario no existe
test('GET /api/usuarios/:id - 404 si usuario no existe', async () => {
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
            const response = await requestJson(baseUrl, '/api/usuarios/999', { token });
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

// GET /api/usuarios/:id - 401 sin autenticación
test('GET /api/usuarios/:id - 401 sin autenticación', async () => {
    process.env.JWT_SECRET = testSecret;

    await withServer(async (baseUrl) => {
        const response = await requestJson(baseUrl, '/api/usuarios/1');
        const body = await response.json();
        assert.equal(response.status, 401);
        assert.equal(body.success, false);
    });
});

// GET /api/usuarios/:id - 403 sin permiso (CAJERO)
test('GET /api/usuarios/:id - 403 sin permiso (CAJERO)', async () => {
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
            const response = await requestJson(baseUrl, '/api/usuarios/1', { token });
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

// GET /api/usuarios/:id - Respuesta sin password_hash
test('GET /api/usuarios/:id - respuesta sin password_hash', async () => {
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

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1', { token });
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
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});


// PUT /api/usuarios/:id - Actualiza usuario correctamente
test('PUT /api/usuarios/:id - actualiza usuario correctamente', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'admin',
        activo: 1,
        role: 'ADMINISTRADOR',
    });

    let updated = false;
    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async (id) => {
        if (updated) return createMockUser({ id: 1, username: 'updateduser', email: 'updated@demo.local', role: 'SUPERVISOR' });
        return createMockUser({ id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR' });
    };

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: false, emailExists: false });

    const originalRoleExists = usersModel.roleExists;
    usersModel.roleExists = async () => true;

    const originalUpdateUser = usersModel.updateUser;
    usersModel.updateUser = async () => {
        updated = true;
        return true;
    };

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1', {
                token,
                method: 'PUT',
                body: {
                    username: 'updateduser',
                    email: 'updated@demo.local',
                    roleId: 2,
                    active: 1,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.ok(body.data);
            assert.equal(body.data.username, 'updateduser');
            assert.equal(body.data.email, 'updated@demo.local');
            assert.equal(body.data.role, 'SUPERVISOR');
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        usersModel.checkUniqueConstraints = originalCheckUnique;
        usersModel.roleExists = originalRoleExists;
        usersModel.updateUser = originalUpdateUser;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});


// PUT /api/usuarios/:id - Rechaza username duplicado
test('PUT /api/usuarios/:id - rechaza username duplicado', async () => {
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

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: true, emailExists: false });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1', {
                token,
                method: 'PUT',
                body: {
                    username: 'existinguser',
                },
            });
            const body = await response.json();

            assert.equal(response.status, 409);
            assert.equal(body.success, false);
            assert.equal(body.message, 'El username ya existe.');
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        usersModel.checkUniqueConstraints = originalCheckUnique;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// PUT /api/usuarios/:id - Rechaza email duplicado
test('PUT /api/usuarios/:id - rechaza email duplicado', async () => {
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

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: false, emailExists: true });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1', {
                token,
                method: 'PUT',
                body: {
                    email: 'existing@demo.local',
                },
            });
            const body = await response.json();

            assert.equal(response.status, 409);
            assert.equal(body.success, false);
            assert.equal(body.message, 'El email ya existe.');
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        usersModel.checkUniqueConstraints = originalCheckUnique;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});


// PUT /api/usuarios/:id - Rechaza rol inexistente
test('PUT /api/usuarios/:id - rechaza rol inexistente', async () => {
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

    const originalRoleExists = usersModel.roleExists;
    usersModel.roleExists = async () => false;

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1', {
                token,
                method: 'PUT',
                body: {
                    roleId: 999,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.equal(body.message, 'El rol especificado no existe.');
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        usersModel.roleExists = originalRoleExists;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});

// PUT /api/usuarios/:id - Rechaza intento de cambiar contraseña
test('PUT /api/usuarios/:id - rechaza intento de cambiar contraseña', async () => {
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

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1', {
                token,
                method: 'PUT',
                body: {
                    username: 'admin',
                    email: 'admin@demo.local',
                    password: 'nuevapassword123',
                },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'password'));
            assert.equal(body.errors.find(e => e.field === 'password').message, 'No se puede modificar la contraseña mediante este endpoint.');
        });
    } finally {
        usersModel.getUserById = originalGetUserById;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});


// PUT /api/usuarios/:id - 404 si usuario no existe
test('PUT /api/usuarios/:id - 404 si usuario no existe', async () => {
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
            const response = await requestJson(baseUrl, '/api/usuarios/999', {
                token,
                method: 'PUT',
                body: {
                    username: 'updateduser',
                },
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


// PUT /api/usuarios/:id - Respuesta sin password_hash
test('PUT /api/usuarios/:id - respuesta sin password_hash', async () => {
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

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: false, emailExists: false });

    const originalUpdateUser = usersModel.updateUser;
    usersModel.updateUser = async () => true;

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios/1', {
                token,
                method: 'PUT',
                body: { username: 'updated' },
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
        usersModel.checkUniqueConstraints = originalCheckUnique;
        usersModel.updateUser = originalUpdateUser;
        authModel.findActiveUserById = originalFindActiveUserById;
        teardownMocks(mocks);
    }
});


// PUT /api/usuarios/:id - 401 sin autenticación
test('PUT /api/usuarios/:id - 401 sin autenticación', async () => {
    process.env.JWT_SECRET = testSecret;

    await withServer(async (baseUrl) => {
        const response = await requestJson(baseUrl, '/api/usuarios/1', {
            method: 'PUT',
            body: { username: 'updated' },
        });
        const body = await response.json();
        assert.equal(response.status, 401);
        assert.equal(body.success, false);
    });
});

// PUT /api/usuarios/:id - 403 sin permiso (CAJERO)
test('PUT /api/usuarios/:id - 403 sin permiso (CAJERO)', async () => {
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
            const response = await requestJson(baseUrl, '/api/usuarios/1', {
                token,
                method: 'PUT',
                body: {
                    username: 'updated',
                },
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


// GET /api/usuarios/:id - 400 si ID inválido
test('GET /api/usuarios/:id - 400 si ID inválido', async () => {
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
            const response = await requestJson(baseUrl, '/api/usuarios/abc', { token });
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

