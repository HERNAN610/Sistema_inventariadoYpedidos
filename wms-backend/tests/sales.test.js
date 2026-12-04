const assert = require('node:assert/strict');
const test = require('node:test');

const pool = require('../src/config/db');
const ventaModel = require('../src/models/ventas/venta.model');
const ventaService = require('../src/services/ventas/venta.service');
const { validateCreateSale } = require('../src/validators/ventas/venta.validator');

function withSaleMocks(t, {
    paymentMethod = { id: 1 },
    products = [],
} = {}) {
    const originalWithTransaction = pool.withTransaction;
    const originals = { ...ventaModel };
    const calls = [];
    const connection = { name: 'sale-transaction' };

    pool.withTransaction = async (work) => {
        calls.push({ method: 'withTransaction' });
        return work(connection);
    };
    ventaModel.findActivePaymentMethodById = async (...args) => {
        calls.push({ method: 'findActivePaymentMethodById', args });
        return paymentMethod;
    };
    ventaModel.findActiveProductsByIds = async (...args) => {
        calls.push({ method: 'findActiveProductsByIds', args });
        return products;
    };
    ventaModel.createSale = async (...args) => {
        calls.push({ method: 'createSale', args });
        return 81;
    };
    ventaModel.createSaleDetail = async (...args) => {
        calls.push({ method: 'createSaleDetail', args });
        return calls.length;
    };
    ventaModel.createSalePayment = async (...args) => {
        calls.push({ method: 'createSalePayment', args });
        return 91;
    };

    t.after(() => {
        pool.withTransaction = originalWithTransaction;
        Object.assign(ventaModel, originals);
    });

    return { calls, connection };
}

function withFailingTransactionMocks(t, failureAt) {
    const originalGetConnection = pool.getConnection;
    const originals = { ...ventaModel };
    const calls = [];
    const connection = {
        async beginTransaction() {
            calls.push('begin');
        },
        async commit() {
            calls.push('commit');
        },
        async rollback() {
            calls.push('rollback');
        },
        release() {
            calls.push('release');
        },
    };

    pool.getConnection = async () => connection;
    ventaModel.findActivePaymentMethodById = async () => ({ id: 1 });
    ventaModel.findActiveProductsByIds = async () => [
        { id: 7, precio_unitario: '12.35' },
    ];
    ventaModel.createSale = async () => 81;
    ventaModel.createSaleDetail = async () => {
        if (failureAt === 'detail') {
            throw new Error('detail insert failed');
        }
        return 82;
    };
    ventaModel.createSalePayment = async () => {
        if (failureAt === 'payment') {
            throw new Error('payment insert failed');
        }
        return 91;
    };

    t.after(() => {
        pool.getConnection = originalGetConnection;
        Object.assign(ventaModel, originals);
    });

    return calls;
}

