const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');
const test = require('node:test');

const {
    assertTestDatabaseConfig,
    assertTestDatabaseConnection,
} = require('./helpers/assert-test-db');

assertTestDatabaseConfig();
process.env.JWT_SECRET = 'test-only-jwt-secret-not-for-production-000000000000';

const app = require('../src/app');
const pool = require('../src/config/db');
const auditModel = require('../src/models/administracion/audit.model');
const productoModel = require('../src/models/almacen/producto.model');
const productoService = require('../src/services/almacen/producto.service');

const TEST_USER_IDS = {
    supervisor: 97001,
    cashier: 97002,
};

function makeToken(userId) {
    return jwt.sign({}, process.env.JWT_SECRET, {
        subject: String(userId),
        expiresIn: '5m',
    });
}

async function apiRequest(baseUrl, path, {
    method = 'GET',
    body,
    userId = TEST_USER_IDS.supervisor,
    authenticated = true,
} = {}) {
    await assertTestDatabaseConnection(pool);

    const headers = {};
    if (authenticated) headers.authorization = `Bearer ${makeToken(userId)}`;
    if (body !== undefined) headers['content-type'] = 'application/json';

    return fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });
}

function productInput(prefix, suffix, overrides = {}) {
    return {
        codigo_sku: `${prefix}-${suffix}`,
        codigo_barras: `${prefix}-BAR-${suffix}`,
        nombre: `${prefix} producto ${suffix}`,
        descripcion: 'Producto ficticio de integración',
        categoria_id: 97001,
        stock_minimo: 7,
        precio_unitario: '12.50',
        ...overrides,
    };
}

function parseJsonColumn(value) {
    return typeof value === 'string' ? JSON.parse(value) : value;
}

async function queryTestDatabase(sql, parameters = []) {
    await assertTestDatabaseConnection(pool);
    return pool.execute(sql, parameters);
}

async function cleanProductsCreatedByRun(prefix) {
    const [rows] = await queryTestDatabase(
        'SELECT id FROM productos WHERE codigo_sku LIKE ?',
        [`${prefix}%`],
    );
    if (rows.length === 0) return;

    const ids = rows.map((row) => row.id);
    const placeholders = ids.map(() => '?').join(', ');
    await queryTestDatabase(
        `DELETE FROM auditorias
         WHERE tabla_afectada = ? AND registro_id IN (${placeholders})`,
        ['productos', ...ids],
    );
    await queryTestDatabase(
        `DELETE FROM productos WHERE id IN (${placeholders})`,
        ids,
    );
}

async function withTestServer(callback) {
    await assertTestDatabaseConnection(pool);
    const prefix = `IT-${randomUUID().replace(/-/g, '')}`;
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');

    try {
        const address = server.address();
        await callback(`http://127.0.0.1:${address.port}`, prefix);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        await cleanProductsCreatedByRun(prefix);
    }
}

async function createProduct(baseUrl, prefix, suffix = 'CREATE') {
    const response = await apiRequest(baseUrl, '/api/productos', {
        method: 'POST',
        body: productInput(prefix, suffix),
    });
    const body = await response.json();
    assert.equal(response.status, 201, JSON.stringify(body));
    assert.equal(body.success, true);
    return body.data.product;
}

test('MySQL integration configuration is mandatory before loading the app', () => {
    assert.equal(process.env.DB_NAME, 'wms_product_test');
});

test('GET products lists and returns a product from the test schema', async () => {
    await withTestServer(async (baseUrl) => {
        const listResponse = await apiRequest(
            baseUrl,
            '/api/productos?search=fixture%20producto%20uno&limit=10',
        );
        const listBody = await listResponse.json();
        assert.equal(listResponse.status, 200);
        assert.equal(listBody.success, true);
        assert.equal(
            listBody.data.items.some((item) => item.id === 97001),
            true,
        );

        const detailResponse = await apiRequest(baseUrl, '/api/productos/97001');
        const detailBody = await detailResponse.json();
        assert.equal(detailResponse.status, 200);
        assert.equal(detailBody.data.product.codigo_sku, 'IT-FIXTURE-SKU-001');
        assert.equal(Number(detailBody.data.product.stock_actual), 37);
    });
});

test('POST creates a product, initializes stock, and records an audit row', async () => {
    await withTestServer(async (baseUrl, prefix) => {
        const product = await createProduct(baseUrl, prefix);
        assert.equal(Number(product.stock_actual), 0);

        const [rows] = await queryTestDatabase(
            `SELECT usuario_id, accion, datos_nuevos
             FROM auditorias
             WHERE tabla_afectada = ? AND registro_id = ?`,
            ['productos', product.id],
        );
        assert.equal(rows.length, 1);
        assert.equal(rows[0].usuario_id, TEST_USER_IDS.supervisor);
        assert.equal(rows[0].accion, 'INSERTAR');
        const auditData = parseJsonColumn(rows[0].datos_nuevos);
        assert.equal(Number(auditData.stock_actual), 0);
    });
});

