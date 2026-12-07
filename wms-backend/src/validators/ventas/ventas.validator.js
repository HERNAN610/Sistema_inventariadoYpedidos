const {
    isValidDate,
    isValidSearchTerm,
    parsePagination,
} = require('../../validators/common/rules');
const { validateIdParam } = require('../../validators/common/validateId');

const ALLOWED_STATES = new Set(['COMPLETADA', 'ANULADA']);
const ALLOWED_SORT_FIELDS = new Set(['id', 'fecha_venta', 'total', 'estado']);
const ALLOWED_SORT_ORDERS = new Set(['ASC', 'DESC']);
const MAX_ITEMS = 100;
const MAX_REFERENCE_LENGTH = 100;
const MAX_OBSERVATION_LENGTH = 1000;

function isMoneyAmount(value) {
    const text = typeof value === 'number' ? String(value) : value;
    return typeof text === 'string'
        && /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(text);
}

/**
 * Valida el body para registrar una venta.
 */
function validateCreateSale(req, res, next) {
    try {
        const body = req.body;
        const errors = [];

        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return res.status(400).json({
                success: false,
                message: 'El cuerpo de la solicitud debe ser un objeto JSON.',
                errors: [],
            });
        }

        const items = body.items;
        if (!Array.isArray(items) || items.length === 0 || items.length > MAX_ITEMS) {
            errors.push({
                field: 'items',
                message: `Debe incluir entre 1 y ${MAX_ITEMS} productos.`,
            });
        } else {
            const seenProducts = new Set();
            items.forEach((item, index) => {
                const productoId = item?.productoId;
                const cantidad = item?.cantidad;

                if (!Number.isSafeInteger(Number(productoId)) || Number(productoId) < 1) {
                    errors.push({ field: `items[${index}].productoId`, message: 'El productoId debe ser un entero positivo.' });
                } else if (seenProducts.has(Number(productoId))) {
                    errors.push({ field: `items[${index}].productoId`, message: 'No se puede repetir el mismo producto.' });
                } else {
                    seenProducts.add(Number(productoId));
                }

                if (!Number.isSafeInteger(Number(cantidad)) || Number(cantidad) < 1) {
                    errors.push({ field: `items[${index}].cantidad`, message: 'La cantidad debe ser un entero positivo.' });
                }
            });
        }

        const payments = body.payments;
        if (!Array.isArray(payments) || payments.length === 0) {
            errors.push({ field: 'payments', message: 'Debe incluir al menos un método de pago.' });
        } else {
            payments.forEach((payment, index) => {
                const metodoPagoId = payment?.metodoPagoId;
                const monto = payment?.monto;

                if (!Number.isSafeInteger(Number(metodoPagoId)) || Number(metodoPagoId) < 1) {
                    errors.push({ field: `payments[${index}].metodoPagoId`, message: 'El metodoPagoId debe ser un entero positivo.' });
                }

                if (!isMoneyAmount(monto)) {
                    errors.push({ field: `payments[${index}].monto`, message: 'El monto debe ser un número válido con hasta 2 decimales.' });
                }

                if (payment?.referencia !== undefined && payment?.referencia !== null) {
                    if (typeof payment.referencia !== 'string' || payment.referencia.length > MAX_REFERENCE_LENGTH) {
                        errors.push({ field: `payments[${index}].referencia`, message: `La referencia debe ser una cadena de máx. ${MAX_REFERENCE_LENGTH} caracteres.` });
                    }
                }
            });
        }

        if (body.observacion !== undefined && body.observacion !== null) {
            if (typeof body.observacion !== 'string' || body.observacion.length > MAX_OBSERVATION_LENGTH) {
                errors.push({ field: 'observacion', message: `La observación debe tener máx. ${MAX_OBSERVATION_LENGTH} caracteres.` });
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Los datos enviados no son válidos.',
                errors,
            });
        }

        req.validatedBody = {
            items: items.map((item) => ({
                productoId: Number(item.productoId),
                cantidad: Number(item.cantidad),
            })),
            payments: payments.map((payment) => ({
                metodoPagoId: Number(payment.metodoPagoId),
                monto: String(payment.monto),
                referencia: (payment.referencia === undefined || payment.referencia === null)
                    ? null
                    : payment.referencia.trim(),
            })),
            observacion: (body.observacion === undefined || body.observacion === null)
                ? null
                : body.observacion.trim() || null,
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

/**
 * Valida la query del listado de ventas.
 */
function validateListSalesQuery(req, res, next) {
    try {
        const query = req.query || {};
        const errors = [];

        const pagination = parsePagination(query, 100);
        if (!pagination.valid) {
            errors.push(...pagination.errors);
        }

        if (Object.prototype.hasOwnProperty.call(query, 'search') && query.search !== undefined && query.search !== '') {
            if (typeof query.search !== 'string' || !isValidSearchTerm(query.search, 100)) {
                errors.push({ field: 'search', message: 'El término de búsqueda debe ser una cadena válida (máx. 100 caracteres).' });
            }
        }

        if (Object.prototype.hasOwnProperty.call(query, 'estado') && query.estado !== undefined && query.estado !== '') {
            if (typeof query.estado !== 'string' || !ALLOWED_STATES.has(query.estado.toUpperCase())) {
                errors.push({ field: 'estado', message: `El estado debe ser uno de: ${Array.from(ALLOWED_STATES).join(', ')}.` });
            }
        }

        if (Object.prototype.hasOwnProperty.call(query, 'usuarioId') && query.usuarioId !== undefined && query.usuarioId !== '') {
            if (!Number.isSafeInteger(Number(query.usuarioId)) || Number(query.usuarioId) < 1) {
                errors.push({ field: 'usuarioId', message: 'El usuarioId debe ser un entero positivo.' });
            }
        }

        for (const field of ['dateFrom', 'dateTo']) {
            if (Object.prototype.hasOwnProperty.call(query, field) && query[field] !== undefined && query[field] !== '') {
                if (typeof query[field] !== 'string' || !isValidDate(query[field])) {
                    errors.push({ field, message: `El campo ${field} debe tener formato YYYY-MM-DD o ISO 8601.` });
                }
            }
        }

        if (query.dateFrom && query.dateTo
            && !errors.some(e => e.field === 'dateFrom' || e.field === 'dateTo')
            && new Date(query.dateFrom) > new Date(query.dateTo)) {
            errors.push({ field: 'dateRange', message: 'La fecha "dateFrom" no puede ser posterior a "dateTo".' });
        }

        if (Object.prototype.hasOwnProperty.call(query, 'sortBy') && query.sortBy !== undefined && query.sortBy !== '') {
            if (typeof query.sortBy !== 'string' || !ALLOWED_SORT_FIELDS.has(query.sortBy)) {
                errors.push({ field: 'sortBy', message: `El campo de ordenamiento debe ser uno de: ${Array.from(ALLOWED_SORT_FIELDS).join(', ')}.` });
            }
        }

        if (Object.prototype.hasOwnProperty.call(query, 'sortOrder') && query.sortOrder !== undefined && query.sortOrder !== '') {
            if (typeof query.sortOrder !== 'string' || !ALLOWED_SORT_ORDERS.has(query.sortOrder.toUpperCase())) {
                errors.push({ field: 'sortOrder', message: 'La dirección de ordenamiento debe ser ASC o DESC.' });
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Parámetros de consulta inválidos.',
                errors,
            });
        }

        req.validatedQuery = {
            page: pagination.page,
            limit: pagination.limit,
            search: query.search?.trim() || undefined,
            estado: query.estado ? query.estado.toUpperCase() : undefined,
            usuarioId: query.usuarioId ? Number(query.usuarioId) : undefined,
            dateFrom: query.dateFrom?.trim() || undefined,
            dateTo: query.dateTo?.trim() || undefined,
            sortBy: query.sortBy || 'fecha_venta',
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
    validateCreateSale,
    validateListSalesQuery,
    validateSaleId: validateIdParam('id'),
};

