const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const test = require('node:test');

const app = require('../src/app');
const { PERMISSIONS, ROLES } = require('../src/config/permissions');
const authModel = require('../src/models/administracion/auth/auth.model');
const cashMovementsModel = require('../src/models/ventas/cash-movements.model');
const cashMovementsService = require('../src/services/ventas/cash-movements.service');
const {
    getConfiguredMovementRoles,
    listMovements,
    normalizeFilters,
} = cashMovementsService;
const { isValidDate } = require('../src/validators/common/rules');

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

function fakeExecutor(rows) {
    const calls = [];
    return {
        calls,
        async execute(sql, parameters) {
            calls.push({ sql, parameters });
            return [rows, []];
        },
    };
}

test('cajero movement query is restricted to turns opened by authenticated user', async () => {
    const historicalMovement = {
        id: 12,
        turno_caja_id: 44,
        usuario_id: 31,
        tipo: 'INGRESO',
    };
    const executor = fakeExecutor([historicalMovement]);
    const rows = await cashMovementsModel.listForTurnOwner(31, {}, executor);
    const [{ sql, parameters }] = executor.calls;

    assert.deepEqual(rows, [historicalMovement]);
    assert.match(sql, /INNER JOIN turnos_caja t ON t\.id = m\.turno_caja_id/);
    assert.match(sql, /t\.usuario_apertura_id = \?/);
    assert.match(sql, /m\.usuario_id = \?/);
    assert.deepEqual(parameters, [31, 31]);
    assert.doesNotMatch(sql, /t\.estado\s*=/);
});

test('cajero cannot see other operators movements even within a turn they opened', async () => {
    const movements = [
        { id: 1, turnoOwnerId: 31, usuario_id: 31 },
        { id: 2, turnoOwnerId: 31, usuario_id: 44 },
        { id: 3, turnoOwnerId: 44, usuario_id: 31 },
    ];
    const executor = {
        async execute(sql, parameters) {
            assert.match(sql, /t\.usuario_apertura_id = \?/);
            assert.match(sql, /m\.usuario_id = \?/);
            const [turnOwnerId, movementUserId] = parameters;
            return [
                movements.filter((movement) => (
                    movement.turnoOwnerId === turnOwnerId
                    && movement.usuario_id === movementUserId
                )),
                [],
            ];
        },
    };

    const rows = await cashMovementsModel.listForTurnOwner(31, {}, executor);
    assert.deepEqual(rows.map((movement) => movement.id), [1]);
});

test('turn, box, and date filters remain additional bound conditions for a cajero', async () => {
    const executor = fakeExecutor([]);
    const originalListForTurnOwner = cashMovementsModel.listForTurnOwner;
    cashMovementsModel.listForTurnOwner = (userId, filters) => (
        originalListForTurnOwner(userId, filters, executor)
    );

    try {
        const rows = await listMovements({
            authenticatedUser: { id: 31, role: ROLES.CAJERO },
            filters: {
                turnoId: '999',
                cajaId: '8',
                desde: '2026-11-01',
                hasta: '2026-11-30',
            },
        });
        const [{ sql, parameters }] = executor.calls;

        assert.deepEqual(rows, []);
        assert.match(sql, /t\.usuario_apertura_id = \?/);
        assert.match(sql, /m\.usuario_id = \?/);
        assert.match(sql, /t\.id = \?/);
        assert.match(sql, /t\.caja_id = \?/);
        assert.match(sql, /m\.fecha_movimiento >= \?/);
        assert.match(sql, /m\.fecha_movimiento <= \?/);
        assert.deepEqual(parameters, [
            31,
            31,
            999,
            8,
            '2026-11-01 00:00:00.000',
            '2026-11-30 23:59:59.999',
        ]);
        assert.equal(sql.includes('999'), false);
    } finally {
        cashMovementsModel.listForTurnOwner = originalListForTurnOwner;
    }
});