test('POST rejects duplicate SKU and barcode, including MySQL unique constraints', async () => {
    await withTestServer(async (baseUrl, prefix) => {
        const duplicateSku = await apiRequest(baseUrl, '/api/productos', {
            method: 'POST',
            body: productInput(prefix, 'DUP-SKU', {
                codigo_sku: 'IT-FIXTURE-SKU-001',
            }),
        });
        assert.equal(duplicateSku.status, 409);

        const duplicateBarcode = await apiRequest(baseUrl, '/api/productos', {
            method: 'POST',
            body: productInput(prefix, 'DUP-BAR', {
                codigo_barras: 'IT-FIXTURE-BAR-002',
            }),
        });
        assert.equal(duplicateBarcode.status, 409);

        await assertTestDatabaseConnection(pool);
        await assert.rejects(
            productoModel.createProduct(productInput(prefix, 'MYSQL-SKU', {
                codigo_sku: 'IT-FIXTURE-SKU-001',
            })),
            (error) => error.code === 'ER_DUP_ENTRY',
        );
        await assertTestDatabaseConnection(pool);
        await assert.rejects(
            productoModel.createProduct(productInput(prefix, 'MYSQL-BAR', {
                codigo_barras: 'IT-FIXTURE-BAR-002',
            })),
            (error) => error.code === 'ER_DUP_ENTRY',
        );
    });
});

test('PUT edits product fields without changing stock and rejects stock input', async () => {
    await withTestServer(async (baseUrl, prefix) => {
        const product = await createProduct(baseUrl, prefix, 'EDIT');
        // Seed nonzero stock directly; the endpoint under test never changes it.
        const [stockSetup] = await queryTestDatabase(
            `UPDATE productos
             SET stock_actual = ?
             WHERE id = ? AND codigo_sku = ?`,
            [37, product.id, product.codigo_sku],
        );
        assert.equal(stockSetup.affectedRows, 1);

        const editResponse = await apiRequest(baseUrl, `/api/productos/${product.id}`, {
            method: 'PUT',
            body: productInput(prefix, 'EDITED', {
                nombre: `${prefix} producto editado`,
            }),
        });
        const editBody = await editResponse.json();
        assert.equal(editResponse.status, 200, JSON.stringify(editBody));
        assert.equal(editBody.data.product.codigo_sku, `${prefix}-EDITED`);
        assert.equal(Number(editBody.data.product.stock_actual), 37);

        const stockRejected = await apiRequest(baseUrl, `/api/productos/${product.id}`, {
            method: 'PUT',
            body: productInput(prefix, 'EDITED', { stock_actual: 500 }),
        });
        assert.equal(stockRejected.status, 400);

        const [rows] = await queryTestDatabase(
            'SELECT stock_actual FROM productos WHERE id = ?',
            [product.id],
        );
        assert.equal(rows.length, 1);
        assert.equal(Number(rows[0].stock_actual), 37);

        const [auditRows] = await queryTestDatabase(
            `SELECT accion, datos_anteriores, datos_nuevos
             FROM auditorias
             WHERE tabla_afectada = ? AND registro_id = ?
             ORDER BY id`,
            ['productos', product.id],
        );
        assert.deepEqual(
            auditRows.map((row) => row.accion),
            ['INSERTAR', 'ACTUALIZAR'],
        );
        const editAudit = auditRows[1];
        assert.equal(
            parseJsonColumn(editAudit.datos_anteriores).codigo_sku,
            product.codigo_sku,
        );
        assert.equal(
            parseJsonColumn(editAudit.datos_nuevos).codigo_sku,
            `${prefix}-EDITED`,
        );
    });
});

test('PUT rolls back product changes if audit insertion fails', async () => {
    await withTestServer(async (baseUrl, prefix) => {
        const product = await createProduct(baseUrl, prefix, 'AUDIT-ROLLBACK');
        const [originalRows] = await queryTestDatabase(
            `SELECT codigo_sku, codigo_barras, nombre, stock_actual
             FROM productos WHERE id = ?`,
            [product.id],
        );
        assert.equal(originalRows.length, 1);

        const originalCreateAudit = auditModel.createAudit;
        auditModel.createAudit = async () => {
            throw new Error('simulated audit insert failure');
        };

        try {
            await assertTestDatabaseConnection(pool);
            await assert.rejects(
                productoService.updateProduct(
                    product.id,
                    productInput(prefix, 'AUDIT-ROLLBACK-UPDATED', {
                        nombre: `${prefix} cambio que debe revertirse`,
                    }),
                    { id: TEST_USER_IDS.supervisor, ip: '127.0.0.1' },
                ),
                /simulated audit insert failure/,
            );
        } finally {
            auditModel.createAudit = originalCreateAudit;
        }

        const [currentRows] = await queryTestDatabase(
            `SELECT codigo_sku, codigo_barras, nombre, stock_actual
             FROM productos WHERE id = ?`,
            [product.id],
        );
        assert.deepEqual(currentRows, originalRows);

        const [auditRows] = await queryTestDatabase(
            `SELECT accion FROM auditorias
             WHERE tabla_afectada = ? AND registro_id = ?
             ORDER BY id`,
            ['productos', product.id],
        );
        assert.deepEqual(auditRows.map((row) => row.accion), ['INSERTAR']);
    });
});

