const { isValidDate, isPositiveInteger } = require('../../../validators/common/rules');

const ALLOWED_LIMITS = new Set([5, 10, 20, 50, 100]);
const ALLOWED_SALES_STATES = new Set(['COMPLETADA', 'ANULADA', 'TODAS']);
const ALLOWED_MOVEMENT_TYPES = new Set(['INGRESO', 'EGRESO', 'TODOS']);
const MAX_ID = 2147483647;

/**
 * Valida un rango de fechas opcional (desde/hasta) y su coherencia.
 */
function pushDateErrors(query, errors) {
    if (Object.prototype.hasOwnProperty.call(query, 'desde') && query.desde !== undefined && query.desde !== '') {
        if (typeof query.desde !== 'string' || !isValidDate(query.desde)) {
            errors.push({ field: 'desde', message: 'La fecha "desde" debe tener formato YYYY-MM-DD o ISO 8601.' });
        }
    }

    if (Object.prototype.hasOwnProperty.call(query, 'hasta') && query.hasta !== undefined && query.hasta !== '') {
        if (typeof query.hasta !== 'string' || !isValidDate(query.hasta)) {
            errors.push({ field: 'hasta', message: 'La fecha "hasta" debe tener formato YYYY-MM-DD o ISO 8601.' });
        }
    }

    const hasFrom = query.desde && typeof query.desde === 'string' && isValidDate(query.desde);
    const hasTo = query.hasta && typeof query.hasta === 'string' && isValidDate(query.hasta);

    if (hasFrom && hasTo && new Date(query.desde) > new Date(query.hasta)) {
        errors.push({ field: 'dateRange', message: 'La fecha "desde" no puede ser posterior a la fecha "hasta".' });
    }
}

/**
 * Valida un identificador positivo opcional.
 */
function pushIdError(query, field, errors) {
    if (Object.prototype.hasOwnProperty.call(query, field) && query[field] !== undefined && query[field] !== '') {
        if (!isPositiveInteger(query[field]) || Number(query[field]) > MAX_ID) {
            errors.push({ field, message: `El campo ${field} debe ser un entero positivo.` });
        }
    }
}

/**
 * Normaliza las fechas a límites de día UTC 'YYYY-MM-DD HH:mm:ss'.
 */
function normalizeDates(query) {
    const normalized = {};
    if (query.desde) {
        normalized.desde = query.desde.length === 10
            ? `${query.desde} 00:00:00`
            : query.desde.slice(0, 19).replace('T', ' ');
    }
    if (query.hasta) {
        normalized.hasta = query.hasta.length === 10
            ? `${query.hasta} 23:59:59`
            : query.hasta.slice(0, 19).replace('T', ' ');
    }
    return normalized;
}

function buildResponse(res, errors) {
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Parámetros de consulta inválidos.',
            errors,
        });
    }
    return null;
}

function validateSalesReportQuery(req, res, next) {
    try {
        const query = req.query || {};
        const errors = [];

        pushDateErrors(query, errors);
        pushIdError(query, 'usuarioId', errors);

        let estado = 'COMPLETADA';
        if (query.estado !== undefined && query.estado !== '') {
            const value = String(query.estado).toUpperCase();
            if (!ALLOWED_SALES_STATES.has(value)) {
                errors.push({ field: 'estado', message: `El estado debe ser uno de: ${Array.from(ALLOWED_SALES_STATES).join(', ')}.` });
            } else {
                estado = value;
            }
        }

        const response = buildResponse(res, errors);
        if (response) return response;

        req.validatedQuery = {
            ...normalizeDates(query),
            usuarioId: query.usuarioId ? Number(query.usuarioId) : undefined,
            estado,
        };
        return next();
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Error interno del servidor.', errors: [] });
    }
}

function validateTopProductsReportQuery(req, res, next) {
    try {
        const query = req.query || {};
        const errors = [];

        pushDateErrors(query, errors);

        let limit = 10;
        if (query.limit !== undefined && query.limit !== '') {
            if (!Number.isSafeInteger(Number(query.limit)) || !ALLOWED_LIMITS.has(Number(query.limit))) {
                errors.push({ field: 'limit', message: `El límite debe ser uno de: ${Array.from(ALLOWED_LIMITS).join(', ')}.` });
            } else {
                limit = Number(query.limit);
            }
        }

        const response = buildResponse(res, errors);
        if (response) return response;

        req.validatedQuery = { ...normalizeDates(query), limit };
        return next();
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Error interno del servidor.', errors: [] });
    }
}

function validateStockReportQuery(req, res, next) {
    try {
        const query = req.query || {};
        const errors = [];

        pushIdError(query, 'categoriaId', errors);

        let limit = 100;
        if (query.limit !== undefined && query.limit !== '') {
            if (!Number.isSafeInteger(Number(query.limit)) || !ALLOWED_LIMITS.has(Number(query.limit))) {
                errors.push({ field: 'limit', message: `El límite debe ser uno de: ${Array.from(ALLOWED_LIMITS).join(', ')}.` });
            } else {
                limit = Number(query.limit);
            }
        }

        const response = buildResponse(res, errors);
        if (response) return response;

        req.validatedQuery = {
            categoriaId: query.categoriaId ? Number(query.categoriaId) : undefined,
            limit,
        };
        return next();
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Error interno del servidor.', errors: [] });
    }
}

function validatePurchasesReportQuery(req, res, next) {
    try {
        const query = req.query || {};
        const errors = [];

        pushDateErrors(query, errors);
        pushIdError(query, 'proveedorId', errors);

        const response = buildResponse(res, errors);
        if (response) return response;

        req.validatedQuery = {
            ...normalizeDates(query),
            proveedorId: query.proveedorId ? Number(query.proveedorId) : undefined,
        };
        return next();
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Error interno del servidor.', errors: [] });
    }
}

function validateCashReportQuery(req, res, next) {
    try {
        const query = req.query || {};
        const errors = [];

        pushDateErrors(query, errors);

        let tipo = 'TODOS';
        if (query.tipo !== undefined && query.tipo !== '') {
            const value = String(query.tipo).toUpperCase();
            if (!ALLOWED_MOVEMENT_TYPES.has(value)) {
                errors.push({ field: 'tipo', message: `El tipo debe ser uno de: ${Array.from(ALLOWED_MOVEMENT_TYPES).join(', ')}.` });
            } else {
                tipo = value;
            }
        }

        const response = buildResponse(res, errors);
        if (response) return response;

        req.validatedQuery = { ...normalizeDates(query), tipo };
        return next();
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Error interno del servidor.', errors: [] });
    }
}

module.exports = {
    validateSalesReportQuery,
    validateTopProductsReportQuery,
    validateStockReportQuery,
    validatePurchasesReportQuery,
    validateCashReportQuery,
};
