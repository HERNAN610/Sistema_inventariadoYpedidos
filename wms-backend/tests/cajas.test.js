const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const test = require('node:test');

const app = require('../src/app');
const authModel = require('../src/models/administracion/auth/auth.model');
const cajaModel = require('../src/models/ventas/caja.model');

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

test('caja model performs a read-only query with the schema-backed fields', async () => {
    const rows = [{
        id: 1,
        numeroCaja: 1,
        nombre: 'Caja principal',
        ubicacion: 'Mostrador principal',
        estado: 'ACTIVA',
        createdAt: '2026-12-01 10:00:00',
    }];
    let query;
    const executor = {
        async execute(sql, parameters) {
            query = { sql, parameters };
            return [rows, []];
        },
    };

    assert.deepEqual(await cajaModel.listAll(executor), rows);
    assert.match(query.sql.trim(), /^SELECT/i);
    assert.match(query.sql, /FROM cajas/);
    assert.match(query.sql, /numero_caja AS numeroCaja/);
    assert.match(query.sql, /created_at AS createdAt/);
    assert.doesNotMatch(query.sql, /\b(INSERT|UPDATE|DELETE|REPLACE)\b/i);
    assert.deepEqual(query.parameters, []);
});

test('GET /api/ventas/cajas requires authentication and cajas.listar permission', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindActiveUserById = authModel.findActiveUserById;
    const originalListAll = cajaModel.listAll;
    const secret = 'cajas-list-test-secret-with-at-least-thirty-two-characters';
    const rows = [{ id: 1, numeroCaja: 1, nombre: 'Caja principal', estado: 'ACTIVA' }];
    let role = 'CAJERO';
    let listCalls = 0;
    process.env.JWT_SECRET = secret;
    authModel.findActiveUserById = async (id) => ({
        id,
        username: 'test-user',
        role,
    });
    cajaModel.listAll = async () => {
        listCalls += 1;
        return rows;
    };
    const token = jwt.sign({}, secret, { subject: '41', expiresIn: '1h' });

    try {
        await withServer(async (baseUrl) => {
            const unauthenticated = await fetch(`${baseUrl}/api/ventas/cajas`);
            assert.equal(unauthenticated.status, 401);

            const authorized = await fetch(`${baseUrl}/api/ventas/cajas`, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(authorized.status, 200);
            assert.deepEqual((await authorized.json()).data, rows);

            role = 'UNAUTHORIZED_ROLE';
            const forbidden = await fetch(`${baseUrl}/api/ventas/cajas`, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(forbidden.status, 403);
            assert.equal(listCalls, 1);
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
        cajaModel.listAll = originalListAll;
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});
