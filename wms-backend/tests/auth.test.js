const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const test = require('node:test');

const app = require('../src/app');
const { PERMISSIONS, ROLES } = require('../src/config/permissions');
const authModel = require('../src/models/administracion/auth/auth.model');
const { requireAuth } = require('../src/middlewares/auth.middleware');

function expectedPermissionsForRole(role) {
    return Object.entries(PERMISSIONS)
        .filter(([, allowedRoles]) => (
            Array.isArray(allowedRoles) && allowedRoles.includes(role)
        ))
        .map(([permission]) => permission)
        .sort();
}

const testSecret = 'test-secret-with-at-least-thirty-two-characters';

function makeResponse() {
    return {
        statusCode: 200,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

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

async function getCurrentUser(baseUrl, token) {
    const headers = token ? { authorization: `Bearer ${token}` } : {};
    return fetch(`${baseUrl}/api/auth/me`, { headers });
}

async function invokeAuth(authorization, user) {
    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async () => user;

    const req = {
        get(name) {
            return name.toLowerCase() === 'authorization' ? authorization : undefined;
        },
    };
    const res = makeResponse();
    let nextError = null;
    let nextCalled = false;

    try {
        await requireAuth(req, res, (error) => {
            nextError = error || null;
            nextCalled = true;
        });
        return { req, res, nextError, nextCalled };
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
    }
}

test('GET /api/auth/me rejects a request without a token', async () => {
    await withServer(async (baseUrl) => {
        const response = await getCurrentUser(baseUrl);
        const body = await response.json();

        assert.equal(response.status, 401);
        assert.equal(body.success, false);
        assert.deepEqual(body.errors, []);
    });
});

test('GET /api/auth/me rejects a malformed token', async () => {
    process.env.JWT_SECRET = testSecret;

    await withServer(async (baseUrl) => {
        const response = await getCurrentUser(baseUrl, 'not-a-valid-jwt');
        const body = await response.json();

        assert.equal(response.status, 401);
        assert.equal(body.success, false);
    });
});

test('GET /api/auth/me returns safe active-user fields and the database role', async () => {
    const originalFindActiveUserById = authModel.findActiveUserById;
    let activeUserQuery;
    authModel.findActiveUserById = (id) => originalFindActiveUserById(id, {
        async execute(query, parameters) {
            activeUserQuery = { query, parameters };
            return [[{
                id,
                username: 'current-user',
                activo: 1,
                role: 'CAJERO',
            }], []];
        },
    });
    process.env.JWT_SECRET = testSecret;
    const token = jwt.sign({ role: 'ADMINISTRADOR', username: 'client-value' }, testSecret, {
        subject: '27',
        expiresIn: '1h',
    });

    try {
        await withServer(async (baseUrl) => {
            const response = await getCurrentUser(baseUrl, token);
            const body = await response.json();

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.deepEqual(body.data.user, {
                id: 27,
                username: 'current-user',
                role: 'CAJERO',
            });
            assert.deepEqual(Object.keys(body.data.user).sort(), ['id', 'role', 'username']);
            assert.ok(Array.isArray(body.data.permissions));
            assert.ok(body.data.permissions.every((permission) => typeof permission === 'string'));
            assert.deepEqual(body.data.permissions, expectedPermissionsForRole('CAJERO'));
            assert.equal(body.data.permissions.includes('usuarios.crear'), false);
            assert.equal(JSON.stringify(body).includes(token), false);
            assert.equal(JSON.stringify(body).includes('ADMINISTRADOR'), false);
            assert.match(activeUserQuery.query, /r\.nombre_rol AS role/);
            assert.match(activeUserQuery.query, /u\.activo = 1/);
            assert.deepEqual(activeUserQuery.parameters, [27]);
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
    }
});

test('GET /api/auth/me returns permissions matching the RBAC matrix for every defined role', async () => {
    const originalFindActiveUserById = authModel.findActiveUserById;
    process.env.JWT_SECRET = testSecret;
    let activeRole = null;

    authModel.findActiveUserById = async (id) => ({
        id,
        username: `user-${activeRole.toLowerCase()}`,
        activo: 1,
        role: activeRole,
    });

    try {
        await withServer(async (baseUrl) => {
            const token = jwt.sign({}, testSecret, { subject: '15', expiresIn: '1h' });

            for (const role of Object.values(ROLES)) {
                activeRole = role;
                const response = await getCurrentUser(baseUrl, token);
                const body = await response.json();

                assert.equal(response.status, 200);
                assert.equal(body.success, true);
                assert.equal(body.data.user.role, role);
                assert.ok(Array.isArray(body.data.permissions));
                assert.ok(body.data.permissions.every((permission) => typeof permission === 'string'));
                assert.deepEqual(body.data.permissions, expectedPermissionsForRole(role));
            }
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
    }
});

test('GET /api/auth/me rejects tokens for users missing or inactive in MySQL', async () => {
    const originalFindActiveUserById = authModel.findActiveUserById;
    authModel.findActiveUserById = async () => null;
    process.env.JWT_SECRET = testSecret;
    const token = jwt.sign({}, testSecret, { subject: '999999', expiresIn: '1h' });

    try {
        await withServer(async (baseUrl) => {
            const response = await getCurrentUser(baseUrl, token);
            const body = await response.json();

            assert.equal(response.status, 401);
            assert.equal(body.success, false);
            assert.match(body.message, /no existe o está inactivo/);
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
    }
});

test('authentication rejects missing and malformed bearer tokens with 401', async () => {
    process.env.JWT_SECRET = testSecret;

    const missing = await invokeAuth(undefined, null);
    const malformed = await invokeAuth('Basic abc', null);

    assert.equal(missing.res.statusCode, 401);
    assert.equal(missing.res.body.success, false);
    assert.deepEqual(missing.res.body.errors, []);
    assert.equal(malformed.res.statusCode, 401);
});

test('authentication rejects invalid and expired tokens with 401', async () => {
    process.env.JWT_SECRET = testSecret;

    const invalid = await invokeAuth('Bearer not-a-jwt', null);
    const expiredToken = jwt.sign({}, testSecret, {
        subject: '7',
        expiresIn: -1,
    });
    const expired = await invokeAuth(`Bearer ${expiredToken}`, null);

    assert.equal(invalid.res.statusCode, 401);
    assert.equal(expired.res.statusCode, 401);
    assert.match(expired.res.body.message, /no es válido o expiró/);
});

test('authentication rejects missing or inactive database users', async () => {
    process.env.JWT_SECRET = testSecret;
    const token = jwt.sign({}, testSecret, { subject: '7', expiresIn: '1h' });
    const result = await invokeAuth(`Bearer ${token}`, null);

    assert.equal(result.res.statusCode, 401);
    assert.match(result.res.body.message, /no existe o está inactivo/);
});

test('authentication resolves current role from the active-user model', async () => {
    process.env.JWT_SECRET = testSecret;
    const token = jwt.sign({ role: 'OBSOLETE' }, testSecret, {
        subject: '7',
        expiresIn: '1h',
    });
    const result = await invokeAuth(`Bearer ${token}`, {
        id: 7,
        username: 'operator',
        role: 'ALMACENERO',
    });

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError, null);
    assert.deepEqual(result.req.user, {
        id: 7,
        username: 'operator',
        role: 'ALMACENERO',
    });
});

test('POST /api/auth/login validates input and rejects wrong credentials', async () => {
    const originalFindByUsername = authModel.findByUsername;
    authModel.findByUsername = async () => null;
    process.env.JWT_SECRET = testSecret;

    try {
        await withServer(async (baseUrl) => {
            const invalidResponse = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ username: '', password: '' }),
            });
            const invalidBody = await invalidResponse.json();
            assert.equal(invalidResponse.status, 400);
            assert.equal(invalidBody.success, false);
            assert.equal(invalidBody.errors.length, 2);

            const response = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ username: 'nobody', password: 'bad-password' }),
            });
            const body = await response.json();
            assert.equal(response.status, 401);
            assert.equal(body.success, false);
            assert.equal(body.message, 'Usuario o contraseña incorrectos.');
        });
    } finally {
        authModel.findByUsername = originalFindByUsername;
    }
});

