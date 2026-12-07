const {
    isPositiveInteger,
    isValidSearchTerm,
    parsePagination,
} = require('../common/rules');

const MAX_INT = 2147483647;
const MAX_DECIMAL_CENTS = 9999999999n;
const MAX_TEXT_BYTES = 65535;
const ALLOWED_STATUSES = new Set(['REGISTRADO', 'ANULADO']);

function sendValidationError(res, message, errors) {
    return res.status(400).json({
        success: false,
        message,
        errors,
    });
}

function validateIngresoQuery(req, res, next) {
    const query = req.query || {};
    const errors = [];
    const paginationInput = {};

    for (const key of ['page', 'limit']) {
        if (query[key] === undefined) continue;
        if (typeof query[key] !== 'string' || !/^\d+$/.test(query[key])) {
            errors.push({
                field: key,
                message: 'Debe ser un entero positivo en un único valor.',
            });
        } else {
            paginationInput[key] = query[key];
        }
    }

    const pagination = parsePagination(paginationInput);
    if (!pagination.valid) errors.push(...pagination.errors);

    const search = query.search;
    if (search !== undefined
        && (typeof search !== 'string' || !isValidSearchTerm(search, 100))) {
        errors.push({
            field: 'search',
            message: 'Debe ser texto de hasta 100 caracteres sin caracteres de control.',
        });
    }

    const proveedorId = query.proveedorId;
    if (proveedorId !== undefined
        && (!isPositiveInteger(proveedorId) || Number(proveedorId) > MAX_INT)) {
        errors.push({
            field: 'proveedorId',
            message: 'Debe ser un ID entero positivo válido.',
        });
    }

    const estado = query.estado;
    if (estado !== undefined
        && (typeof estado !== 'string' || !ALLOWED_STATUSES.has(estado))) {
        errors.push({
            field: 'estado',
            message: 'Debe ser REGISTRADO o ANULADO.',
        });
    }

    if (pagination.valid
        && !Number.isSafeInteger((pagination.page - 1) * pagination.limit)) {
        errors.push({
            field: 'page',
            message: 'El desplazamiento solicitado está fuera de rango.',
        });
    }

    if (errors.length > 0) {
        return sendValidationError(
            res,
            'Los parámetros de consulta no son válidos.',
            errors,
        );
    }

    req.ingresoQuery = {
        page: pagination.page,
        limit: pagination.limit,
        ...(search !== undefined && search.trim() !== ''
            ? { search: search.trim() }
            : {}),
        ...(proveedorId !== undefined
            ? { proveedorId: Number(proveedorId) }
            : {}),
        ...(estado !== undefined ? { estado } : {}),
    };

    return next();
}

function validateIngresoId(req, res, next) {
    const rawId = req.params.id;
    if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)
        || !isPositiveInteger(rawId) || Number(rawId) > MAX_INT) {
        return sendValidationError(res, 'El ID del ingreso no es válido.', [{
            field: 'id',
            message: 'Debe ser un entero positivo válido.',
        }]);
    }

    req.ingresoId = Number(rawId);
    return next();
}

function normalizeOptionalText(
    value,
    field,
    maxLength,
    allowLineBreaks = false,
    measureBytes = false,
) {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') {
        return { error: `${field} debe ser texto o null.` };
    }

    const normalized = value.trim();
    const invalidControlCharacters = allowLineBreaks
        ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/
        : /[\u0000-\u001f\u007f]/;
    if (invalidControlCharacters.test(normalized)) {
        return { error: `${field} contiene caracteres no permitidos.` };
    }
    const length = measureBytes
        ? Buffer.byteLength(normalized, 'utf8')
        : Array.from(normalized).length;
    if (length > maxLength) {
        return { error: `${field} excede el límite permitido.` };
    }

    return normalized || null;
}

