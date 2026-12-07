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

// POST /api/usuarios - Crea usuario correctamente
test('POST /api/usuarios - crea usuario correctamente', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

    const originalRoleExists = usersModel.roleExists;
    usersModel.roleExists = async () => true;

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: false, emailExists: false });

    const originalCreateUser = usersModel.createUser;
    usersModel.createUser = async () => 2;

    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async (id) => createMockUser({ id: 2, username: 'newuser', email: 'newuser@demo.local', role: 'CAJERO' });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'newuser',
                    email: 'newuser@demo.local',
                    password: 'password123',
                    roleId: 4,
                    active: 1,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 201);
            assert.equal(body.success, true);
            assert.equal(body.message, 'Usuario creado correctamente.');
            assert.ok(body.data);
            assert.equal(body.data.id, 2);
            assert.equal(body.data.username, 'newuser');
            assert.equal(body.data.email, 'newuser@demo.local');
            assert.equal(body.data.role, 'CAJERO');
            assert.equal('password_hash' in body.data, false);
            assert.equal('password' in body.data, false);
        });
    } finally {
        usersModel.roleExists = originalRoleExists;
        usersModel.checkUniqueConstraints = originalCheckUnique;
        usersModel.createUser = originalCreateUser;
        usersModel.getUserById = originalGetUserById;
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Hash de contraseña al crear
test('POST /api/usuarios - hash de contraseña al crear', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    const originalRoleExists = usersModel.roleExists;
    usersModel.roleExists = async () => true;

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: false, emailExists: false });

    let capturedPasswordHash = null;
    const originalCreateUser = usersModel.createUser;
    usersModel.createUser = async (data) => {
        capturedPasswordHash = data.passwordHash;
        return 2;
    };

    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async (id) => createMockUser({ id: 2, username: 'newuser', email: 'newuser@demo.local', role: 'CAJERO' });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'newuser',
                    email: 'newuser@demo.local',
                    password: 'mipassword123',
                    roleId: 4,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 201);
            assert.ok(capturedPasswordHash);
            assert.ok(capturedPasswordHash.startsWith('$2b$'));
            const matches = await bcrypt.compare('mipassword123', capturedPasswordHash);
            assert.equal(matches, true);
            assert.equal(body.success, true);
        });
    } finally {
        usersModel.roleExists = originalRoleExists;
        usersModel.checkUniqueConstraints = originalCheckUnique;
        usersModel.createUser = originalCreateUser;
        usersModel.getUserById = originalGetUserById;
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Rechaza username duplicado
test('POST /api/usuarios - rechaza username duplicado', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    const originalRoleExists = usersModel.roleExists;
    usersModel.roleExists = async () => true;

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: true, emailExists: false });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'existinguser',
                    email: 'new@demo.local',
                    password: 'password123',
                    roleId: 4,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 409);
            assert.equal(body.success, false);
            assert.equal(body.message, 'El username ya existe.');
        });
    } finally {
        usersModel.roleExists = originalRoleExists;
        usersModel.checkUniqueConstraints = originalCheckUnique;
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Rechaza email duplicado
test('POST /api/usuarios - rechaza email duplicado', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    const originalRoleExists = usersModel.roleExists;
    usersModel.roleExists = async () => true;

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: false, emailExists: true });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'newuser',
                    email: 'existing@demo.local',
                    password: 'password123',
                    roleId: 4,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 409);
            assert.equal(body.success, false);
            assert.equal(body.message, 'El email ya existe.');
        });
    } finally {
        usersModel.roleExists = originalRoleExists;
        usersModel.checkUniqueConstraints = originalCheckUnique;
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Rechaza rol inexistente
test('POST /api/usuarios - rechaza rol inexistente', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    const originalRoleExists = usersModel.roleExists;
    usersModel.roleExists = async () => false;

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'newuser',
                    email: 'newuser@demo.local',
                    password: 'password123',
                    roleId: 999,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.equal(body.message, 'El rol especificado no existe.');
        });
    } finally {
        usersModel.roleExists = originalRoleExists;
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Rechaza cuerpo que no es un objeto JSON
test('POST /api/usuarios - rechaza cuerpo que no es un objeto JSON', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: ['not', 'an', 'object'],
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.equal(body.message, 'El cuerpo de la solicitud debe ser un objeto JSON.');
        });
    } finally {
        teardownMocks(mocks);
    }
});


