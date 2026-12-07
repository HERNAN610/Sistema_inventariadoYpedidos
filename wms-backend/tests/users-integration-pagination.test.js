const assert = require('node:assert/strict');
const test = require('node:test');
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

test('GET /api/usuarios - paginación página 2 con límite 20', async () => {
    process.env.JWT_SECRET = testSecret;

    const mockUsers = Array.from({ length: 25 }, (_, i) => ({
        id: i + 1,
        username: `user${i + 1}`,
        email: `user${i + 1}@demo.local`,
        role: 'CAJERO',
        active: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
    }));

    const mocks = setupMocks(mockUsers.slice(20, 25), 25);
    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestListUsers(baseUrl, token, { page: 2, limit: 20 });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.equal(body.data.users.length, 5);
            assert.deepEqual(body.data.pagination, {
                page: 2,
                limit: 20,
                totalRecords: 25,
                totalPages: 2,
                hasNextPage: false,
                hasPreviousPage: true,
            });
        });
    } finally {
        teardownMocks(mocks);
    }
});

test('GET /api/usuarios - paginación página 1 con límite 50', async () => {
    process.env.JWT_SECRET = testSecret;

    const mockUsers = Array.from({ length: 60 }, (_, i) => ({
        id: i + 1,
        username: `user${i + 1}`,
        email: `user${i + 1}@demo.local`,
        role: 'CAJERO',
        active: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
    }));

    const mocks = setupMocks(mockUsers.slice(0, 50), 60);
    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestListUsers(baseUrl, token, { page: 1, limit: 50 });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.equal(body.data.users.length, 50);
            assert.deepEqual(body.data.pagination, {
                page: 1,
                limit: 50,
                totalRecords: 60,
                totalPages: 2,
                hasNextPage: true,
                hasPreviousPage: false,
            });
        });
    } finally {
        teardownMocks(mocks);
    }
});

test('GET /api/usuarios - página sin resultados', async () => {
    process.env.JWT_SECRET = testSecret;

    const mocks = setupMocks([], 0);
    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestListUsers(baseUrl, token, { page: 999, limit: 10 });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.deepEqual(body.data.users, []);
            assert.deepEqual(body.data.pagination, {
                page: 999,
                limit: 10,
                totalRecords: 0,
                totalPages: 1,
                hasNextPage: false,
                hasPreviousPage: true,
            });
        });
    } finally {
        teardownMocks(mocks);
    }
});