function normalizeCost(value, index, errors) {
    const text = typeof value === 'number' && Number.isFinite(value)
        ? String(value)
        : value;
    if (typeof text !== 'string' || !/^\d{1,8}(?:\.\d{1,2})?$/.test(text)) {
        errors.push({
            field: `detalles.${index}.costo_unitario`,
            message: 'Debe ser no negativo y admitir hasta 8 enteros y 2 decimales.',
        });
        return null;
    }

    const [whole, fraction = ''] = text.split('.');
    const cents = (BigInt(whole) * 100n) + BigInt(fraction.padEnd(2, '0'));
    if (cents > MAX_DECIMAL_CENTS) {
        errors.push({
            field: `detalles.${index}.costo_unitario`,
            message: 'Excede el máximo permitido por la base de datos.',
        });
        return null;
    }

    return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

function validateCreateIngreso(req, res, next) {
    const body = req.body;
    const errors = [];
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return sendValidationError(
            res,
            'Los datos enviados no son válidos.',
            [{ field: 'body', message: 'Debe ser un objeto JSON.' }],
        );
    }

    const allowedFields = new Set([
        'proveedor_id',
        'numero_documento',
        'observacion',
        'detalles',
    ]);
    for (const field of Object.keys(body)) {
        if (!allowedFields.has(field)) {
            errors.push({ field, message: 'El campo no está permitido.' });
        }
    }

    const providerId = body.proveedor_id;
    if (!Number.isSafeInteger(providerId) || providerId < 1 || providerId > MAX_INT) {
        errors.push({
            field: 'proveedor_id',
            message: 'Debe ser un ID entero positivo válido.',
        });
    }

    const document = normalizeOptionalText(
        body.numero_documento,
        'El número de documento',
        50,
    );
    if (document && typeof document === 'object' && document.error) {
        errors.push({
            field: 'numero_documento',
            message: document.error,
        });
    }

    const observation = normalizeOptionalText(
        body.observacion,
        'La observación',
        MAX_TEXT_BYTES,
        true,
        true,
    );
    if (observation && typeof observation === 'object' && observation.error) {
        errors.push({
            field: 'observacion',
            message: observation.error,
        });
    }

    const details = body.detalles;
    if (!Array.isArray(details) || details.length === 0) {
        errors.push({
            field: 'detalles',
            message: 'Debe contener al menos un producto.',
        });
    }

    const normalizedDetails = [];
    const seenProductIds = new Set();
    if (Array.isArray(details)) {
        details.forEach((detail, index) => {
            if (!detail || typeof detail !== 'object' || Array.isArray(detail)) {
                errors.push({
                    field: `detalles.${index}`,
                    message: 'Debe ser un objeto.',
                });
                return;
            }

            for (const field of Object.keys(detail)) {
                if (!['producto_id', 'cantidad', 'costo_unitario'].includes(field)) {
                    errors.push({
                        field: `detalles.${index}.${field}`,
                        message: 'El campo no está permitido.',
                    });
                }
            }

            const productId = detail.producto_id;
            if (!Number.isSafeInteger(productId)
                || productId < 1 || productId > MAX_INT) {
                errors.push({
                    field: `detalles.${index}.producto_id`,
                    message: 'Debe ser un ID entero positivo válido.',
                });
            } else if (seenProductIds.has(productId)) {
                errors.push({
                    field: `detalles.${index}.producto_id`,
                    message: 'No se puede repetir un producto en el mismo ingreso.',
                });
            } else {
                seenProductIds.add(productId);
            }

            const quantity = detail.cantidad;
            if (!Number.isSafeInteger(quantity)
                || quantity < 1 || quantity > MAX_INT) {
                errors.push({
                    field: `detalles.${index}.cantidad`,
                    message: 'Debe ser un entero positivo válido.',
                });
            }

            const cost = normalizeCost(detail.costo_unitario, index, errors);
            if (cost !== null
                && Number.isSafeInteger(quantity)
                && quantity > 0
                && BigInt(quantity) * BigInt(cost.replace('.', '')) > MAX_DECIMAL_CENTS) {
                errors.push({
                    field: `detalles.${index}.costo_unitario`,
                    message: 'El subtotal excede el máximo permitido por la base de datos.',
                });
            }

            if (Number.isSafeInteger(productId) && productId > 0
                && productId <= MAX_INT
                && Number.isSafeInteger(quantity) && quantity > 0
                && quantity <= MAX_INT && cost !== null) {
                normalizedDetails.push({
                    producto_id: productId,
                    cantidad: quantity,
                    costo_unitario: cost,
                });
            }
        });
    }

    if (errors.length > 0) {
        return sendValidationError(res, 'Los datos enviados no son válidos.', errors);
    }

    req.ingresoData = {
        proveedor_id: providerId,
        numero_documento: document,
        observacion: observation,
        detalles: normalizedDetails,
    };
    return next();
}

module.exports = {
    validateIngresoQuery,
    validateIngresoId,
    validateCreateIngreso,
};
