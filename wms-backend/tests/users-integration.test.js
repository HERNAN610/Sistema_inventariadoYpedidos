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

test('GET /api/usuarios - test simple sin parámetros', async () => {
    process.env.JWT_SECRET = testSecret;

    const mockUsers = [
        { id: 1, username: 'admin', email: 'admin@demo.local', role: 'ADMINISTRADOR', active: 1, createdAt: new Date(), updatedAt: new Date() },
    ];

    const executor = createMockExecutor(mockUsers, 1);
    const originalListUsers = usersModel.listUsers;
    usersModel.listUsers = async (filters) => originalListUsers(filters, executor);

    // Mockear authModel.findActiveUserById para devolver el usuario autenticado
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
            const response = await requestListUsers(baseUrl, token);
            const body = await response.json();

            console.log('Status:', response.status);
            console.log('Body:', JSON.stringify(body, null, 2));

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
        });
    } finally {
        usersModel.listUsers = originalListUsers;
        authModel.findActiveUserById = originalFindActiveUserById;
    }
});