const {
    isPositiveInteger,
    isValidSearchTerm,
    parsePagination,
} = require('../common/rules');

const PRODUCT_FIELDS = new Set([
    'codigo_sku',
    'codigo_barras',
    'nombre',
    'descripcion',
    'categoria_id',
    'stock_minimo',
    'precio_unitario',
]);

function sendValidationError(res, message, errors) {
    return res.status(400).json({
        success: false,
        message,
        errors,
    });
}

function validateProductQuery(req, res, next) {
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
    if (search !== undefined) {
        if (typeof search !== 'string' || !isValidSearchTerm(search)) {
            errors.push({
                field: 'search',
                message: 'Debe ser texto de hasta 100 caracteres sin caracteres de control.',
            });
        }
    }

    const categoriaId = query.categoriaId;
    if (categoriaId !== undefined && !isPositiveInteger(categoriaId)) {
        errors.push({
            field: 'categoriaId',
            message: 'Debe ser un entero positivo.',
        });
    }

    const activo = query.activo;
    if (activo !== undefined && activo !== '1' && activo !== '0') {
        errors.push({
            field: 'activo',
            message: 'Debe ser 1 para activos o 0 para inactivos.',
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
        return res.status(400).json({
            success: false,
            message: 'Los parámetros de consulta no son válidos.',
            errors,
        });
    }

    req.productQuery = {
        page: pagination.page,
        limit: pagination.limit,
        ...(search !== undefined && search.trim() !== ''
            ? { search: search.trim() }
            : {}),
        ...(categoriaId !== undefined
            ? { categoriaId: Number(categoriaId) }
            : {}),
        ...(activo !== undefined ? { activo: Number(activo) } : {}),
    };

    return next();
}

function validateProductId(req, res, next) {
    const rawId = req.params.id;
    if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)
        || !isPositiveInteger(rawId)) {
        return sendValidationError(res, 'El ID del producto no es válido.', [{
            field: 'id',
            message: 'Debe ser un entero positivo.',
        }]);
    }

    req.productId = Number(rawId);
    return next();
}

function validateProductBody(body, { requireIdentity = false } = {}) {
    const errors = [];
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { errors: [{ field: 'body', message: 'Debe ser un objeto JSON.' }] };
    }

    for (const key of Object.keys(body)) {
        if (!PRODUCT_FIELDS.has(key)) {
            errors.push({ field: key, message: 'El campo no está permitido.' });
        }
    }
    if (!requireIdentity && Object.keys(body).length === 0) {
        errors.push({
            field: 'body',
            message: 'Debe proporcionar al menos un campo para actualizar.',
        });
    }

    const normalized = {};
    const hasSku = Object.prototype.hasOwnProperty.call(body, 'codigo_sku');
    const hasName = Object.prototype.hasOwnProperty.call(body, 'nombre');
    const hasPrice = Object.prototype.hasOwnProperty.call(body, 'precio_unitario');
    if (requireIdentity) {
        for (const [field, present, label] of [
            ['codigo_sku', hasSku, 'El SKU es obligatorio.'],
            ['nombre', hasName, 'El nombre es obligatorio.'],
            ['precio_unitario', hasPrice, 'El precio unitario es obligatorio.'],
        ]) {
            if (!present) errors.push({ field, message: label });
        }
    }

    if (hasSku) {
        if (typeof body.codigo_sku !== 'string') {
            errors.push({ field: 'codigo_sku', message: 'Debe ser texto.' });
        } else {
            const value = body.codigo_sku.trim();
            if (!value || value.length > 50 || /[\u0000-\u001f\u007f]/.test(value)) {
                errors.push({ field: 'codigo_sku', message: 'Es obligatorio y admite hasta 50 caracteres.' });
            } else normalized.codigo_sku = value;
        }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'codigo_barras')) {
        const value = body.codigo_barras;
        if (value !== null && typeof value !== 'string') {
            errors.push({ field: 'codigo_barras', message: 'Debe ser texto o null.' });
        } else {
            const normalizedValue = typeof value === 'string' ? value.trim() : null;
            if (normalizedValue !== null
                && (normalizedValue.length > 50 || /[\u0000-\u001f\u007f]/.test(normalizedValue))) {
                errors.push({ field: 'codigo_barras', message: 'No puede superar 50 caracteres ni contener controles.' });
            } else normalized.codigo_barras = normalizedValue || null;
        }
    } else if (requireIdentity) normalized.codigo_barras = null;

    if (hasName) {
        if (typeof body.nombre !== 'string') {
            errors.push({ field: 'nombre', message: 'Debe ser texto.' });
        } else {
            const value = body.nombre.normalize('NFC').trim().replace(/\s+/g, ' ');
            if (!value || value.length > 150 || /[\u0000-\u001f\u007f]/.test(value)) {
                errors.push({ field: 'nombre', message: 'Es obligatorio y admite hasta 150 caracteres.' });
            } else normalized.nombre = value;
        }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'descripcion')) {
        const value = body.descripcion;
        if (value !== null && typeof value !== 'string') {
            errors.push({ field: 'descripcion', message: 'Debe ser texto o null.' });
        } else {
            const normalizedValue = typeof value === 'string' ? value.trim() : null;
            if (normalizedValue !== null
                && (normalizedValue.length > 5000
                    || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(normalizedValue))) {
                errors.push({ field: 'descripcion', message: 'No puede superar 5000 caracteres ni contener controles.' });
            } else normalized.descripcion = normalizedValue || null;
        }
    } else if (requireIdentity) normalized.descripcion = null;

    if (Object.prototype.hasOwnProperty.call(body, 'categoria_id')) {
        const value = body.categoria_id;
        if (value !== null && (!Number.isSafeInteger(value) || value < 1)) {
            errors.push({ field: 'categoria_id', message: 'Debe ser un ID entero positivo o null.' });
        } else normalized.categoria_id = value;
    } else if (requireIdentity) normalized.categoria_id = null;

    if (Object.prototype.hasOwnProperty.call(body, 'stock_minimo')) {
        const value = body.stock_minimo;
        if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647) {
            errors.push({ field: 'stock_minimo', message: 'Debe ser un entero no negativo válido.' });
        } else normalized.stock_minimo = value;
    } else if (requireIdentity) normalized.stock_minimo = 5;

    if (hasPrice) {
        const value = typeof body.precio_unitario === 'number'
            ? String(body.precio_unitario)
            : body.precio_unitario;
        if (typeof value !== 'string' || !/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) {
            errors.push({
                field: 'precio_unitario',
                message: 'Debe ser no negativo, con hasta 8 enteros y 2 decimales.',
            });
        } else normalized.precio_unitario = value;
    }

    return { errors, normalized };
}

function validateCreateProduct(req, res, next) {
    const { errors, normalized } = validateProductBody(req.body, {
        requireIdentity: true,
    });
    if (errors.length > 0) {
        return sendValidationError(res, 'Los datos enviados no son válidos.', errors);
    }
    req.productData = normalized;
    return next();
}

function validateUpdateProduct(req, res, next) {
    const { errors, normalized } = validateProductBody(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, 'Los datos enviados no son válidos.', errors);
    }
    req.productData = normalized;
    return next();
}

module.exports = {
    validateProductQuery,
    validateProductId,
    validateCreateProduct,
    validateUpdateProduct,
};
