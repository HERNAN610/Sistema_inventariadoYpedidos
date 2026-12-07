const assert = require('node:assert/strict');
const test = require('node:test');

const { ROLES } = require('../src/config/permissions');
const ventasModel = require('../src/models/ventas/ventas.model');
const ventasService = require('../src/services/ventas/ventas.service');
const pool = require('../src/config/db');

function withMockedTransaction() {
    const original = pool.withTransaction;
    let rollbackCalled = false;
    pool.withTransaction = async (work) => {
        try {
            return await work({ name: 'mock-connection' });
        } catch (error) {
            rollbackCalled = true;
            throw error;
        }
    };
    return {
        rollbackCalled: () => rollbackCalled,
        restore: () => { pool.withTransaction = original; },
    };
}

function stubModel(overrides) {
    const originals = {};
    for (const [name, value] of Object.entries(overrides)) {
        originals[name] = ventasModel[name];
        ventasModel[name] = value;
    }
    return () => {
        for (const [name, value] of Object.entries(originals)) {
            ventasModel[name] = value;
        }
    };
}

const adminUser = { id: 1, role: ROLES.ADMINISTRADOR, username: 'admin' };
const cajeroUser = { id: 4, role: ROLES.CAJERO, username: 'cajero01' };

const baseProducts = [
    { id: 1, nombre: 'Arroz', stockActual: 10, precioUnitario: 4.5, activo: true },
    { id: 2, nombre: 'Agua', stockActual: 3, precioUnitario: 2.0, activo: true },
];

const baseMethods = [
    { id: 1, nombre: 'Efectivo', activo: true },
    { id: 2, nombre: 'Tarjeta', activo: true },
];

test('ventas.createSale - rechaza usuario sin autenticación (401)', async () => {
    await assert.rejects(
        ventasService.createSale({ authenticatedUser: null, body: { items: [], payments: [] } }),
        (e) => e.statusCode === 401
    );
});

test('ventas.createSale - rechaza rol sin permiso ventas.crear (403)', async () => {
    await assert.rejects(
        ventasService.createSale({
            authenticatedUser: { id: 5, role: ROLES.AUDITOR },
            body: { items: [], payments: [] },
        }),
        (e) => e.statusCode === 403
    );

test('ventas.createSale - rechaza sin turno abierto (409)', async () => {
    const restoreModel = stubModel({ findOpenShiftForUser: async () => null });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.createSale({
                authenticatedUser: adminUser,
                body: { items: [{ productoId: 1, cantidad: 1 }], payments: [{ metodoPagoId: 1, monto: '4.50' }], observacion: null },
            }),
            (e) => e.statusCode === 409
        );
        assert.equal(tx.rollbackCalled(), true);
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.createSale - rechaza producto inexistente (404)', async () => {
    const restoreModel = stubModel({
        findOpenShiftForUser: async () => ({ id: 1, usuarioAperturaId: 1, estado: 'ABIERTO' }),
        getProductsByIds: async () => [],
    });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.createSale({
                authenticatedUser: adminUser,
                body: { items: [{ productoId: 99, cantidad: 1 }], payments: [{ metodoPagoId: 1, monto: '1.00' }], observacion: null },
            }),
            (e) => e.statusCode === 404
        );
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.createSale - rechaza producto inactivo (409)', async () => {
    const restoreModel = stubModel({
        findOpenShiftForUser: async () => ({ id: 1, usuarioAperturaId: 1, estado: 'ABIERTO' }),
        getProductsByIds: async () => [{ id: 1, nombre: 'Inactivo', stockActual: 10, precioUnitario: 1, activo: false }],
    });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.createSale({
                authenticatedUser: adminUser,
                body: { items: [{ productoId: 1, cantidad: 1 }], payments: [{ metodoPagoId: 1, monto: '1.00' }], observacion: null },
            }),
            (e) => e.statusCode === 409
        );
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.createSale - rechaza stock insuficiente (409)', async () => {
    const restoreModel = stubModel({
        findOpenShiftForUser: async () => ({ id: 1, usuarioAperturaId: 1, estado: 'ABIERTO' }),
        getProductsByIds: async () => [baseProducts[1]],
    });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.createSale({
                authenticatedUser: adminUser,
                body: { items: [{ productoId: 2, cantidad: 5 }], payments: [{ metodoPagoId: 1, monto: '10.00' }], observacion: null },
            }),
            (e) => e.statusCode === 409
        );
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.createSale - rechaza método de pago inexistente (404)', async () => {
    const restoreModel = stubModel({
        findOpenShiftForUser: async () => ({ id: 1, usuarioAperturaId: 1, estado: 'ABIERTO' }),
        getProductsByIds: async () => [baseProducts[0]],
        getPaymentMethodsByIds: async () => [],
    });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.createSale({
                authenticatedUser: adminUser,
                body: { items: [{ productoId: 1, cantidad: 1 }], payments: [{ metodoPagoId: 99, monto: '4.50' }], observacion: null },
            }),
            (e) => e.statusCode === 404
        );
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.createSale - rechaza método de pago inactivo (409)', async () => {
    const restoreModel = stubModel({
        findOpenShiftForUser: async () => ({ id: 1, usuarioAperturaId: 1, estado: 'ABIERTO' }),
        getProductsByIds: async () => [baseProducts[0]],
        getPaymentMethodsByIds: async () => [{ id: 1, nombre: 'Efectivo', activo: false }],
    });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.createSale({
                authenticatedUser: adminUser,
                body: { items: [{ productoId: 1, cantidad: 1 }], payments: [{ metodoPagoId: 1, monto: '4.50' }], observacion: null },
            }),
            (e) => e.statusCode === 409
        );
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.createSale - rechaza pagos que no suman el total (400)', async () => {
    const restoreModel = stubModel({
        findOpenShiftForUser: async () => ({ id: 1, usuarioAperturaId: 1, estado: 'ABIERTO' }),
        getProductsByIds: async () => [baseProducts[0]],
        getPaymentMethodsByIds: async () => baseMethods,
    });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.createSale({
                authenticatedUser: adminUser,
                body: { items: [{ productoId: 1, cantidad: 1 }], payments: [{ metodoPagoId: 1, monto: '4.49' }], observacion: null },
            }),
            (e) => e.statusCode === 400
        );
    } finally {
        tx.restore();
        restoreModel();
    }
});

});

