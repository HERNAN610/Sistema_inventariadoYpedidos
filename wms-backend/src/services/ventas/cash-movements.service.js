const { PERMISSIONS, ROLES } = require('../../config/permissions');
const cashMovementsModel = require('../../models/ventas/cash-movements.model');
const {
    isPositiveInteger,
    isValidDate,
} = require('../../validators/common/rules');

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function getConfiguredMovementRoles(permissionMap = PERMISSIONS) {
    const permissionName = 'movimientos_caja.listar';
    const configuredRoles = permissionMap
        && Object.prototype.hasOwnProperty.call(permissionMap, permissionName)
        ? permissionMap[permissionName]
        : null;
    const knownRoles = new Set(Object.values(ROLES));

    if (!Array.isArray(configuredRoles)
        || configuredRoles.length === 0
        || new Set(configuredRoles).size !== configuredRoles.length
        || configuredRoles.some((role) => !knownRoles.has(role))) {
        throw createError('La configuración de permisos de movimientos de caja no es válida.', 500);
    }

    return configuredRoles;
}

function formatDateFilter(value, key) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return key === 'hasta'
            ? `${value} 23:59:59.999`
            : `${value} 00:00:00.000`;
    }

    return new Date(value).toISOString().slice(0, 23).replace('T', ' ');
}

function getUtcTimestamp(dateTime) {
    return Date.parse(`${dateTime.replace(' ', 'T')}Z`);
}

function normalizeFilters(filters = {}) {
    if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
        throw createError('Los filtros de consulta no son válidos.', 400);
    }

    const normalized = {};
    for (const [sourceKey, targetKey] of [['turnoId', 'turnoId'], ['cajaId', 'cajaId']]) {
        if (Object.prototype.hasOwnProperty.call(filters, sourceKey)
            && filters[sourceKey] !== undefined) {
            if (!isPositiveInteger(filters[sourceKey])) {
                throw createError(`El filtro ${sourceKey} debe ser un entero positivo.`, 400);
            }
            normalized[targetKey] = Number(filters[sourceKey]);
        }
    }

    for (const key of ['desde', 'hasta']) {
        if (Object.prototype.hasOwnProperty.call(filters, key)
            && filters[key] !== undefined) {
            if (!isValidDate(filters[key])) {
                throw createError(`El filtro ${key} debe ser una fecha ISO válida.`, 400);
            }
            normalized[key] = formatDateFilter(filters[key], key);
        }
    }

    if (normalized.desde && normalized.hasta
        && getUtcTimestamp(normalized.desde) > getUtcTimestamp(normalized.hasta)) {
        throw createError('El rango de fechas no es válido.', 400);
    }

    return normalized;
}

async function listMovements({ authenticatedUser, filters } = {}) {
    if (!authenticatedUser
        || !isPositiveInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticación.', 401);
    }

    const allowedRoles = getConfiguredMovementRoles();
    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para consultar movimientos de caja.', 403);
    }

    const normalizedFilters = normalizeFilters(filters);
    if (authenticatedUser.role === ROLES.CAJERO) {
        return cashMovementsModel.listForTurnOwner(
            Number(authenticatedUser.id),
            normalizedFilters,
        );
    }

    return cashMovementsModel.listAll(normalizedFilters);
}

module.exports = {
    listMovements,
    normalizeFilters,
    getConfiguredMovementRoles,
};
