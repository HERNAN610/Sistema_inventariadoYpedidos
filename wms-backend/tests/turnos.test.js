const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const test = require('node:test');

const app = require('../src/app');
const authModel = require('../src/models/administracion/auth/auth.model');
const turnoModel = require('../src/models/ventas/turno.model');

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

test('turno model performs a read-only query using the shift schema fields', async () => {
    const rows = [{
        id: 8,
        cajaId: 2,
        cajaNumero: 2,
        cajaNombre: 'Caja secundaria',
        usuarioAperturaId: 4,
        usuarioApertura: 'cajero01',
        fechaApertura: '2026-12-01 09:00:00',
        usuarioCierreId: null,
        usuarioCierre: null,
        fechaCierre: null,
        montoInicial: '100.00',
        montoFinal: null,
        estado: 'ABIERTO',
        observacion: null,
    }];
    let query;
    const executor = {
        async execute(sql, parameters) {
            query = { sql, parameters };
            return [rows, []];
        },
    };

    assert.deepEqual(await turnoModel.listAll(executor), rows);
    assert.match(query.sql.trim(), /^SELECT/i);
    assert.match(query.sql, /FROM turnos_caja t/);
    assert.match(query.sql, /INNER JOIN cajas c/);
    assert.match(query.sql, /LEFT JOIN usuarios usuario_cierre/);
    for (const column of [
        't.caja_id AS cajaId',
        't.usuario_apertura_id AS usuarioAperturaId',
        't.fecha_apertura AS fechaApertura',
        't.usuario_cierre_id AS usuarioCierreId',
        't.fecha_cierre AS fechaCierre',
        't.monto_inicial AS montoInicial',
        't.monto_final AS montoFinal',
        't.estado',
        't.observacion',
    ]) {
        assert.ok(query.sql.includes(column), `expected query to select ${column}`);
    }
    assert.doesNotMatch(query.sql, /\b(INSERT|UPDATE|DELETE|REPLACE)\b/i);
    assert.deepEqual(query.parameters, []);
});

test('GET /api/ventas/turnos requires authentication and turnos.listar permission', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindActiveUserById = authModel.findActiveUserById;
    const originalListAll = turnoModel.listAll;
    const secret = 'turnos-list-test-secret-with-at-least-thirty-two-characters';
    const rows = [{ id: 8, cajaId: 2, estado: 'ABIERTO' }];
    let role = 'CAJERO';
    let listCalls = 0;
    process.env.JWT_SECRET = secret;
    authModel.findActiveUserById = async (id) => ({
        id,
        username: 'test-user',
        role,
    });
    turnoModel.listAll = async () => {
        listCalls += 1;
        return rows;
    };
    const token = jwt.sign({}, secret, { subject: '41', expiresIn: '1h' });

    try {
        await withServer(async (baseUrl) => {
            const unauthenticated = await fetch(`${baseUrl}/api/ventas/turnos`);
            assert.equal(unauthenticated.status, 401);

            const authorized = await fetch(`${baseUrl}/api/ventas/turnos`, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(authorized.status, 200);
            assert.deepEqual((await authorized.json()).data, rows);

            role = 'UNAUTHORIZED_ROLE';
            const forbidden = await fetch(`${baseUrl}/api/ventas/turnos`, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(forbidden.status, 403);
            assert.equal(listCalls, 1);
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
        turnoModel.listAll = originalListAll;
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});