test('ventas.annulSale - rechaza rol sin permiso ventas.anular (403)', async () => {
    await assert.rejects(
        ventasService.annulSale({ authenticatedUser: cajeroUser, saleId: 1 }),
        (e) => e.statusCode === 403
    );
});

test('ventas.createSale - registra venta con varios métodos de pago y descuenta stock', async () => {
    const calls = { details: 0, payments: 0, movements: 0, decreases: 0 };
    const restoreModel = stubModel({
        findOpenShiftForUser: async () => ({ id: 7, usuarioAperturaId: 1, estado: 'ABIERTO' }),
        getProductsByIds: async () => [baseProducts[0], baseProducts[1]],
        getPaymentMethodsByIds: async () => baseMethods,
        insertSale: async () => 55,
        insertSaleDetails: async (rows) => { calls.details = rows.length; },
        insertSalePayments: async (rows) => { calls.payments = rows.length; },
        getSaleDetailsForReversal: async () => [
            { id: 100, productoId: 1, cantidad: 1 },
            { id: 101, productoId: 2, cantidad: 1 },
        ],
        decreaseStock: async () => { calls.decreases += 1; return true; },
        insertStockMovement: async () => { calls.movements += 1; return 1; },
    });
    const tx = withMockedTransaction();
    try {
        const result = await ventasService.createSale({
            authenticatedUser: adminUser,
            body: {
                items: [{ productoId: 1, cantidad: 1 }, { productoId: 2, cantidad: 1 }],
                payments: [
                    { metodoPagoId: 1, monto: '3.00' },
                    { metodoPagoId: 2, monto: '3.50' },
                ],
                observacion: null,
            },
        });
        assert.equal(result.saleId, 55);
        assert.equal(result.total, '6.50');
        assert.equal(calls.details, 2);
        assert.equal(calls.payments, 2);
        assert.equal(calls.movements, 2);
        assert.equal(calls.decreases, 2);
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.annulSale - rechaza venta ya anulada (409)', async () => {
    const restoreModel = stubModel({
        getSaleById: async () => ({ id: 1, estado: 'ANULADA' }),
    });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.annulSale({ authenticatedUser: adminUser, saleId: 1 }),
            (e) => e.statusCode === 409
        );
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.annulSale - rechaza venta inexistente (404)', async () => {
    const restoreModel = stubModel({
        getSaleById: async () => null,
    });
    const tx = withMockedTransaction();
    try {
        await assert.rejects(
            ventasService.annulSale({ authenticatedUser: adminUser, saleId: 999 }),
            (e) => e.statusCode === 404
        );
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas.annulSale - anula venta completada, revierte stock y no borra detalles', async () => {
    const calls = { increases: 0, movements: 0, statusUpdated: false };
    const restoreModel = stubModel({
        getSaleById: async () => ({ id: 1, estado: 'COMPLETADA' }),
        getSaleDetailsForReversal: async () => [{ id: 200, productoId: 1, cantidad: 2 }],
        increaseStock: async () => { calls.increases += 1; },
        insertStockMovement: async (m) => { calls.movements += 1; assert.equal(m.tipoMovimiento, 'ENTRADA'); return 1; },
        updateSaleStatus: async (id, estado) => { calls.statusUpdated = true; assert.equal(estado, 'ANULADA'); return true; },
    });
    const tx = withMockedTransaction();
    try {
        const result = await ventasService.annulSale({ authenticatedUser: adminUser, saleId: 1 });
        assert.equal(result.estado, 'ANULADA');
        assert.equal(calls.increases, 1);
        assert.equal(calls.movements, 1);
        assert.equal(calls.statusUpdated, true);
    } finally {
        tx.restore();
        restoreModel();
    }
});

test('ventas - toCents/fromCents evitan errores decimales', () => {
    assert.equal(ventasService.toCents('4.50'), 450);
    assert.equal(ventasService.toCents('0.01'), 1);
    assert.equal(ventasService.fromCents(450), '4.50');
    assert.equal(ventasService.fromCents(1), '0.01');
    assert.equal(ventasService.fromCents(ventasService.toCents('4.50') + ventasService.toCents('2.00')), '6.50');
});