// POST /api/usuarios - 401 sin autenticación
test('POST /api/usuarios - 401 sin autenticación', async () => {
    process.env.JWT_SECRET = testSecret;

    await withServer(async (baseUrl) => {
        const response = await requestJson(baseUrl, '/api/usuarios', {
            method: 'POST',
            body: {
                username: 'test',
                email: 'test@demo.local',
                password: 'password123',
                roleId: 4,
            },
        });
        const body = await response.json();
        assert.equal(response.status, 401);
        assert.equal(body.success, false);
    });
});

// POST /api/usuarios - 403 sin permiso (CAJERO)
test('POST /api/usuarios - 403 sin permiso (CAJERO)', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    authModel.findActiveUserById = async (userId) => ({
        id: userId,
        username: 'cajero01',
        activo: 1,
        role: 'CAJERO',
    });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(4, ROLES.CAJERO);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'test',
                    email: 'test@demo.local',
                    password: 'password123',
                    roleId: 4,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 403);
            assert.equal(body.success, false);
        });
    } finally {
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Respuesta sin password_hash
test('POST /api/usuarios - respuesta sin password_hash', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([createMockUser()], 1);

    const originalRoleExists = usersModel.roleExists;
    usersModel.roleExists = async () => true;

    const originalCheckUnique = usersModel.checkUniqueConstraints;
    usersModel.checkUniqueConstraints = async () => ({ usernameExists: false, emailExists: false });

    const originalCreateUser = usersModel.createUser;
    usersModel.createUser = async () => 2;

    const originalGetUserById = usersModel.getUserById;
    usersModel.getUserById = async (id) => createMockUser({ id: 2, username: 'newuser', email: 'newuser@demo.local', role: 'CAJERO' });

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'newuser',
                    email: 'newuser@demo.local',
                    password: 'password123',
                    roleId: 4,
                },
            });
            const body = await response.json();
            const jsonStr = JSON.stringify(body);

            assert.equal(response.status, 201);
            assert.equal(jsonStr.includes('password_hash'), false);
            assert.equal(jsonStr.includes('password'), false);
            assert.equal('password_hash' in body.data, false);
            assert.equal('password' in body.data, false);
        });
    } finally {
        usersModel.roleExists = originalRoleExists;
        usersModel.checkUniqueConstraints = originalCheckUnique;
        usersModel.createUser = originalCreateUser;
        usersModel.getUserById = originalGetUserById;
        teardownMocks(mocks);
    }
});


// POST /api/usuarios - Rechaza username vacío
test('POST /api/usuarios - rechaza username vacío', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: '',
                    email: 'test@demo.local',
                    password: 'password123',
                    roleId: 4,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'username'));
        });
    } finally {
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Rechaza email inválido
test('POST /api/usuarios - rechaza email inválido', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'testuser',
                    email: 'invalid-email',
                    password: 'password123',
                    roleId: 4,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'email'));
        });
    } finally {
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Rechaza contraseña demasiado larga (> 72 bytes)
test('POST /api/usuarios - rechaza contraseña demasiado larga', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'testuser',
                    email: 'test@demo.local',
                    password: 'a'.repeat(73),
                    roleId: 4,
                },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'password'));
        });
    } finally {
        teardownMocks(mocks);
    }
});

// POST /api/usuarios - Rechaza roleId faltante
test('POST /api/usuarios - rechaza roleId faltante', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);

    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestJson(baseUrl, '/api/usuarios', {
                token,
                method: 'POST',
                body: {
                    username: 'testuser',
                    email: 'test@demo.local',
                    password: 'password123',
                },
            });
            const body = await response.json();

            assert.equal(response.status, 400);
            assert.equal(body.success, false);
            assert.ok(body.errors.some(e => e.field === 'roleId'));
        });
    } finally {
        teardownMocks(mocks);
    }
});

