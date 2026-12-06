const {
    isPositiveInteger,
    isValidSearchTerm,
    parsePagination,
} = require('../common/rules');

function validateProductQuery(req, res, next) {
    const query = req.query;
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

module.exports = { validateProductQuery };