function createResponse() {
    return {
        statusCode: null,
        body: null,
        status(statusCode) {
            this.statusCode = statusCode;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

test('sale validator accepts product IDs and quantities without client prices', () => {
    const req = {
        body: {
            metodoPagoId: '2',
            detalles: [{ productoId: '7', cantidad: '3', precioUnitario: '0.01' }],
        },
    };
    const res = createResponse();
    let nextCalled = false;

    validateCreateSale(req, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(res.statusCode, null);
});

test('sale validator rejects duplicate products and invalid quantities', () => {
    const req = {
        body: {
            metodoPagoId: 1,
            detalles: [
                { productoId: 7, cantidad: 1 },
                { productoId: 7, cantidad: 0 },
            ],
        },
    };
    const res = createResponse();

    validateCreateSale(req, res, () => {
        assert.fail('Invalid sale must not continue to the controller.');
    });

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.errors.length, 2);
});

test('sale validator rejects quantities written in scientific or hexadecimal notation', () => {
    for (const cantidad of ['1e2', '0x10']) {
        const req = {
            body: {
                metodoPagoId: 1,
                detalles: [{ productoId: 7, cantidad }],
            },
        };
        const res = createResponse();

        validateCreateSale(req, res, () => {
            assert.fail('Non-decimal quantity notation must not continue.');
        });

        assert.equal(res.statusCode, 400);
        assert.equal(res.body.errors[0].field, 'detalles.0.cantidad');
    }
});

test('sale model treats nonexistent and inactive payment methods as unavailable', async () => {
    const methods = [
        { id: 2, activo: 0 },
        { id: 3, activo: 1 },
    ];
    const executor = {
        async execute(sql, parameters) {
            assert.match(sql, /FROM metodos_pago/);
            assert.match(sql, /id = \? AND activo = 1/);
            const method = methods.find((item) => (
                item.id === parameters[0] && item.activo === 1
            ));
            return [method ? [{ id: method.id }] : [], []];
        },
    };

    assert.equal(await ventaModel.findActivePaymentMethodById(99, executor), null);
    assert.equal(await ventaModel.findActivePaymentMethodById(2, executor), null);
    assert.deepEqual(await ventaModel.findActivePaymentMethodById(3, executor), { id: 3 });
});

test('sale model excludes nonexistent and inactive products from its price lookup', async () => {
    const products = [
        { id: 7, precio_unitario: '12.35', activo: 0 },
        { id: 8, precio_unitario: '0.10', activo: 1 },
    ];
    const executor = {
        async execute(sql, parameters) {
            assert.match(sql, /FROM productos/);
            assert.match(sql, /WHERE activo = 1 AND id IN \(\?\)/);
            const product = products.find((item) => (
                item.id === parameters[0] && item.activo === 1
            ));
            return [product
                ? [{ id: product.id, precio_unitario: product.precio_unitario }]
                : [], []];
        },
    };

    assert.deepEqual(await ventaModel.findActiveProductsByIds([99], executor), []);
    assert.deepEqual(await ventaModel.findActiveProductsByIds([7], executor), []);
    assert.deepEqual(
        await ventaModel.findActiveProductsByIds([8], executor),
        [{ id: 8, precio_unitario: '0.10' }],
    );
});

test('sale transaction uses database prices and the authenticated user ID', async (t) => {
    const { calls, connection } = withSaleMocks(t, {
        products: [
            { id: 7, precio_unitario: '12.35' },
            { id: 8, precio_unitario: '0.10' },
        ],
    });

    const result = await ventaService.createSale({
        authenticatedUser: { id: 41, role: 'CAJERO' },
        metodoPagoId: 2,
        total: '0.01',
        detalles: [
            { productoId: 7, cantidad: 2, precioUnitario: '0.01' },
            { productoId: 8, cantidad: 3, subtotal: '0.01' },
        ],
    });

    assert.deepEqual(result, {
        ventaId: 81,
        total: '25.00',
        estado: 'COMPLETADA',
    });
    assert.deepEqual(calls[1], {
        method: 'findActivePaymentMethodById',
        args: [2, connection],
    });
    assert.deepEqual(calls[2], {
        method: 'findActiveProductsByIds',
        args: [[7, 8], connection],
    });
    assert.deepEqual(calls[3], {
        method: 'createSale',
        args: [{ usuarioId: 41, total: '25.00' }, connection],
    });
    assert.deepEqual(calls[4], {
        method: 'createSaleDetail',
        args: [{
            ventaId: 81,
            productoId: 7,
            cantidad: 2,
            precioUnitario: '12.35',
            subtotal: '24.70',
        }, connection],
    });
    assert.deepEqual(calls[5], {
        method: 'createSaleDetail',
        args: [{
            ventaId: 81,
            productoId: 8,
            cantidad: 3,
            precioUnitario: '0.10',
            subtotal: '0.30',
        }, connection],
    });
    assert.deepEqual(calls[6], {
        method: 'createSalePayment',
        args: [{
            ventaId: 81,
            metodoPagoId: 2,
            monto: '25.00',
        }, connection],
    });
});

test('sale rejects an unavailable payment method before inserting sale records', async (t) => {
    const { calls } = withSaleMocks(t, {
        paymentMethod: null,
        products: [{ id: 7, precio_unitario: '12.35' }],
    });

    await assert.rejects(
        ventaService.createSale({
            authenticatedUser: { id: 41, role: 'CAJERO' },
            metodoPagoId: 2,
            detalles: [{ productoId: 7, cantidad: 1 }],
        }),
        (error) => error.statusCode === 400,
    );

    assert.equal(calls.some((call) => call.method === 'findActiveProductsByIds'), false);
    assert.equal(calls.some((call) => call.method === 'createSale'), false);
    assert.equal(calls.some((call) => call.method === 'createSalePayment'), false);
});

test('sale rejects unavailable products before inserting sale records', async (t) => {
    const { calls } = withSaleMocks(t, { products: [] });

    await assert.rejects(
        ventaService.createSale({
            authenticatedUser: { id: 41, role: 'CAJERO' },
            metodoPagoId: 2,
            detalles: [{ productoId: 7, cantidad: 1 }],
        }),
        (error) => error.statusCode === 400,
    );

    assert.equal(calls.some((call) => call.method === 'createSale'), false);
    assert.equal(calls.some((call) => call.method === 'createSalePayment'), false);
});

for (const failureAt of ['detail', 'payment']) {
    test(`sale rolls back and releases the connection when the ${failureAt} insert fails`, async (t) => {
        const calls = withFailingTransactionMocks(t, failureAt);
        const expectedMessage = failureAt === 'detail'
            ? 'detail insert failed'
            : 'payment insert failed';

        await assert.rejects(
            ventaService.createSale({
                authenticatedUser: { id: 41, role: 'CAJERO' },
                metodoPagoId: 1,
                detalles: [{ productoId: 7, cantidad: 1 }],
            }),
            (error) => error.message === expectedMessage,
        );

        assert.deepEqual(calls, ['begin', 'rollback', 'release']);
    });
}
