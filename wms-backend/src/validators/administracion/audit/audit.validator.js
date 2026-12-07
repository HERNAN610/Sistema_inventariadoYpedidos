const {
    isValidDate,
    isValidSearchTerm,
} = require('../../../validators/common/rules');

const ALLOWED_SORT_FIELDS = new Set(['id', 'accion', 'tabla_afectada', 'estado', 'fecha_auditoria']);
const ALLOWED_SORT_ORDERS = new Set(['ASC', 'DESC']);
const ALLOWED_LIMITS = new Set([10, 20, 50, 100]);
const ALLOWED_STATES = new Set(['EXITOSO', 'FALLIDO']);
const MAX_FILTER_LENGTH = 100;

function validateListAuditsQuery(req, res, next) {
    try {
        const query = req.query || {};
        const errors = [];

        // Validar paginación
        const page = query.page === undefined ? 1 : Number(query.page);
        const limit = query.limit === undefined ? 10 : Number(query.limit);

        if (!Number.isSafeInteger(page) || page < 1) {
            errors.push({ field: 'page', message: 'Debe ser un entero positivo.' });
        }

        if (!Number.isSafeInteger(limit) || !ALLOWED_LIMITS.has(limit)) {
            errors.push({
                field: 'limit',
                message: `Debe ser uno de los siguientes valores: ${Array.from(ALLOWED_LIMITS).join(', ')}.`,
            });
        }

        // Validar búsqueda
        if (Object.prototype.hasOwnProperty.call(query, 'search') && query.search !== undefined && query.search !== '') {
            const search = query.search;
            if (typeof search !== 'string' || !isValidSearchTerm(search, MAX_FILTER_LENGTH)) {
                errors.push({
                    field: 'search',
                    message: 'El término de búsqueda debe ser una cadena válida (máx. 100 caracteres).',
                });
            }
        }

        // Validar acción
        if (Object.prototype.hasOwnProperty.call(query, 'accion') && query.accion !== undefined && query.accion !== '') {
            const accion = query.accion;
            if (typeof accion !== 'string' || accion.trim().length === 0 || accion.trim().length > 50) {
                errors.push({
                    field: 'accion',
                    message: 'La acción debe ser una cadena de máx. 50 caracteres.',
                });
            }
        }

        // Validar tabla afectada
        if (Object.prototype.hasOwnProperty.call(query, 'tablaAfectada') && query.tablaAfectada !== undefined && query.tablaAfectada !== '') {
            const tablaAfectada = query.tablaAfectada;
            if (typeof tablaAfectada !== 'string' || tablaAfectada.trim().length === 0 || tablaAfectada.trim().length > 100) {
                errors.push({
                    field: 'tablaAfectada',
                    message: 'La tabla afectada debe ser una cadena de máx. 100 caracteres.',
                });
            }
        }

        // Validar estado
        if (Object.prototype.hasOwnProperty.call(query, 'estado') && query.estado !== undefined && query.estado !== '') {
            const estado = query.estado;
            if (typeof estado !== 'string' || !ALLOWED_STATES.has(estado.toUpperCase())) {
                errors.push({
                    field: 'estado',
                    message: `El estado debe ser uno de: ${Array.from(ALLOWED_STATES).join(', ')}.`,
                });
            }
        }

        // Validar rango de fechas
        if (Object.prototype.hasOwnProperty.call(query, 'dateFrom') && query.dateFrom !== undefined && query.dateFrom !== '') {
            const dateFrom = query.dateFrom;
            if (typeof dateFrom !== 'string' || !isValidDate(dateFrom)) {
                errors.push({
                    field: 'dateFrom',
                    message: 'La fecha de inicio debe tener formato YYYY-MM-DD o ISO 8601.',
                });
            }
        }

        if (Object.prototype.hasOwnProperty.call(query, 'dateTo') && query.dateTo !== undefined && query.dateTo !== '') {
            const dateTo = query.dateTo;
            if (typeof dateTo !== 'string' || !isValidDate(dateTo)) {
                errors.push({
                    field: 'dateTo',
                    message: 'La fecha de fin debe tener formato YYYY-MM-DD o ISO 8601.',
                });
            }
        }

        // Coherencia del rango de fechas
        if (query.dateFrom && query.dateTo && !errors.some(e => e.field === 'dateFrom' || e.field === 'dateTo')) {
            const fromDate = new Date(query.dateFrom);
            const toDate = new Date(query.dateTo);
            if (fromDate > toDate) {
                errors.push({
                    field: 'dateRange',
                    message: 'La fecha de inicio no puede ser posterior a la fecha de fin.',
                });
            }
        }

        // Validar ordenamiento
        if (Object.prototype.hasOwnProperty.call(query, 'sortBy') && query.sortBy !== undefined && query.sortBy !== '') {
            const sortBy = query.sortBy;
            if (typeof sortBy !== 'string' || !ALLOWED_SORT_FIELDS.has(sortBy)) {
                errors.push({
                    field: 'sortBy',
                    message: `El campo de ordenamiento debe ser uno de: ${Array.from(ALLOWED_SORT_FIELDS).join(', ')}.`,
                });
            }
        }

        if (Object.prototype.hasOwnProperty.call(query, 'sortOrder') && query.sortOrder !== undefined && query.sortOrder !== '') {
            const sortOrder = query.sortOrder;
            if (typeof sortOrder !== 'string' || !ALLOWED_SORT_ORDERS.has(sortOrder.toUpperCase())) {
                errors.push({
                    field: 'sortOrder',
                    message: 'La dirección de ordenamiento debe ser ASC o DESC.',
                });
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Parámetros de consulta inválidos.',
                errors,
            });
        }

        // Normalizar y adjuntar parámetros validados
        req.validatedQuery = {
            page,
            limit,
            search: query.search?.trim() || undefined,
            accion: query.accion?.trim() || undefined,
            tablaAfectada: query.tablaAfectada?.trim() || undefined,
            estado: query.estado ? query.estado.toUpperCase() : undefined,
            dateFrom: query.dateFrom?.trim() || undefined,
            dateTo: query.dateTo?.trim() || undefined,
            sortBy: query.sortBy || 'fecha_auditoria',
            sortOrder: query.sortOrder ? query.sortOrder.toUpperCase() : 'DESC',
        };

        return next();
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Error interno del servidor.',
            errors: [],
        });
    }
}

module.exports = {
    validateListAuditsQuery,
};