test('PUT rejects another product’s SKU and barcode without changing the target', async () => {
    await withTestServer(async (baseUrl, prefix) => {
        const product = await createProduct(baseUrl, prefix, 'DUP-EDIT');

        const skuResponse = await apiRequest(baseUrl, `/api/productos/${product.id}`, {
            method: 'PUT',
            body: productInput(prefix, 'DUP-EDIT', {
                codigo_sku: 'IT-FIXTURE-SKU-001',
            }),
        });
        assert.equal(skuResponse.status, 409);

        const barcodeResponse = await apiRequest(baseUrl, `/api/productos/${product.id}`, {
            method: 'PUT',
            body: productInput(prefix, 'DUP-EDIT', {
                codigo_barras: 'IT-FIXTURE-BAR-002',
            }),
        });
        assert.equal(barcodeResponse.status, 409);

        const detailResponse = await apiRequest(baseUrl, `/api/productos/${product.id}`);
        const detailBody = await detailResponse.json();
        assert.equal(detailResponse.status, 200);
        assert.equal(detailBody.data.product.codigo_sku, product.codigo_sku);
        assert.equal(detailBody.data.product.codigo_barras, product.codigo_barras);
    });
});

test('PATCH anula and reactiva without deleting the product or changing stock', async () => {
    await withTestServer(async (baseUrl, prefix) => {
        const product = await createProduct(baseUrl, prefix, 'STATUS');

        const deactivateResponse = await apiRequest(
            baseUrl,
            `/api/productos/${product.id}/anular`,
            { method: 'PATCH' },
        );
        assert.equal(deactivateResponse.status, 200);
        assert.equal(
            (await deactivateResponse.json()).data.product.activo,
            0,
        );

        const detailAfterDeactivate = await apiRequest(
            baseUrl,
            `/api/productos/${product.id}`,
        );
        assert.equal(detailAfterDeactivate.status, 200);
        assert.equal(
            Number((await detailAfterDeactivate.json()).data.product.stock_actual),
            0,
        );

        const reactivateResponse = await apiRequest(
            baseUrl,
            `/api/productos/${product.id}/reactivar`,
            { method: 'PATCH' },
        );
        assert.equal(reactivateResponse.status, 200);
        assert.equal(
            (await reactivateResponse.json()).data.product.activo,
            1,
        );

        const [audits] = await queryTestDatabase(
            `SELECT accion FROM auditorias
             WHERE tabla_afectada = ? AND registro_id = ?
             ORDER BY id`,
            ['productos', product.id],
        );
        assert.deepEqual(
            audits.map((row) => row.accion),
            ['INSERTAR', 'ANULAR', 'REACTIVAR'],
        );
    });
});

test('POST rejects missing and inactive categories with uniform HTTP errors', async () => {
    await withTestServer(async (baseUrl, prefix) => {
        const missingCategory = await apiRequest(baseUrl, '/api/productos', {
            method: 'POST',
            body: productInput(prefix, 'MISSING-CATEGORY', {
                categoria_id: 999999,
            }),
        });
        const missingBody = await missingCategory.json();
        assert.equal(missingCategory.status, 422);
        assert.equal(missingBody.success, false);
        assert.ok(Array.isArray(missingBody.errors));

        const inactiveCategory = await apiRequest(baseUrl, '/api/productos', {
            method: 'POST',
            body: productInput(prefix, 'INACTIVE-CATEGORY', {
                categoria_id: 97002,
            }),
        });
        assert.equal(inactiveCategory.status, 422);
    });
});

test('routes enforce authentication and product permissions', async () => {
    await withTestServer(async (baseUrl, prefix) => {
        const unauthenticated = await apiRequest(baseUrl, '/api/productos', {
            authenticated: false,
        });
        assert.equal(unauthenticated.status, 401);

        const forbidden = await apiRequest(baseUrl, '/api/productos', {
            method: 'POST',
            userId: TEST_USER_IDS.cashier,
            body: productInput(prefix, 'FORBIDDEN'),
        });
        const forbiddenBody = await forbidden.json();
        assert.equal(forbidden.status, 403);
        assert.equal(forbiddenBody.success, false);
        assert.ok(Array.isArray(forbiddenBody.errors));
    });
});
