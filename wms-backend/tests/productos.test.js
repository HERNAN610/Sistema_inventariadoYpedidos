const assert = require('node:assert/strict');
const test = require('node:test');
const jwt = require('jsonwebtoken');

const app = require('../src/app');
const authModel = require('../src/models/administracion/auth/auth.model');
const productoModel = require('../src/models/almacen/producto.model');
const productoService = require('../src/services/almacen/producto.service');
const { validateProductQuery } = require('../src/validators/almacen/producto.validator');

function fakeResponse() {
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

function fakeExecutor(responses) {
    const calls = [];
    return {
        calls,
        async execute(sql, parameters) {
            calls.push({ sql, parameters });
            return [responses.shift(), []];
        },
    };
}

function runValidator(query) {
    const req = { query };
    const res = fakeResponse();
    let nextCalled = false;

    validateProductQuery(req, res, () => {
        nextCalled = true;
    });
    return { req, res, nextCalled };
}

test('product query validator normalizes supported filters and pagination defaults', () => {
    const { req, nextCalled } = runValidator({
        page: '2',
        limit: '10',
        search: '  arroz  ',
        categoriaId: '4',
        activo: '0',
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.productQuery, {
        page: 2,
        limit: 10,
        search: 'arroz',
        categoriaId: 4,
        activo: 0,
    });

    const defaults = runValidator({});
    assert.equal(defaults.nextCalled, true);
    assert.deepEqual(defaults.req.productQuery, { page: 1, limit: 20 });
});

test('product query validator rejects invalid filters with standard field errors', () => {
    for (const query of [
        { page: '0' },
        { limit: '101' },
        { page: '9999999999999999', limit: '100' },
        { search: 'bad\u0000search' },
        { search: 'x'.repeat(101) },
        { categoriaId: '1 OR 1=1' },
        { activo: 'true' },
        { page: ['1', '2'] },
    ]) {
        const { res, nextCalled } = runValidator(query);
        assert.equal(nextCalled, false);
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.success, false);
        assert.equal(typeof res.body.message, 'string');
        assert.ok(Array.isArray(res.body.errors));
        assert.ok(res.body.errors.length > 0);
    }
});

test('product model binds filters and pagination and keeps products without categories', async () => {
    const uncategorizedProduct = {
        id: 3,
        categoria_id: null,
        categoria_nombre: null,
        nombre: 'Producto sin categoría',
    };
    const executor = fakeExecutor([
        [uncategorizedProduct],
        [{ total: 1 }],
    ]);
    const filters = {
        search: 'arroz',
        categoriaId: 4,
        activo: 1,
        page: 2,
        limit: 10,
    };

    const items = await productoModel.listProducts(filters, executor);
    const total = await productoModel.countProducts(filters, executor);
    const [listCall, countCall] = executor.calls;

    assert.deepEqual(items, [uncategorizedProduct]);
    assert.equal(total, 1);
    assert.match(listCall.sql, /LEFT JOIN categorias c ON p\.categoria_id = c\.id/);
    assert.match(listCall.sql, /p\.nombre LIKE \? OR p\.codigo_sku LIKE \? OR p\.codigo_barras LIKE \?/);
    assert.match(listCall.sql, /p\.categoria_id = \?/);
    assert.match(listCall.sql, /p\.activo = \?/);
    assert.match(listCall.sql, /ORDER BY p\.id DESC\s+LIMIT \? OFFSET \?/);
    assert.deepEqual(listCall.parameters, [
        '%arroz%',
        '%arroz%',
        '%arroz%',
        4,
        1,
        10,
        10,
    ]);
    assert.match(countCall.sql, /COUNT\(\*\) AS total/);
    assert.match(countCall.sql, /p\.categoria_id = \?/);
    assert.match(countCall.sql, /p\.activo = \?/);
    assert.deepEqual(countCall.parameters, ['%arroz%', '%arroz%', '%arroz%', 4, 1]);
});

test('product service returns items and pagination metadata', async () => {
    const originalList = productoModel.listProducts;
    const originalCount = productoModel.countProducts;
    let receivedFilters;
    productoModel.listProducts = async (filters) => {
        receivedFilters = filters;
        return [{ id: 8 }];
    };
    productoModel.countProducts = async (filters) => {
        assert.deepEqual(filters, { search: 'pan', categoriaId: 2, activo: 1 });
        return 21;
    };

    try {
        const result = await productoService.listProducts({
            page: 2,
            limit: 10,
            search: 'pan',
            categoriaId: 2,
            activo: 1,
        });

        assert.deepEqual(receivedFilters, {
            search: 'pan',
            categoriaId: 2,
            activo: 1,
            page: 2,
            limit: 10,
        });
        assert.deepEqual(result, {
            items: [{ id: 8 }],
            pagination: { page: 2, limit: 10, total: 21, totalPages: 3 },
        });
    } finally {
        productoModel.listProducts = originalList;
        productoModel.countProducts = originalCount;
    }
});

test('product HTTP route enforces authentication and permission and returns a mocked listing', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindActiveUserById = authModel.findActiveUserById;
    const originalList = productoModel.listProducts;
    const originalCount = productoModel.countProducts;
    process.env.JWT_SECRET = 'productos-test-secret';
    authModel.findActiveUserById = async (id) => ({
        id,
        username: 'test-user',
        role: id === 41 ? 'RESPONSABLE_CAJA' : 'ADMINISTRADOR',
    });
    productoModel.listProducts = async () => ([{
        id: 7,
        codigo_sku: 'SKU-7',
        codigo_barras: null,
        nombre: 'Producto de prueba',
        descripcion: null,
        categoria_id: null,
        categoria_nombre: null,
        stock_actual: 2,
        stock_minimo: 3,
        precio_unitario: '12.50',
        activo: 1,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: null,
    }]);
    productoModel.countProducts = async () => 1;
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const address = server.address();
        const baseUrl = `http://127.0.0.1:${address.port}/api/almacen/productos`;
        const request = (token, query = '') => fetch(`${baseUrl}${query}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        const unauthorized = await request(null);
        assert.equal(unauthorized.status, 401);

        const deniedToken = jwt.sign({ sub: '41' }, process.env.JWT_SECRET);
        const forbidden = await request(deniedToken);
        assert.equal(forbidden.status, 403);

        const validToken = jwt.sign({ sub: '42' }, process.env.JWT_SECRET);
        const invalidQuery = await request(validToken, '?activo=2');
        assert.equal(invalidQuery.status, 400);

        const response = await request(validToken, '?page=1&limit=10');
        const body = await response.json();
        assert.equal(response.status, 200);
        assert.deepEqual(body, {
            success: true,
            message: 'Productos obtenidos correctamente.',
            data: {
                items: [{
                    id: 7,
                    codigo_sku: 'SKU-7',
                    codigo_barras: null,
                    nombre: 'Producto de prueba',
                    descripcion: null,
                    categoria_id: null,
                    categoria_nombre: null,
                    stock_actual: 2,
                    stock_minimo: 3,
                    precio_unitario: '12.50',
                    activo: 1,
                    created_at: '2026-12-01T00:00:00.000Z',
                    updated_at: null,
                }],
                pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
            },
        });
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        authModel.findActiveUserById = originalFindActiveUserById;
        productoModel.listProducts = originalList;
        productoModel.countProducts = originalCount;
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});
