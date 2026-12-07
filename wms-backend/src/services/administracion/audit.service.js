const auditModel = require('../../models/administracion/audit.model');
const { PERMISSIONS, ROLES } = require('../../config/permissions');
const {
    isOptionalString,
    isPositiveInteger,
    isRequiredString,
} = require('../../validators/common/rules');

const SECRET_FIELD_PATTERN = /password|contrase(?:n|ñ)a|token|secret|secreto|authorization|credential|hash|api[_-]?key|private[_-]?key/i;
const AUDIT_STATES = new Set(['EXITOSO', 'FALLIDO']);

function sanitizeAuditData(value, visited = new WeakSet()) {
    if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) {
        if (typeof value === 'number' && !Number.isFinite(value)) {
            throw new TypeError('Los datos de auditoría deben ser serializables.');
        }
        return value;
    }

    if (Array.isArray(value)) {
        if (visited.has(value)) {
            throw new TypeError('Los datos de auditoría no pueden contener ciclos.');
        }
        visited.add(value);
        const sanitized = value.map((item) => sanitizeAuditData(item, visited));
        visited.delete(value);
        return sanitized;
    }

    if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) {
        throw new TypeError('Los datos de auditoría deben ser objetos JSON simples.');
    }
    if (visited.has(value)) {
        throw new TypeError('Los datos de auditoría no pueden contener ciclos.');
    }

    visited.add(value);
    const sanitized = Object.fromEntries(
        Object.entries(value)
            .filter(([key]) => !SECRET_FIELD_PATTERN.test(key))
            .map(([key, item]) => [key, sanitizeAuditData(item, visited)]),
    );
    visited.delete(value);
    return sanitized;
}

async function recordAudit(input, executor) {
    const record = {
        usuarioId: input.usuarioId === undefined ? null : input.usuarioId,
        accion: input.accion,
        tablaAfectada: input.tablaAfectada,
        registroId: input.registroId === undefined ? null : input.registroId,
        descripcion: input.descripcion === undefined ? null : input.descripcion,
        datosAnteriores: input.datosAnteriores === undefined
            ? null
            : input.datosAnteriores,
        datosNuevos: input.datosNuevos === undefined ? null : input.datosNuevos,
        ipOrigen: input.ipOrigen === undefined ? null : input.ipOrigen,
        estado: input.estado === undefined ? 'EXITOSO' : input.estado,
    };

    if (record.usuarioId !== null && !isPositiveInteger(record.usuarioId)) {
        throw new TypeError('usuarioId debe ser un entero positivo o null.');
    }
    if (record.registroId !== null && !isPositiveInteger(record.registroId)) {
        throw new TypeError('registroId debe ser un entero positivo o null.');
    }
    if (!isRequiredString(record.accion, 50)
        || !isRequiredString(record.tablaAfectada, 100)) {
        throw new TypeError('La acción y la tabla afectada son obligatorias.');
    }
    if (!isOptionalString(record.descripcion, 10000)
        || !isOptionalString(record.ipOrigen, 45)) {
        throw new TypeError('La descripción o IP de auditoría excede el límite permitido.');
    }
    if (!AUDIT_STATES.has(record.estado)) {
        throw new TypeError('El estado de auditoría no es válido.');
    }

    if (record.datosAnteriores !== null) {
        record.datosAnteriores = sanitizeAuditData(record.datosAnteriores);
    }
    if (record.datosNuevos !== null) {
        record.datosNuevos = sanitizeAuditData(record.datosNuevos);
    }

    return auditModel.createAudit(record, executor);
}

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
 * Lista auditorías con paginación, búsqueda, filtros y ordenamiento.
 * Solo lectura: no modifica ni elimina registros.
 */
async function listAudits({ authenticatedUser, filters } = {}) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission('auditorias.listar');

    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para listar auditorias.', 403);
    }

    const { audits, totalRecords } = await auditModel.listAudits(filters);

    const { page = 1, limit = 10 } = filters;
    const totalPages = Math.ceil(totalRecords / limit) || 1;

    return {
        audits,
        pagination: {
            page,
            limit,
            totalRecords,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
        },
        filters: {
            search: filters.search,
            accion: filters.accion,
            tablaAfectada: filters.tablaAfectada,
            estado: filters.estado,
            dateFrom: filters.dateFrom,
            dateTo: filters.dateTo,
            sortBy: filters.sortBy,
            sortOrder: filters.sortOrder,
        },
    };
}

module.exports = {
    recordAudit,
    sanitizeAuditData,
    listAudits,
    getConfiguredRoles,
    getAllowedRolesForPermission,
};
