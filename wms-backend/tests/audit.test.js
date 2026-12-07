const assert = require('node:assert/strict');
const test = require('node:test');

const { ROLES } = require('../src/config/permissions');
const auditModel = require('../src/models/administracion/audit.model');
const auditService = require('../src/services/administracion/audit.service');

function createMockExecutor() {
    return {
        calls: [],
        async execute(sql, parameters) {
            this.calls.push({ sql, parameters });
            if (sql.includes('COUNT(*)')) {
                return [[{ total: 0 }], []];
            }
            return [[], []];
        },
    };
}

test('auditService.listAudits - rechaza usuario sin autenticación', async () => {
    await assert.rejects(
        auditService.listAudits({ authenticatedUser: null, filters: {} }),
        (error) => error.statusCode === 401
    );
});

test('auditService.listAudits - rechaza rol sin permiso', async () => {
    await assert.rejects(
        auditService.listAudits({
            authenticatedUser: { id: 1, role: ROLES.CAJERO },
            filters: {},
        }),
        (error) => error.statusCode === 403
    );
});

test('auditService.listAudits - permite roles autorizados y arma la paginación', async () => {
    const originalListAudits = auditModel.listAudits;
    auditModel.listAudits = async () => ({
        audits: [{ id: 1, accion: 'INSERTAR' }],
        totalRecords: 25,
    });

    try {
        const result = await auditService.listAudits({
            authenticatedUser: { id: 1, role: ROLES.ADMINISTRADOR },
            filters: { page: 2, limit: 10 },
        });

        assert.equal(result.audits.length, 1);
        assert.equal(result.pagination.page, 2);
        assert.equal(result.pagination.limit, 10);
        assert.equal(result.pagination.totalRecords, 25);
        assert.equal(result.pagination.totalPages, 3);
        assert.equal(result.pagination.hasNextPage, true);
        assert.equal(result.pagination.hasPreviousPage, true);
    } finally {
        auditModel.listAudits = originalListAudits;
    }
});

test('auditModel.listAudits - construye filtros, búsqueda y paginación parametrizados', async () => {
    const executor = createMockExecutor();

    await auditModel.listAudits({
        page: 2,
        limit: 10,
        search: 'producto',
        accion: 'INSERTAR',
        tablaAfectada: 'productos',
        estado: 'EXITOSO',
        dateFrom: '2026-11-01',
        dateTo: '2026-11-30',
        sortBy: 'fecha_auditoria',
        sortOrder: 'DESC',
    }, executor);

    const countCall = executor.calls.find((call) => call.sql.includes('COUNT(*)'));
    const dataCall = executor.calls.find((call) => !call.sql.includes('COUNT(*)'));

    assert.ok(countCall, 'debe ejecutar la consulta de conteo');
    assert.ok(dataCall, 'debe ejecutar la consulta de datos');

    assert.match(countCall.sql, /LEFT JOIN usuarios u ON u\.id = a\.usuario_id/);
    assert.match(countCall.sql, /a\.accion = \?/);
    assert.match(countCall.sql, /a\.tabla_afectada = \?/);
    assert.match(countCall.sql, /a\.estado = \?/);
    assert.match(countCall.sql, /DATE\(a\.fecha_auditoria\) >= \?/);
    assert.match(countCall.sql, /DATE\(a\.fecha_auditoria\) <= \?/);

    // 4 términos de búsqueda + accion + tablaAfectada + estado + dateFrom + dateTo
    assert.equal(countCall.parameters.length, 9);

    assert.match(dataCall.sql, /ORDER BY a\.fecha_auditoria DESC/);
    assert.match(dataCall.sql, /LIMIT \? OFFSET \?/);
    assert.equal(dataCall.parameters[dataCall.parameters.length - 1], 10); // offset (page 2, limit 10)
    assert.equal(dataCall.parameters[dataCall.parameters.length - 2], 10); // limit
});

test('auditModel.listAudits - aplica lista blanca de ordenamiento', async () => {
    const executor = createMockExecutor();

    await auditModel.listAudits({
        sortBy: 'DROP TABLE auditorias',
        sortOrder: 'INVALID',
    }, executor);

    const dataCall = executor.calls.find((call) => !call.sql.includes('COUNT(*)'));

    assert.match(dataCall.sql, /ORDER BY a\.fecha_auditoria DESC/);
    assert.doesNotMatch(dataCall.sql, /DROP TABLE/);
});
