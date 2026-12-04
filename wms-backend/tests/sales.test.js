const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const test = require('node:test');

const app = require('../src/app');
const authModel = require('../src/models/administracion/auth/auth.model');
const pool = require('../src/config/db');
const ventaModel = require('../src/models/ventas/venta.model');
const ventaService = require('../src/services/ventas/venta.service');
const { validateCreateSale } = require('../src/validators/ventas/venta.validator');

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

test('sale model reads headers, product details and payment methods using SELECT statements', async () => {
    const results = {
        sales: [{
            id: 81,
            fecha: '2026-12-01 10:00:00',
            usuarioId: 41,
            usuario: 'cashier',
            total: '9.00',
            estado: 'COMPLETADA',
        }],
        details: [{ ventaId: 81, productoId: 7, nombre: 'Arroz', cantidad: 2 }],
        payments: [{ ventaId: 81, metodoPago: 'Efectivo' }],
    };
    const queries = [];
    const executor = {
        async execute(sql, parameters) {
            queries.push({ sql, parameters });
            if (/FROM ventas v/.test(sql)) return [results.sales, []];
            if (/FROM detalle_ventas dv/.test(sql)) return [results.details, []];
            if (/FROM pagos_venta pv/.test(sql)) return [results.payments, []];
            assert.fail(`Unexpected query: ${sql}`);
        },
    };

    const result = await ventaModel.listSales(executor);

    assert.deepEqual(result, results);
    assert.equal(queries.length, 3);
    assert.match(queries[0].sql, /INNER JOIN usuarios u ON u\.id = v\.usuario_id/);
    assert.match(queries[1].sql, /INNER JOIN productos p ON p\.id = dv\.producto_id/);
    assert.match(queries[2].sql, /INNER JOIN metodos_pago mp ON mp\.id = pv\.metodo_pago_id/);
    for (const query of queries) {
        assert.match(query.sql.trim(), /^SELECT/i);
        assert.deepEqual(query.parameters, []);
    }
});

test('sale model skips detail and payment queries when there are no sales', async () => {
    const queries = [];
    const executor = {
        async execute(sql, parameters) {
            queries.push({ sql, parameters });
            return [[], []];
        },
    };

    assert.deepEqual(await ventaModel.listSales(executor), {
        sales: [],
        details: [],
        payments: [],
    });
    assert.equal(queries.length, 1);
});

test('payment method model returns only active methods ordered by ID', async () => {
    const rows = [
        { id: 1, nombre: 'Efectivo' },
        { id: 4, nombre: 'Yape' },
    ];
    let query;
    const executor = {
        async execute(sql, parameters) {
            query = { sql, parameters };
            return [rows, []];
        },
    };

    assert.deepEqual(await ventaModel.listActivePaymentMethods(executor), rows);
    assert.match(query.sql, /FROM metodos_pago/);
    assert.match(query.sql, /WHERE activo = 1/);
    assert.match(query.sql, /ORDER BY id/);
    assert.deepEqual(query.parameters, []);
});

test('sale service groups product quantities and payment methods by sale', async (t) => {
    const originalListSales = ventaModel.listSales;
    ventaModel.listSales = async () => ({
        sales: [
            {
                id: 81,
                fecha: '2026-12-01 10:00:00',
                usuarioId: 41,
                usuario: 'cashier',
                total: '9.00',
                estado: 'COMPLETADA',
            },
            {
                id: 82,
                fecha: '2026-12-01 09:00:00',
                usuarioId: 42,
                usuario: 'manager',
                total: '3.50',
                estado: 'ANULADA',
            },
        ],
        details: [
            { ventaId: 81, productoId: 7, nombre: 'Arroz', cantidad: 2 },
            { ventaId: 81, productoId: 8, nombre: 'Azúcar', cantidad: 1 },
        ],
        payments: [
            { ventaId: 81, metodoPago: 'Efectivo' },
            { ventaId: 81, metodoPago: 'Yape' },
        ],
    });
    t.after(() => {
        ventaModel.listSales = originalListSales;
    });

    assert.deepEqual(await ventaService.listSales(), [
        {
            id: 81,
            fecha: '2026-12-01 10:00:00',
            usuarioId: 41,
            usuario: 'cashier',
            total: '9.00',
            estado: 'COMPLETADA',
            productos: [
                { productoId: 7, nombre: 'Arroz', cantidad: 2 },
                { productoId: 8, nombre: 'Azúcar', cantidad: 1 },
            ],
            metodoPago: 'Efectivo, Yape',
        },
        {
            id: 82,
            fecha: '2026-12-01 09:00:00',
            usuarioId: 42,
            usuario: 'manager',
            total: '3.50',
            estado: 'ANULADA',
            productos: [],
            metodoPago: null,
        },
    ]);
});

