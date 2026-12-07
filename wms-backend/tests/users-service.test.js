const assert = require('node:assert/strict');
const test = require('node:test');

const { PERMISSIONS, ROLES } = require('../src/config/permissions');
const usersModel = require('../src/models/administracion/users/users.model');
const usersService = require('../src/services/administracion/users/users.service');

function createMockExecutor(users = [], totalRecords = users.length) {
    return {
        calls: [],
        async execute(sql, parameters) {
            this.calls.push({ sql, parameters });
            if (sql.includes('COUNT(*)')) {
                return [[{ total: totalRecords }], []];
            }
            return [users, []];
        },
    };
}

test('usersService.listUsers - rechaza usuario sin autenticación', async () => {
    await assert.rejects(
        usersService.listUsers({ authenticatedUser: null, filters: {} }),
        (error) => error.statusCode === 401
    );
});

test('usersService.listUsers - rechaza rol sin permiso (CAJERO)', async () => {
    await assert.rejects(
        usersService.listUsers({
            authenticatedUser: { id: 1, role: ROLES.CAJERO },
            filters: {},
        }),
        (error) => error.statusCode === 403
    );
});

test('usersService.listUsers - permite roles autorizados (ADMINISTRADOR)', async () => {
    const originalListUsers = usersModel.listUsers;
    const executor = createMockExecutor([], 0);
    usersModel.listUsers = async (filters) => originalListUsers(filters, executor);

    try {
        const result = await usersService.listUsers({
            authenticatedUser: { id: 1, role: ROLES.ADMINISTRADOR },
            filters: { page: 1, limit: 10 },
        });
        assert.ok(result);
        assert.ok(Array.isArray(result.users));
        assert.equal(result.pagination.page, 1);
        assert.equal(result.pagination.limit, 10);
    } finally {
        usersModel.listUsers = originalListUsers;
    }
});