test('login rejects inactive accounts and incorrect passwords', async () => {
    const originalFindByUsername = authModel.findByUsername;
    const passwordHash = await bcrypt.hash('correct-local-password', 4);
    let active = false;
    authModel.findByUsername = async () => ({
        id: 21,
        username: 'inactive-user',
        password_hash: passwordHash,
        activo: active ? 1 : 0,
        role: 'ASISTENTE',
    });
    process.env.JWT_SECRET = testSecret;

    try {
        await withServer(async (baseUrl) => {
            const postLogin = (password) => fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ username: 'inactive-user', password }),
            });

            const inactiveResponse = await postLogin('correct-local-password');
            assert.equal(inactiveResponse.status, 401);

            active = true;
            const wrongPasswordResponse = await postLogin('wrong-local-password');
            assert.equal(wrongPasswordResponse.status, 401);
            assert.equal(
                (await wrongPasswordResponse.json()).message,
                'Usuario o contraseña incorrectos.',
            );
        });
    } finally {
        authModel.findByUsername = originalFindByUsername;
    }
});

test('POST /api/auth/login returns a subject-based expiring token and safe user data', async () => {
    const originalFindByUsername = authModel.findByUsername;
    const passwordHash = await bcrypt.hash('local-test-password', 4);
    authModel.findByUsername = async () => ({
        id: 17,
        username: 'local-user',
        password_hash: passwordHash,
        activo: 1,
        role: 'CAJERO',
    });
    process.env.JWT_SECRET = testSecret;
    process.env.JWT_EXPIRES_IN = '15m';

    try {
        await withServer(async (baseUrl) => {
            const response = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    username: 'local-user',
                    password: 'local-test-password',
                }),
            });
            const body = await response.json();
            const payload = jwt.verify(body.data.token, testSecret);

            assert.equal(response.status, 200);
            assert.equal(body.success, true);
            assert.equal(payload.sub, '17');
            assert.ok(payload.exp > payload.iat);
            assert.equal(payload.exp - payload.iat, 15 * 60);
            assert.equal(payload.role, undefined);
            assert.deepEqual(body.data.user, {
                id: 17,
                username: 'local-user',
                role: 'CAJERO',
            });
            assert.equal(JSON.stringify(body).includes('password_hash'), false);
        });
    } finally {
        authModel.findByUsername = originalFindByUsername;
        delete process.env.JWT_EXPIRES_IN;
    }
});

test('login rejects invalid demo bcrypt markers as bad credentials', async () => {
    const originalFindByUsername = authModel.findByUsername;
    authModel.findByUsername = async () => ({
        id: 1,
        username: 'admin',
        password_hash: '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000',
        activo: 1,
        role: 'ADMINISTRADOR',
    });
    process.env.JWT_SECRET = testSecret;

    try {
        await withServer(async (baseUrl) => {
            const response = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ username: 'admin', password: 'anything' }),
            });
            assert.equal(response.status, 401);
        });
    } finally {
        authModel.findByUsername = originalFindByUsername;
    }
});