test('GET /api/ventas requires authentication and ventas.listar permission', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindActiveUserById = authModel.findActiveUserById;
    const originalListSales = ventaModel.listSales;
    const secret = 'sales-list-test-secret-with-at-least-thirty-two-characters';
    let role = 'CAJERO';
    let listCalls = 0;
    process.env.JWT_SECRET = secret;
    authModel.findActiveUserById = async (id) => ({
        id,
        username: 'test-user',
        role,
    });
    ventaModel.listSales = async () => {
        listCalls += 1;
        return { sales: [], details: [], payments: [] };
    };
    const token = jwt.sign({}, secret, { subject: '41', expiresIn: '1h' });

    try {
        await withServer(async (baseUrl) => {
            const unauthenticated = await fetch(`${baseUrl}/api/ventas`);
            assert.equal(unauthenticated.status, 401);

            const authorized = await fetch(`${baseUrl}/api/ventas`, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(authorized.status, 200);
            assert.deepEqual((await authorized.json()).data, []);

            role = 'ALMACENERO';
            const forbidden = await fetch(`${baseUrl}/api/ventas`, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(forbidden.status, 403);
            assert.equal(listCalls, 1);
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
        ventaModel.listSales = originalListSales;
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});

test('GET /api/ventas/metodos-pago requires authentication and metodos_pago.listar permission', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindActiveUserById = authModel.findActiveUserById;
    const originalListActivePaymentMethods = ventaModel.listActivePaymentMethods;
    const secret = 'payment-methods-test-secret-with-at-least-thirty-two-characters';
    let role = 'CAJERO';
    let listCalls = 0;
    process.env.JWT_SECRET = secret;
    authModel.findActiveUserById = async (id) => ({
        id,
        username: 'test-user',
        role,
    });
    ventaModel.listActivePaymentMethods = async () => {
        listCalls += 1;
        return [{ id: 1, nombre: 'Efectivo' }];
    };
    const token = jwt.sign({}, secret, { subject: '41', expiresIn: '1h' });

    try {
        await withServer(async (baseUrl) => {
            const unauthenticated = await fetch(`${baseUrl}/api/ventas/metodos-pago`);
            assert.equal(unauthenticated.status, 401);

            const authorized = await fetch(`${baseUrl}/api/ventas/metodos-pago`, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(authorized.status, 200);
            assert.deepEqual((await authorized.json()).data, [
                { id: 1, nombre: 'Efectivo' },
            ]);

            role = 'UNAUTHORIZED_ROLE';
            const forbidden = await fetch(`${baseUrl}/api/ventas/metodos-pago`, {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(forbidden.status, 403);
            assert.equal(listCalls, 1);
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
        ventaModel.listActivePaymentMethods = originalListActivePaymentMethods;
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});

test('POST /api/ventas remains registered and responds successfully with mocked persistence', async (t) => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindActiveUserById = authModel.findActiveUserById;
    const secret = 'sales-post-test-secret-with-at-least-thirty-two-characters';
    process.env.JWT_SECRET = secret;
    authModel.findActiveUserById = async (id) => ({
        id,
        username: 'test-cashier',
        role: 'CAJERO',
    });
    withSaleMocks(t, {
        products: [{ id: 7, precio_unitario: '12.35' }],
    });
    const token = jwt.sign({}, secret, { subject: '41', expiresIn: '1h' });

    try {
        await withServer(async (baseUrl) => {
            const response = await fetch(`${baseUrl}/api/ventas`, {
                method: 'POST',
                headers: {
                    authorization: `Bearer ${token}`,
                    'content-type': 'application/json',
                },
                body: JSON.stringify({
                    metodoPagoId: 1,
                    detalles: [{ productoId: 7, cantidad: 1 }],
                }),
            });
            const body = await response.json();

            assert.equal(response.status, 201);
            assert.equal(body.success, true);
            assert.deepEqual(body.data, {
                ventaId: 81,
                total: '12.35',
                estado: 'COMPLETADA',
            });
        });
    } finally {
        authModel.findActiveUserById = originalFindActiveUserById;
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});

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
