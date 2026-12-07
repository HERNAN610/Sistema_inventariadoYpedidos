const reportesModel = require('../../../models/administracion/reportes/reportes.model');
const { PERMISSIONS, ROLES } = require('../../../config/permissions');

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
 * Verifica sesión y permiso antes de ejecutar el reporte.
 */
function authorizeReport(authenticatedUser, permissionName) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission(permissionName);
    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para consultar este reporte.', 403);
    }
}

/**
 * Reporte de ventas por rango de fechas.
 */
async function getSalesReport({ authenticatedUser, filters } = {}) {
    authorizeReport(authenticatedUser, 'reportes.ver');
    const { sales, summary } = await reportesModel.salesReport(filters);
    return { sales, summary, filters };
}

/**
 * Reporte de productos más vendidos.
 */
async function getTopProductsReport({ authenticatedUser, filters } = {}) {
    authorizeReport(authenticatedUser, 'reportes.ver');
    const topProducts = await reportesModel.topProductsReport(filters);
    return { topProducts, filters };
}

/**
 * Reporte de inventario con stock bajo.
 */
async function getLowStockReport({ authenticatedUser, filters } = {}) {
    authorizeReport(authenticatedUser, 'reportes.ver');
    const products = await reportesModel.lowStockReport(filters);
    return { products, filters };
}

/**
 * Reporte de compras por proveedor.
 */
async function getPurchasesReport({ authenticatedUser, filters } = {}) {
    authorizeReport(authenticatedUser, 'reportes.compras.ver');
    const { purchases, summary } = await reportesModel.purchasesReport(filters);
    return { purchases, summary, filters };
}

/**
 * Reporte de movimientos de caja.
 */
async function getCashMovementsReport({ authenticatedUser, filters } = {}) {
    authorizeReport(authenticatedUser, 'reportes.caja.ver');
    const { movements, summary } = await reportesModel.cashMovementsReport(filters);
    return { movements, summary, filters };
}

module.exports = {
    getSalesReport,
    getTopProductsReport,
    getLowStockReport,
    getPurchasesReport,
    getCashMovementsReport,
    getConfiguredRoles,
    getAllowedRolesForPermission,
};
