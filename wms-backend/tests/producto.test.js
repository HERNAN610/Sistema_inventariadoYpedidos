const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const test = require('node:test');

const app = require('../src/app');
const pool = require('../src/config/db');
const authModel = require('../src/models/administracion/auth/auth.model');
const productoModel = require('../src/models/almacen/producto.model');
const auditService = require('../src/services/administracion/audit.service');

const testSecret = 'test-secret-with-at-least-thirty-two-characters';

async function withServer(callback) {
    process.env.JWT_SECRET = testSecret;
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

function tokenFor(role, id = 7) {
    return jwt.sign({}, testSecret, { subject: String(id), expiresIn: '1h' });
}

async function request(baseUrl, path, options = {}, role = 'ALMACENERO') {
    const headers = { ...(options.headers || {}) };
    if (options.auth !== false) {
        headers.authorization = `Bearer ${tokenFor(role)}`;
    }
    if (options.body !== undefined) {
        headers['content-type'] = 'application/json';
    }

    return fetch(`${baseUrl}${path}`, {
        method: options.method,
        headers,
        body: options.body === undefined
            ? undefined
            : JSON.stringify(options.body),
    });
}

function sampleProduct(overrides = {}) {
    return {
        id: 12,
        codigo_sku: 'SKU-0012',
        codigo_barras: '7750000000120',
        nombre: 'Aceite 1 litro',
        descripcion: 'Aceite vegetal',
        categoria_id: 1,
        categoria_nombre: 'Abarrotes',
        stock_actual: 20,
        stock_minimo: 5,
        precio_unitario: '8.50',
        activo: 1,
        created_at: '2026-11-29T00:43:27.000Z',
        updated_at: '2026-11-29T00:43:27.000Z',
        ...overrides,
    };
}

test('productos supports listing and detail', async () => {
    const originalFindActive = authModel.findActiveUserById;
    const originalList = productoModel.listProducts;
    const originalFind = productoModel.findProductById;
    authModel.findActiveUserById = async (id) => ({
        id, username: 'almacen', activo: 1, role: 'ALMACENERO',
    });
    productoModel.listProducts = async (filters) => ({
        items: [sampleProduct()],
        total: 1,
    });
    productoModel.findProductById = async (id) => id === 12 ? sampleProduct() : null;

    try {
        await withServer(async (baseUrl) => {
            const listResponse = await request(
                baseUrl,
                '/api/productos?page=1&limit=20&search=aceite&activo=1',
            );
            const listBody = await listResponse.json();
            assert.equal(listResponse.status, 200);
            assert.equal(listBody.success, true);
            assert.equal(listBody.data.items.length, 1);
            assert.deepEqual(listBody.data.pagination, {
                page: 1,
                limit: 20,
                total: 1,
                pages: 1,
            });

            const detailResponse = await request(baseUrl, '/api/productos/12');
            const detailBody = await detailResponse.json();
            assert.equal(detailResponse.status, 200);
            assert.equal(detailBody.data.product.codigo_sku, 'SKU-0012');

            const missingResponse = await request(baseUrl, '/api/productos/999');
            assert.equal(missingResponse.status, 404);
        });
    } finally {
        authModel.findActiveUserById = originalFindActive;
        productoModel.listProducts = originalList;
        productoModel.findProductById = originalFind;
    }
});

test('productos creates valid data and rejects duplicate SKU and barcode', async () => {
    const originals = {
        findActive: authModel.findActiveUserById,
        category: productoModel.findCategoryById,
        sku: productoModel.findProductBySku,
        barcode: productoModel.findProductByBarcode,
        create: productoModel.createProduct,
        transaction: pool.withTransaction,
        audit: auditService.recordAudit,
    };
    authModel.findActiveUserById = async (id) => ({
        id, username: 'almacen', activo: 1, role: 'ALMACENERO',
    });
    productoModel.findCategoryById = async () => ({ id: 1, nombre: 'Abarrotes', activo: 1 });
    productoModel.findProductBySku = async () => null;
    productoModel.findProductByBarcode = async () => null;
    productoModel.createProduct = async () => sampleProduct();
    pool.withTransaction = async (work) => work({ name: 'test-transaction' });
    auditService.recordAudit = async () => 1;

    try {
        await withServer(async (baseUrl) => {
            const validResponse = await request(baseUrl, '/api/productos', {
                method: 'POST',
                body: {
                    codigo_sku: 'SKU-0012',
                    codigo_barras: '7750000000120',
                    nombre: 'Aceite 1 litro',
                    descripcion: 'Aceite vegetal',
                    categoria_id: 1,
                    stock_minimo: 5,
                    precio_unitario: '8.50',
                },
            });
            assert.equal(validResponse.status, 201);

            productoModel.findProductBySku = async () => ({ id: 12 });
            const skuResponse = await request(baseUrl, '/api/productos', {
                method: 'POST',
                body: {
                    codigo_sku: 'SKU-0012',
                    nombre: 'Aceite',
                    precio_unitario: '8.50',
                },
            });
            assert.equal(skuResponse.status, 409);
            productoModel.findProductBySku = async () => null;

            productoModel.findProductByBarcode = async () => ({ id: 12 });
            const barcodeResponse = await request(baseUrl, '/api/productos', {
                method: 'POST',
                body: {
                    codigo_sku: 'SKU-0013',
                    codigo_barras: '7750000000120',
                    nombre: 'Aceite',
                    precio_unitario: '8.50',
                },
            });
            assert.equal(barcodeResponse.status, 409);
        });
    } finally {
        authModel.findActiveUserById = originals.findActive;
        productoModel.findCategoryById = originals.category;
        productoModel.findProductBySku = originals.sku;
        productoModel.findProductByBarcode = originals.barcode;
        productoModel.createProduct = originals.create;
        pool.withTransaction = originals.transaction;
        auditService.recordAudit = originals.audit;
    }
});

test('productos edits, anula and reactiva without changing stock_actual', async () => {
    const originals = {
        findActive: authModel.findActiveUserById,
        find: productoModel.findProductById,
        category: productoModel.findCategoryById,
        sku: productoModel.findProductBySku,
        barcode: productoModel.findProductByBarcode,
        update: productoModel.updateProduct,
        active: productoModel.setProductActive,
        transaction: pool.withTransaction,
        audit: auditService.recordAudit,
    };
    let currentRole = 'ALMACENERO';
    authModel.findActiveUserById = async (id) => ({
        id, username: 'almacen', activo: 1, role: currentRole,
    });
    productoModel.findProductById = async () => sampleProduct();
    productoModel.findCategoryById = async () => ({ id: 1, nombre: 'Abarrotes', activo: 1 });
    productoModel.findProductBySku = async () => null;
    productoModel.findProductByBarcode = async () => null;
    productoModel.updateProduct = async (id, input) => sampleProduct(input);
    productoModel.setProductActive = async (id, active) => sampleProduct({ activo: active ? 1 : 0 });
    pool.withTransaction = async (work) => work({ name: 'test-transaction' });
    auditService.recordAudit = async () => 1;

    try {
        await withServer(async (baseUrl) => {
            const editResponse = await request(baseUrl, '/api/productos/12', {
                method: 'PUT',
                body: {
                    codigo_sku: 'SKU-0012',
                    codigo_barras: '7750000000120',
                    nombre: 'Aceite vegetal',
                    categoria_id: 1,
                    stock_minimo: 8,
                    precio_unitario: '9.00',
                },
            });
            assert.equal(editResponse.status, 200);

            const forbiddenStock = await request(baseUrl, '/api/productos/12', {
                method: 'PUT',
                body: {
                    codigo_sku: 'SKU-0012',
                    nombre: 'Aceite',
                    precio_unitario: '9.00',
                    stock_actual: 100,
                },
            });
            assert.equal(forbiddenStock.status, 400);

            currentRole = 'SUPERVISOR';
            const anulResponse = await request(baseUrl, '/api/productos/12/anular', {
                method: 'PATCH',
            }, 'SUPERVISOR');
            assert.equal(anulResponse.status, 200);
            assert.equal((await anulResponse.json()).data.product.activo, 0);

            const reactResponse = await request(baseUrl, '/api/productos/12/reactivar', {
                method: 'PATCH',
            });
            assert.equal(reactResponse.status, 200);
            assert.equal((await reactResponse.json()).data.product.activo, 1);
        });
    } finally {
        authModel.findActiveUserById = originals.findActive;
        productoModel.findProductById = originals.find;
        productoModel.findCategoryById = originals.category;
        productoModel.findProductBySku = originals.sku;
        productoModel.findProductByBarcode = originals.barcode;
        productoModel.updateProduct = originals.update;
        productoModel.setProductActive = originals.active;
        pool.withTransaction = originals.transaction;
        auditService.recordAudit = originals.audit;
    }
});

test('productos rejects insufficient permissions, invalid IDs and incorrect data', async () => {
    const originalFindActive = authModel.findActiveUserById;
    authModel.findActiveUserById = async (id) => ({
        id, username: 'usuario', activo: 1, role: 'CAJERO',
    });

    try {
        await withServer(async (baseUrl) => {
            const deniedResponse = await request(baseUrl, '/api/productos', {
                method: 'POST',
                body: {
                    codigo_sku: 'SKU-0012',
                    nombre: 'Aceite',
                    precio_unitario: '8.50',
                },
            }, 'CAJERO');
            assert.equal(deniedResponse.status, 403);

            const invalidIdResponse = await request(baseUrl, '/api/productos/-1');
            assert.equal(invalidIdResponse.status, 400);

            authModel.findActiveUserById = async (id) => ({
                id, username: 'almacen', activo: 1, role: 'ALMACENERO',
            });
            const invalidDataResponse = await request(baseUrl, '/api/productos', {
                method: 'POST',
                body: {
                    codigo_sku: '',
                    nombre: '',
                    precio_unitario: '-1',
                },
            });
            assert.equal(invalidDataResponse.status, 400);
        });
    } finally {
        authModel.findActiveUserById = originalFindActive;
    }
});
