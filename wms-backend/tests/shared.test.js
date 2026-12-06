const assert = require('node:assert/strict');
const test = require('node:test');

const pool = require('../src/config/db');
const auditModel = require('../src/models/administracion/audit.model');
const auditService = require('../src/services/administracion/audit.service');
const {
    isFiniteNumber,
    isMoneyAmount,
    isOptionalString,
    isPositiveInteger,
    isPositiveQuantity,
    isRequiredString,
    isValidDate,
    isValidSearchTerm,
    parsePagination,
} = require('../src/validators/common/rules');

test('common validation rules cover IDs, text, quantities, money, dates, pagination, and search', () => {
    assert.equal(isPositiveInteger('12'), true);
    assert.equal(isPositiveInteger('0'), false);
    assert.equal(isPositiveInteger('1.5'), false);
    assert.equal(isRequiredString('name', 20), true);
    assert.equal(isRequiredString('  ', 20), false);
    assert.equal(isOptionalString(undefined, 20), true);
    assert.equal(isOptionalString('too long', 3), false);
    assert.equal(isFiniteNumber('12.5'), true);
    assert.equal(isFiniteNumber(''), false);
    assert.equal(isPositiveQuantity('3'), true);
    assert.equal(isPositiveQuantity('1.2'), false);
    assert.equal(isMoneyAmount('120.50'), true);
    assert.equal(isMoneyAmount('120.555'), false);
    assert.equal(isValidDate('2026-02-28'), true);
    assert.equal(isValidDate('2026-02-30'), false);
    assert.equal(isValidDate('2026-02-30T00:00:00Z'), false);
    assert.equal(isValidDate('2024-02-29T23:59:59.123Z'), true);
    assert.deepEqual(parsePagination({ page: '2', limit: '25' }), {
        valid: true,
        page: 2,
        limit: 25,
    });
    assert.equal(parsePagination({ page: '0' }).valid, false);
    assert.equal(isValidSearchTerm('producto arroz'), true);
    assert.equal(isValidSearchTerm('producto\u0000arroz'), false);
});

test('new pool connections initialize the MySQL session timezone to UTC', () => {
    const connectionListener = pool.listeners('connection')[0];
    let executedSql;
    let destroyed = false;

    connectionListener({
        query(sql, callback) {
            executedSql = sql;
            callback(null);
        },
        destroy() {
            destroyed = true;
        },
    });

    assert.equal(executedSql, "SET time_zone = '+00:00'");
    assert.equal(destroyed, false);
});

test('a connection is discarded and the failure logged when UTC setup fails', () => {
    const connectionListener = pool.listeners('connection')[0];
    const failure = new Error('timezone setup failed');
    const originalConsoleError = console.error;
    const loggedErrors = [];
    let destroyed = false;
    console.error = (...args) => loggedErrors.push(args);

    try {
        connectionListener({
            query(sql, callback) {
                callback(failure);
            },
            destroy() {
                destroyed = true;
            },
        });
    } finally {
        console.error = originalConsoleError;
    }

    assert.equal(destroyed, true);
    assert.equal(loggedErrors.length, 1);
    assert.equal(loggedErrors[0][1], failure);
});

test('audit service writes only schema-backed fields and removes sensitive data keys', async () => {
    const originalCreateAudit = auditModel.createAudit;
    const executor = { name: 'transaction-connection' };
    let receivedRecord;
    let receivedExecutor;
    auditModel.createAudit = async (record, passedExecutor) => {
        receivedRecord = record;
        receivedExecutor = passedExecutor;
        return 42;
    };

    try {
        const id = await auditService.recordAudit({
            usuarioId: 3,
            accion: 'ACTUALIZAR',
            tablaAfectada: 'productos',
            registroId: 12,
            descripcion: 'Actualización de inventario',
            datosAnteriores: {
                stock_actual: 8,
                created_at: new Date('2026-12-06T12:30:00.000Z'),
                password_hash: 'must-not-be-recorded',
                nested: { token: 'must-not-be-recorded', visible: true },
            },
            datosNuevos: { stock_actual: 9 },
            ipOrigen: '127.0.0.1',
        }, executor);

        assert.equal(id, 42);
        assert.equal(receivedExecutor, executor);
        assert.deepEqual(receivedRecord.datosAnteriores, {
            stock_actual: 8,
            created_at: '2026-12-06T12:30:00.000Z',
            nested: { visible: true },
        });
        assert.equal(receivedRecord.estado, 'EXITOSO');
    } finally {
        auditModel.createAudit = originalCreateAudit;
    }
});

test('audit service rejects invalid schema values and cyclic audit data', async () => {
    await assert.rejects(
        auditService.recordAudit({
            usuarioId: 0,
            accion: 'ACTUALIZAR',
            tablaAfectada: 'productos',
        }),
        /usuarioId debe ser un entero positivo/,
    );

    const cyclic = {};
    cyclic.self = cyclic;
    await assert.rejects(
        auditService.recordAudit({
            accion: 'ACTUALIZAR',
            tablaAfectada: 'productos',
            datosNuevos: cyclic,
        }),
        /no pueden contener ciclos/,
    );

    await assert.rejects(
        auditService.recordAudit({
            accion: 'ACTUALIZAR',
            tablaAfectada: 'productos',
            datosNuevos: { created_at: new Date(Number.NaN) },
        }),
        /fechas de auditoría deben ser válidas/,
    );
});

test('pool transaction commits and always releases the acquired connection', async () => {
    const originalGetConnection = pool.getConnection;
    const calls = [];
    const connection = {
        async beginTransaction() { calls.push('begin'); },
        async commit() { calls.push('commit'); },
        async rollback() { calls.push('rollback'); },
        release() { calls.push('release'); },
    };
    pool.getConnection = async () => connection;

    try {
        const result = await pool.withTransaction(async (executor) => {
            assert.equal(executor, connection);
            calls.push('work');
            return 'committed';
        });

        assert.equal(result, 'committed');
        assert.deepEqual(calls, ['begin', 'work', 'commit', 'release']);
    } finally {
        pool.getConnection = originalGetConnection;
    }
});

test('pool transaction rolls back and releases when work fails', async () => {
    const originalGetConnection = pool.getConnection;
    const calls = [];
    const connection = {
        async beginTransaction() { calls.push('begin'); },
        async commit() { calls.push('commit'); },
        async rollback() { calls.push('rollback'); },
        release() { calls.push('release'); },
    };
    const failure = new Error('transaction test failure');
    pool.getConnection = async () => connection;

    try {
        await assert.rejects(
            pool.withTransaction(async () => {
                calls.push('work');
                throw failure;
            }),
            (error) => error === failure,
        );
        assert.deepEqual(calls, ['begin', 'work', 'rollback', 'release']);
    } finally {
        pool.getConnection = originalGetConnection;
    }
});