test('client user IDs are ignored and cannot replace the authenticated cashier ID', async () => {
    const executor = fakeExecutor([]);
    const originalListForTurnOwner = cashMovementsModel.listForTurnOwner;
    cashMovementsModel.listForTurnOwner = (userId, filters) => (
        originalListForTurnOwner(userId, filters, executor)
    );

    try {
        await listMovements({
            authenticatedUser: { id: 31, role: ROLES.CAJERO },
            filters: {
                usuario_id: 909,
                usuarioId: 808,
                userId: 707,
            },
        });

        const [{ sql, parameters }] = executor.calls;
        assert.match(sql, /t\.usuario_apertura_id = \?/);
        assert.match(sql, /m\.usuario_id\s*=\s*\?/);
        assert.doesNotMatch(sql, /909|808|707/);
        assert.deepEqual(parameters, [31, 31]);
    } finally {
        cashMovementsModel.listForTurnOwner = originalListForTurnOwner;
    }
});

test('a cajero can read historical closed turns and gets an empty list without owned turns', async () => {
    const closedTurnMovement = { id: 3, turno_caja_id: 22, monto: '50.00' };
    const historicalExecutor = fakeExecutor([closedTurnMovement]);
    const noTurnsExecutor = fakeExecutor([]);

    const historicalRows = await cashMovementsModel.listForTurnOwner(
        31,
        {},
        historicalExecutor,
    );
    const emptyRows = await cashMovementsModel.listForTurnOwner(
        31,
        {},
        noTurnsExecutor,
    );

    assert.deepEqual(historicalRows, [closedTurnMovement]);
    assert.deepEqual(emptyRows, []);
    assert.doesNotMatch(historicalExecutor.calls[0].sql, /t\.estado\s*=/);
});

test('authorized non-cashier roles keep global listing; disallowed roles stay forbidden', async () => {
    const originalListAll = cashMovementsModel.listAll;
    const originalListForTurnOwner = cashMovementsModel.listForTurnOwner;
    const globalRows = [{ id: 1 }, { id: 2 }];
    const globalCalls = [];
    cashMovementsModel.listAll = async (filters) => {
        globalCalls.push(filters);
        return globalRows;
    };
    cashMovementsModel.listForTurnOwner = async () => {
        throw new Error('Non-cashier role was incorrectly scoped as a cashier');
    };

    try {
        for (const role of [
            ROLES.ADMINISTRADOR,
            ROLES.SUPERVISOR,
            ROLES.AUDITOR,
            ROLES.GERENTE,
            ROLES.RESPONSABLE_CAJA,
            ROLES.CONSULTOR,
        ]) {
            const rows = await listMovements({
                authenticatedUser: { id: 50, role },
            });
            assert.deepEqual(rows, globalRows);
        }

        await assert.rejects(
            listMovements({
                authenticatedUser: { id: 51, role: ROLES.ALMACENERO },
            }),
            (error) => error.statusCode === 403,
        );
        await assert.rejects(
            listMovements({ filters: {} }),
            (error) => error.statusCode === 401,
        );

        assert.equal(globalCalls.length, 6);
        for (const permission of [
            'movimientos_caja.crear',
            'movimientos_caja.editar',
            'movimientos_caja.anular',
        ]) {
            assert.equal(PERMISSIONS[permission].includes(ROLES.CAJERO), false);
        }
    } finally {
        cashMovementsModel.listAll = originalListAll;
        cashMovementsModel.listForTurnOwner = originalListForTurnOwner;
    }
});

test('invalid or injected turn, box, and date filters are rejected before reaching SQL', async () => {
    const originalListForTurnOwner = cashMovementsModel.listForTurnOwner;
    let modelCalled = false;
    cashMovementsModel.listForTurnOwner = async () => {
        modelCalled = true;
        return [];
    };

    try {
        await assert.rejects(
            listMovements({
                authenticatedUser: { id: 31, role: ROLES.CAJERO },
                filters: { turnoId: '1 OR 1=1' },
            }),
            (error) => error.statusCode === 400,
        );
        await assert.rejects(
            listMovements({
                authenticatedUser: { id: 31, role: ROLES.CAJERO },
                filters: { cajaId: '-1' },
            }),
            (error) => error.statusCode === 400,
        );
        await assert.rejects(
            listMovements({
                authenticatedUser: { id: 31, role: ROLES.CAJERO },
                filters: { desde: 'not-a-date' },
            }),
            (error) => error.statusCode === 400,
        );
        assert.equal(modelCalled, false);
    } finally {
        cashMovementsModel.listForTurnOwner = originalListForTurnOwner;
    }
});

