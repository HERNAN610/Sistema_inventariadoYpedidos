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

test('GET /api/usuarios - ordenamiento ASC', async () => {
    process.env.JWT_SECRET = testSecret;

    const mockUsers = [
        createMockUser({ id: 2, username: 'supervisor01', email: 'supervisor01@demo.local', role: 'SUPERVISOR' }),
        createMockUser({ id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR' }),
    ];

    const mocks = setupMocks(mockUsers, 2);
    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestListUsers(baseUrl, token, { sortBy: 'username', sortOrder: 'ASC' });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.equal(body.data.filters.sortBy, 'username');
            assert.equal(body.data.filters.sortOrder, 'ASC');
        });
    } finally {
        teardownMocks(mocks);
    }
});

test('GET /api/usuarios - ordenamiento DESC', async () => {
    process.env.JWT_SECRET = testSecret;

    const mockUsers = [
        createMockUser({ id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR' }),
    ];

    const mocks = setupMocks(mockUsers, 1);
    try {
        await withServer(async (baseUrl) => {
            const token = createToken(1, ROLES.ADMINISTRADOR);
            const response = await requestListUsers(baseUrl, token, { sortBy: 'email', sortOrder: 'DESC' });
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.equal(body.data.filters.sortBy, 'email');
            assert.equal(body.data.filters.sortOrder, 'DESC');
        });
    } finally {
        teardownMocks(mocks);
    }
});