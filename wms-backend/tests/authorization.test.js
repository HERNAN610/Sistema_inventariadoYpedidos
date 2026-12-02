const assert = require('node:assert/strict');
const test = require('node:test');

const { PERMISSIONS, ROLES } = require('../src/config/permissions');
const { authorize } = require('../src/middlewares/authorization.middleware');

function checkPermission(role, permission) {
    const req = role ? { user: { id: 1, role } } : {};
    const res = {
        statusCode: 200,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
    let nextError = null;
    let nextCalled = false;

    authorize(permission)(req, res, (error) => {
        nextError = error || null;
        nextCalled = true;
    });

    return { res, nextError, nextCalled };
}

test('RBAC matrix defines exactly ten roles, no wildcard, and grants known permissions only', () => {
    const expectedRoles = [
        'ADMINISTRADOR',
        'SUPERVISOR',
        'ALMACENERO',
        'CAJERO',
        'AUDITOR',
        'ENCARGADO_COMPRAS',
        'GERENTE',
        'ASISTENTE',
        'RESPONSABLE_CAJA',
        'CONSULTOR',
    ];

    assert.deepEqual(Object.values(ROLES), expectedRoles);
    assert.equal(Object.prototype.hasOwnProperty.call(PERMISSIONS, '*'), false);

    for (const role of expectedRoles) {
        for (const [permission, allowedRoles] of Object.entries(PERMISSIONS)) {
            const result = checkPermission(role, permission);
            assert.equal(
                result.res.statusCode,
                allowedRoles.includes(role) ? 200 : 403,
                `${role} on ${permission}`,
            );
            assert.equal(result.nextCalled, allowedRoles.includes(role));
        }
    }
});

test('required administrator, warehouse, sales, supervisor, and auditor permissions are granted', () => {
    assert.equal(checkPermission(ROLES.ADMINISTRADOR, 'usuarios.administrar').res.statusCode, 200);
    assert.equal(checkPermission(ROLES.ALMACENERO, 'productos.crear').res.statusCode, 200);
    assert.equal(checkPermission(ROLES.CAJERO, 'ventas.crear').res.statusCode, 200);
    assert.equal(checkPermission(ROLES.SUPERVISOR, 'ventas.anular').res.statusCode, 200);
    assert.equal(checkPermission(ROLES.SUPERVISOR, 'ingresos.anular').res.statusCode, 200);
    assert.equal(checkPermission(ROLES.AUDITOR, 'auditorias.listar').res.statusCode, 200);
});

test('cashier, consultant, and read-only roles cannot administer or modify unauthorized resources', () => {
    assert.equal(checkPermission(ROLES.CAJERO, 'usuarios.administrar').res.statusCode, 403);
    assert.equal(checkPermission(ROLES.CONSULTOR, 'productos.editar').res.statusCode, 403);
    assert.equal(checkPermission(ROLES.AUDITOR, 'ventas.anular').res.statusCode, 403);
    assert.equal(checkPermission(ROLES.GERENTE, 'productos.crear').res.statusCode, 403);
});

test('authorization distinguishes unauthenticated, denied, and unconfigured permissions', () => {
    const unauthenticated = checkPermission(null, 'productos.listar');
    const denied = checkPermission(ROLES.CAJERO, 'usuarios.administrar');
    const unknown = checkPermission(ROLES.ADMINISTRADOR, 'productos.importar');

    assert.equal(unauthenticated.res.statusCode, 401);
    assert.deepEqual(unauthenticated.res.body.errors, []);
    assert.equal(denied.res.statusCode, 403);
    assert.deepEqual(denied.res.body.errors, []);
    assert.equal(unknown.nextError.statusCode, 500);
    assert.match(unknown.nextError.message, /Permiso no configurado/);
});
