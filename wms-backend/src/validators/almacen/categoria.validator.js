const {
    isPositiveInteger,
    isValidSearchTerm,
    parsePagination,
} = require('../common/rules');

const INVALID_NAME_CHARACTERS = /[\u0000-\u001f\u007f]/;
const INVALID_DESCRIPTION_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const CATEGORY_FIELDS = new Set(['nombre', 'descripcion']);

function sendValidationError(res, message, errors) {
    return res.status(400).json({
        success: false,
        message,
        errors,
    });
}

function validateCategoryQuery(req, res, next) {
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

    const activo = query.activo;
    if (activo !== undefined && activo !== '1' && activo !== '0') {
        errors.push({
            field: 'activo',
            message: 'Debe ser 1 para categorías activas o 0 para inactivas.',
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

    req.categoryQuery = {
        page: pagination.page,
        limit: pagination.limit,
        ...(search !== undefined && search.trim() !== ''
            ? { search: search.trim() }
            : {}),
        ...(activo !== undefined ? { activo: Number(activo) } : {}),
    };
    return next();
}

function validateCategoryId(req, res, next) {
    const rawId = req.params.id;
    if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)
        || !isPositiveInteger(rawId)) {
        return sendValidationError(res, 'El ID de categoría no es válido.', [{
            field: 'id',
            message: 'Debe ser un entero positivo.',
        }]);
    }

    req.categoryId = Number(rawId);
    return next();
}

function validateCategoryBody(body, { requireName = false } = {}) {
    const errors = [];
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return {
            errors: [{
                field: 'body',
                message: 'El cuerpo de la solicitud debe ser un objeto JSON.',
            }],
        };
    }

    for (const key of Object.keys(body)) {
        if (!CATEGORY_FIELDS.has(key)) {
            errors.push({
                field: key,
                message: 'El campo no está permitido.',
            });
        }
    }

    const hasName = Object.prototype.hasOwnProperty.call(body, 'nombre');
    const hasDescription = Object.prototype.hasOwnProperty.call(body, 'descripcion');
    if (requireName && !hasName) {
        errors.push({
            field: 'nombre',
            message: 'El nombre de la categoría es obligatorio.',
        });
    }
    if (!requireName && !hasName && !hasDescription) {
        errors.push({
            field: 'body',
            message: 'Debe proporcionar nombre o descripción para actualizar.',
        });
    }

    const normalized = {};
    if (hasName) {
        const nombre = body.nombre;
        if (typeof nombre !== 'string' || INVALID_NAME_CHARACTERS.test(nombre)) {
            errors.push({
                field: 'nombre',
                message: 'El nombre debe ser texto sin caracteres de control.',
            });
        } else {
            const trimmedName = nombre.normalize('NFC').trim().replace(/\s+/g, ' ');
            if (trimmedName.length < 2 || trimmedName.length > 100) {
                errors.push({
                    field: 'nombre',
                    message: 'Debe tener entre 2 y 100 caracteres.',
                });
            } else {
                normalized.nombre = trimmedName;
            }
        }
    }

    if (hasDescription) {
        const descripcion = body.descripcion;
        if (descripcion !== null
            && (typeof descripcion !== 'string'
                || INVALID_DESCRIPTION_CHARACTERS.test(descripcion))) {
            errors.push({
                field: 'descripcion',
                message: 'Debe ser texto válido o null.',
            });
        } else if (typeof descripcion === 'string') {
            const trimmedDescription = descripcion.trim();
            if (trimmedDescription.length > 5000) {
                errors.push({
                    field: 'descripcion',
                    message: 'No puede superar 5000 caracteres.',
                });
            } else {
                normalized.descripcion = trimmedDescription || null;
            }
        } else {
            normalized.descripcion = null;
        }
    }

    return { errors, normalized };
}

function validateCreateCategory(req, res, next) {
    const { errors, normalized } = validateCategoryBody(req.body, {
        requireName: true,
    });
    if (errors.length > 0) {
        return sendValidationError(res, 'Los datos enviados no son válidos.', errors);
    }

    req.categoryData = normalized;
    return next();
}

function validateUpdateCategory(req, res, next) {
    const { errors, normalized } = validateCategoryBody(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, 'Los datos enviados no son válidos.', errors);
    }

    req.categoryData = normalized;
    return next();
}

module.exports = {
    validateCategoryQuery,
    validateCategoryId,
    validateCreateCategory,
    validateUpdateCategory,
};
