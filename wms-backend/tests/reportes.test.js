const assert = require('node:assert/strict');
const test = require('node:test');

const { ROLES } = require('../src/config/permissions');
const reportesModel = require('../src/models/administracion/reportes/reportes.model');
const reportesService = require('../src/services/administracion/reportes/reportes.service');

function mockModel(overrides) {
    const originals = {};
    for (const [name, value] of Object.entries(overrides)) {
        originals[name] = reportesModel[name];
        reportesModel[name] = value;
    }
    return () => {
        for (const [name, value] of Object.entries(originals)) {
            reportesModel[name] = value;
        }
    };
}

// ---------- Autorización ----------

test('reportes: ventas rechaza usuario sin autenticación (401)', async () => {
    await assert.rejects(
        reportesService.getSalesReport({ authenticatedUser: null, filters: {} }),
        (e) => e.statusCode === 401
    );
});

test('reportes: ventas rechaza rol sin permiso reportes.ver (403)', async () => {
    await assert.rejects(
        reportesService.getSalesReport({ authenticatedUser: { id: 1, role: ROLES.CAJERO }, filters: {} }),
        (e) => e.statusCode === 403
    );
});

test('reportes: compras rechaza rol sin permiso reportes.compras.ver (403)', async () => {
    await assert.rejects(
        reportesService.getPurchasesReport({ authenticatedUser: { id: 1, role: ROLES.CAJERO }, filters: {} }),
        (e) => e.statusCode === 403
    );
});

test('reportes: caja rechaza rol sin permiso reportes.caja.ver (403)', async () => {
    await assert.rejects(
        reportesService.getCashMovementsReport({ authenticatedUser: { id: 1, role: ROLES.ALMACENERO }, filters: {} }),
        (e) => e.statusCode === 403
    );
});

// ---------- Consulta (con modelo mockeado) ----------

test('reportes: ventas permite roles autorizados y expone sales/summary/filters', async () => {
    const restore = mockModel({
        salesReport: async () => ({
            sales: [{ id: 1, total: 9 }],
            summary: { count: 1, amount: 9 },
        }),
    });

    try {
        const result = await reportesService.getSalesReport({
            authenticatedUser: { id: 1, role: ROLES.ADMINISTRADOR },
            filters: { estado: 'COMPLETADA' },
        });

        assert.equal(result.sales.length, 1);
        assert.equal(result.summary.amount, 9);
        assert.equal(result.filters.estado, 'COMPLETADA');
    } finally {
        restore();
    }
});

test('reportes: compras permite ENCARGADO_COMPRAS', async () => {
    const restore = mockModel({
        purchasesReport: async () => ({ purchases: [], summary: { count: 0, amount: 0 } }),
    });

    try {
        const result = await reportesService.getPurchasesReport({
            authenticatedUser: { id: 6, role: ROLES.ENCARGADO_COMPRAS },
            filters: {},
        });
        assert.deepEqual(result.summary, { count: 0, amount: 0 });
    } finally {
        restore();
    }
});

test('reportes: caja permite RESPONSABLE_CAJA', async () => {
    const restore = mockModel({
        cashMovementsReport: async () => ({ movements: [], summary: { count: 0, ingresos: 0, egresos: 0 } }),
    });

    try {
        const result = await reportesService.getCashMovementsReport({
            authenticatedUser: { id: 9, role: ROLES.RESPONSABLE_CAJA },
            filters: {},
        });
        assert.equal(result.summary.ingresos, 0);
    } finally {
        restore();
    }
});

// ---------- SQL parametrizado y filtros ----------

test('reportes.model: ventas excluye anuladas por defecto y parametriza rango/estado', async () => {
    const calls = [];
    const executor = {
        async execute(sql, parameters) {
            calls.push({ sql, parameters });
            return [[], []];
        },
    };

    await reportesModel.salesReport(
        { desde: '2026-11-01 00:00:00', hasta: '2026-11-30 23:59:59', estado: 'COMPLETADA' },
        executor
    );

    const dataCall = calls[0];
    assert.match(dataCall.sql, /FROM ventas v/);
    assert.match(dataCall.sql, /LEFT JOIN usuarios u ON u\.id = v\.usuario_id/);
    assert.match(dataCall.sql, /v\.estado = \?/);
    assert.match(dataCall.sql, /v\.fecha_venta >= \?/);
    assert.match(dataCall.sql, /v\.fecha_venta <= \?/);
    assert.deepEqual(dataCall.parameters, ['2026-11-01 00:00:00', '2026-11-30 23:59:59', 'COMPLETADA']);
});

test('reportes.model: productos más vendidos solo cuenta COMPLETADA y aplica límite', async () => {
    const calls = [];
    const executor = {
        async execute(sql, parameters) {
            calls.push({ sql, parameters });
            return [[], []];
        },
    };

    await reportesModel.topProductsReport({ desde: '2026-11-01 00:00:00', limit: 5 }, executor);

    const dataCall = calls[0];
    assert.match(dataCall.sql, /INNER JOIN ventas v ON v\.id = dv\.venta_id/);
    assert.match(dataCall.sql, /v\.estado = 'COMPLETADA'/);
    assert.match(dataCall.sql, /GROUP BY p\.id, p\.nombre/);
    assert.match(dataCall.sql, /LIMIT \?/);
    assert.equal(dataCall.parameters[dataCall.parameters.length - 1], 5);
});

test('reportes.model: stock bajo usa umbral real y filtra por categoría', async () => {
    const calls = [];
    const executor = {
        async execute(sql, parameters) {
            calls.push({ sql, parameters });
            return [[], []];
        },
    };

    await reportesModel.lowStockReport({ categoriaId: 3, limit: 20 }, executor);

    const dataCall = calls[0];
    assert.match(dataCall.sql, /p\.stock_actual <= p\.stock_minimo/);
    assert.match(dataCall.sql, /p\.categoria_id = \?/);
    assert.deepEqual(dataCall.parameters, [3, 20]);
});

test('reportes.model: compras agrupa por ingreso y usa detalle_ingresos.subtotal', async () => {
    const calls = [];
    const executor = {
        async execute(sql, parameters) {
            calls.push({ sql, parameters });
            return [[], []];
        },
    };

    await reportesModel.purchasesReport({ proveedorId: 2 }, executor);

    const dataCall = calls[0];
    assert.match(dataCall.sql, /FROM ingresos i/);
    assert.match(dataCall.sql, /LEFT JOIN proveedores pr ON pr\.id = i\.proveedor_id/);
    assert.match(dataCall.sql, /SUM\(di\.subtotal\)/);
    assert.match(dataCall.sql, /i\.proveedor_id = \?/);
    assert.equal(dataCall.parameters[0], 2);
});

test('reportes.model: movimientos de caja filtra por tipo y agrega ingresos/egresos', async () => {
    const calls = [];
    const executor = {
        async execute(sql, parameters) {
            calls.push({ sql, parameters });
            return [[], []];
        },
    };

    await reportesModel.cashMovementsReport({ desde: '2026-11-01 00:00:00', tipo: 'INGRESO' }, executor);

    const dataCall = calls[0];
    const summaryCall = calls[1];
    assert.match(dataCall.sql, /FROM movimientos_caja m/);
    assert.match(dataCall.sql, /m\.tipo = \?/);
    assert.equal(dataCall.parameters[dataCall.parameters.length - 1], 'INGRESO');
    assert.match(summaryCall.sql, /m\.tipo = 'INGRESO'/);
    assert.match(summaryCall.sql, /m\.tipo = 'EGRESO'/);
});
