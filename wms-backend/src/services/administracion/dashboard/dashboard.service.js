const dashboardModel = require('../../../models/administracion/dashboard/dashboard.model');
const { PERMISSIONS, ROLES } = require('../../../config/permissions');

const TOP_PRODUCTS_LIMIT = 5;

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function getConfiguredRoles(permissionName, permissionMap = PERMISSIONS) {
    const configuredRoles = permissionMap
        && Object.prototype.hasOwnProperty.call(permissionMap, permissionName)
        ? permissionMap[permissionName]
        : null;

    const knownRoles = new Set(Object.values(ROLES));

    if (!Array.isArray(configuredRoles)
        || configuredRoles.length === 0
        || new Set(configuredRoles).size !== configuredRoles.length
        || configuredRoles.some((role) => !knownRoles.has(role))) {
        throw createError(`La configuracion de permisos para ${permissionName} no es valida.`, 500);
    }

    return configuredRoles;
}

function getAllowedRolesForPermission(permissionName) {
    return getConfiguredRoles(permissionName);
}

/**
 * Formatea una fecha a 'YYYY-MM-DD HH:mm:ss' en UTC.
 * @param {Date} date
 * @returns {string}
 */
function formatDateTime(date) {
    return date.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Calcula los límites de un día y de un mes en UTC tomando como referencia "now".
 * @param {Date} [reference=new Date()]
 * @returns {{day: {from: string, to: string}, month: {from: string, to: string}, year: number}}
 */
function getRangeBounds(reference = new Date()) {
    const dayStart = new Date(Date.UTC(
        reference.getUTCFullYear(),
        reference.getUTCMonth(),
        reference.getUTCDate(),
        0, 0, 0
    ));
    const dayEnd = new Date(Date.UTC(
        reference.getUTCFullYear(),
        reference.getUTCMonth(),
        reference.getUTCDate(),
        23, 59, 59
    ));
    const monthStart = new Date(Date.UTC(
        reference.getUTCFullYear(),
        reference.getUTCMonth(),
        1, 0, 0, 0
    ));
    const monthEnd = new Date(Date.UTC(
        reference.getUTCFullYear(),
        reference.getUTCMonth() + 1,
        0, 23, 59, 59
    ));

    return {
        day: { from: formatDateTime(dayStart), to: formatDateTime(dayEnd) },
        month: { from: formatDateTime(monthStart), to: formatDateTime(monthEnd) },
        year: reference.getUTCFullYear(),
    };
}

/**
 * Construye el resumen de indicadores del Dashboard.
 */
async function getSummary({ authenticatedUser } = {}, { now = new Date() } = {}) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission('dashboard.ver');

    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para ver el panel.', 403);
    }

    const bounds = getRangeBounds(now);

    const [
        users,
        products,
        catalogs,
        openCashShifts,
        salesToday,
        salesMonth,
        salesByMonth,
        topProducts,
    ] = await Promise.all([
        dashboardModel.countUsers(),
        dashboardModel.countProducts(),
        dashboardModel.countCatalogs(),
        dashboardModel.countOpenCashShifts(),
        dashboardModel.sumCompletedSales(bounds.day.from, bounds.day.to),
        dashboardModel.sumCompletedSales(bounds.month.from, bounds.month.to),
        dashboardModel.listCompletedSalesByMonth(bounds.year),
        dashboardModel.listTopProducts(TOP_PRODUCTS_LIMIT),
    ]);

    return {
        generatedAt: now.toISOString(),
        users,
        products,
        catalogs,
        cash: {
            openShifts: openCashShifts,
        },
        sales: {
            today: salesToday,
            month: salesMonth,
            byMonth: salesByMonth,
        },
        topProducts,
    };
}

module.exports = {
    getSummary,
    getRangeBounds,
    getConfiguredRoles,
    getAllowedRolesForPermission,
};
