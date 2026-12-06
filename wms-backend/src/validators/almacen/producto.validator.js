const {
    isOptionalString,
    isPositiveInteger,
    isRequiredString,
    isValidSearchTerm,
    parsePagination,
} = require('../common/rules');

function validateProductBody(req, res, next) {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({
            success: false,
            message: 'El cuerpo de la solicitud debe ser un objeto JSON.',
            errors: [],
        });
    }

    const body = req.body;
    const errors = [];

    if (!isRequiredString(body.codigo_sku, 50)) {
        errors.push({
            field: 'codigo_sku',
            message: 'Es obligatorio y debe tener como máximo 50 caracteres.',
        });
    }
    if (body.codigo_barras !== undefined
        && body.codigo_barras !== null
        && (!isOptionalString(body.codigo_barras, 50)
            || (typeof body.codigo_barras === 'string'
                && body.codigo_barras.trim().length === 0))) {
        errors.push({
            field: 'codigo_barras',
            message: 'Debe tener como máximo 50 caracteres o ser null.',
        });
    }
    if (!isRequiredString(body.nombre, 150)) {
        errors.push({
            field: 'nombre',
            message: 'Es obligatorio y debe tener como máximo 150 caracteres.',
        });
    }
    if (!isOptionalString(body.descripcion, 10000)) {
        errors.push({
            field: 'descripcion',
            message: 'Debe tener como máximo 10000 caracteres o ser null.',
        });
    }
    if (body.categoria_id !== undefined
        && body.categoria_id !== null
        && !isPositiveInteger(body.categoria_id)) {
        errors.push({
            field: 'categoria_id',
            message: 'Debe ser un identificador positivo o null.',
        });
    }
    if (body.stock_minimo !== undefined
        && (!Number.isSafeInteger(Number(body.stock_minimo))
            || Number(body.stock_minimo) < 0)) {
        errors.push({
            field: 'stock_minimo',
            message: 'Debe ser un entero mayor o igual a cero.',
        });
    }
    if (typeof body.precio_unitario !== 'string'
        && typeof body.precio_unitario !== 'number') {
        errors.push({
            field: 'precio_unitario',
            message: 'Debe ser un importe válido con máximo dos decimales.',
        });
    } else {
        const text = String(body.precio_unitario);
        if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(text)
            || Number(text) <= 0
            || !Number.isFinite(Number(text))) {
            errors.push({
                field: 'precio_unitario',
                message: 'Debe ser mayor que cero y tener máximo dos decimales.',
            });
        }
    }
    if (Object.prototype.hasOwnProperty.call(body, 'stock_actual')) {
        errors.push({
            field: 'stock_actual',
            message: 'No puede modificarse desde el CRUD de productos.',
        });
    }
    if (Object.prototype.hasOwnProperty.call(body, 'activo')) {
        errors.push({
            field: 'activo',
            message: 'Debe cambiarse mediante las operaciones de anulación o reactivación.',
        });
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Los datos enviados no son válidos.',
            errors,
        });
    }

    return next();
}

function validateProductList(req, res, next) {
    const pagination = parsePagination(req.query);
    const errors = pagination.valid ? [] : [...(pagination.errors || [])];

    if (req.query.search !== undefined
        && !isValidSearchTerm(req.query.search, 100)) {
        errors.push({
            field: 'search',
            message: 'Debe tener como máximo 100 caracteres y no contener controles.',
        });
    }
    if (req.query.categoria_id !== undefined
        && !isPositiveInteger(req.query.categoria_id)) {
        errors.push({
            field: 'categoria_id',
            message: 'Debe ser un identificador positivo.',
        });
    }
    if (req.query.activo !== undefined
        && !['1', '0', 'true', 'false', 'activo', 'inactivo'].includes(
            String(req.query.activo).toLowerCase(),
        )) {
        errors.push({
            field: 'activo',
            message: 'Debe ser 1/0, true/false o activo/inactivo.',
        });
    }

    if (!pagination.valid) {
        pagination.valid = false;
    }
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Los filtros enviados no son válidos.',
            errors,
        });
    }

    req.productQuery = {
        page: pagination.page,
        limit: pagination.limit,
        search: req.query.search,
        categoriaId: req.query.categoria_id,
        activo: req.query.activo,
    };
    return next();
}

module.exports = {
    validateProductBody,
    validateProductList,
};