test('movement permission configuration fails closed when absent or invalid', () => {
    assert.deepEqual(
        getConfiguredMovementRoles(),
        PERMISSIONS['movimientos_caja.listar'],
    );

    for (const permissionMap of [
        {},
        { 'movimientos_caja.listar': null },
        { 'movimientos_caja.listar': [] },
        { 'movimientos_caja.listar': [ROLES.CAJERO, ROLES.CAJERO] },
        { 'movimientos_caja.listar': ['ROLE_NOT_CONFIGURED'] },
    ]) {
        assert.throws(
            () => getConfiguredMovementRoles(permissionMap),
            (error) => error.statusCode === 500,
        );
    }
});

test('date filters reject impossible dates and compare normalized UTC boundaries', () => {
    assert.equal(isValidDate('2026-02-30'), false);
    assert.equal(isValidDate('2026-02-30T00:00:00Z'), false);
    assert.equal(isValidDate('2026-11-30T23:59:59.123Z'), true);
    assert.equal(isValidDate('2026-11-30T23:59:59+05:00'), false);

    const filters = normalizeFilters({
        desde: '2026-11-30T23:00:00Z',
        hasta: '2026-11-30',
    });
    assert.deepEqual(filters, {
        desde: '2026-11-30 23:00:00.000',
        hasta: '2026-11-30 23:59:59.999',
    });

    assert.throws(
        () => normalizeFilters({
            desde: '2026-12-01T10:00:00Z',
            hasta: '2026-12-01T09:00:00Z',
        }),
        (error) => error.statusCode === 400,
    );
    assert.throws(
        () => normalizeFilters({ desde: '2026-02-30T00:00:00Z' }),
        (error) => error.statusCode === 400,
    );
});

test('global model query covers movements from different boxes and turns', async () => {
    const globalMovements = [
        { id: 1, turno_caja_id: 4, caja_id: 1 },
        { id: 2, turno_caja_id: 9, caja_id: 3 },
    ];
    const executor = fakeExecutor(globalMovements);
    const rows = await cashMovementsModel.listAll({}, executor);
    const [{ sql, parameters }] = executor.calls;

    assert.deepEqual(rows, globalMovements);
    assert.doesNotMatch(sql, /usuario_apertura_id/);
    assert.doesNotMatch(sql, /WHERE/);
    assert.deepEqual(parameters, []);
});

test('GET /api/ventas/movimientos-caja requires auth and permission and passes filters to the service', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindActiveUserById = authModel.findActiveUserById;
    const originalListMovements = cashMovementsService.listMovements;
    const secret = 'cash-movements-list-test-secret-with-at-least-thirty-two-characters';
    const rows = [{ id: 12, turno_caja_id: 44, tipo: 'INGRESO', monto: '25.00' }];
    const serviceCalls = [];
    let role = ROLES.CAJERO;
    process.env.JWT_SECRET = secret;
    authModel.findActiveUserById = async (id) => ({
        id,
        username: 'test-cashier',
        role,
    });
    cashMovementsService.listMovements = async (input) => {
        serviceCalls.push(input);
        return rows;
    };
    const token = jwt.sign({}, secret, { subject: '31', expiresIn: '1h' });

    try {
        await withServer(async (baseUrl) => {
            const endpoint = `${baseUrl}/api/ventas/movimientos-caja`;
            const unauthenticated = await fetch(endpoint);
            assert.equal(unauthenticated.status, 401);

            const authorized = await fetch(
                `${endpoint}?turnoId=44&cajaId=2&desde=2026-11-01&hasta=2026-11-30`,
                { headers: { authorization: `Bearer ${token}` } },
            );
            assert.equal(authorized.status, 200);
            assert.deepEqual((await authorized.json()).data, rows);
            assert.deepEqual(serviceCalls[0].authenticatedUser, {
                id: 31,
                username: 'test-cashier',
                role: ROLES.CAJERO,
            });
            assert.deepEqual({ ...serviceCalls[0].filters }, {
                turnoId: '44',
                cajaId: '2',
                desde: '2026-11-01',
                hasta: '2026-11-30',
            });

            role = 'UNAUTHORIZED_ROLE';
            const forbidden = await fetch(endpoint, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(forbidden.status, 403);
            assert.equal(serviceCalls.length, 1);
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
        cashMovementsService.listMovements = originalListMovements;
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});
