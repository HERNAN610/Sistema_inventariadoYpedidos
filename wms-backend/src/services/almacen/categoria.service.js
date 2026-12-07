const categoriaModel = require('../../models/almacen/categoria.model');

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function normalizeCategoryFields(input, { forCreate = false } = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw createError('Los datos de la categoría no son válidos.', 400);
    }

    const fields = {};
    if (Object.prototype.hasOwnProperty.call(input, 'nombre')) {
        if (typeof input.nombre !== 'string'
            || /[\u0000-\u001f\u007f]/.test(input.nombre)) {
            throw createError('El nombre de la categoría no es válido.', 400);
        }
        const nombre = input.nombre.normalize('NFC').trim().replace(/\s+/g, ' ');
        if (nombre.length < 2 || nombre.length > 100) {
            throw createError('El nombre debe tener entre 2 y 100 caracteres.', 400);
        }
        fields.nombre = nombre;
    } else if (forCreate) {
        throw createError('El nombre de la categoría es obligatorio.', 400);
    }

    if (Object.prototype.hasOwnProperty.call(input, 'descripcion')) {
        const descripcion = input.descripcion;
        if (descripcion !== null && typeof descripcion !== 'string') {
            throw createError('La descripción debe ser texto o null.', 400);
        }
        if (typeof descripcion === 'string'
            && /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(descripcion)) {
            throw createError('La descripción contiene caracteres no permitidos.', 400);
        }
        const normalizedDescription = typeof descripcion === 'string'
            ? descripcion.trim()
            : '';
        if (normalizedDescription.length > 5000) {
            throw createError('La descripción no puede superar 5000 caracteres.', 400);
        }
        fields.descripcion = normalizedDescription || null;
    } else if (forCreate) {
        fields.descripcion = null;
    }

    if (!forCreate && Object.keys(fields).length === 0) {
        throw createError('Debe proporcionar al menos un campo para actualizar.', 400);
    }

    return fields;
}

function validateId(id) {
    if (!Number.isSafeInteger(id) || id < 1) {
        throw createError('El ID de categoría debe ser un entero positivo.', 400);
    }
}

function handleDuplicateName(error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
        throw createError('Ya existe una categoría con ese nombre.', 409);
    }
    throw error;
}

async function listCategories(filters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const modelFilters = {
        ...(filters.search !== undefined ? { search: filters.search } : {}),
        ...(filters.activo !== undefined ? { activo: filters.activo } : {}),
    };

    const [items, total] = await Promise.all([
        categoriaModel.listCategories({ ...modelFilters, page, limit }),
        categoriaModel.countCategories(modelFilters),
    ]);

    return {
        items,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

async function getCategoryById(id) {
    validateId(id);
    const category = await categoriaModel.getCategoryById(id);
    if (!category) throw createError('Categoría no encontrada.', 404);
    return category;
}

async function createCategory(input) {
    const fields = normalizeCategoryFields(input, { forCreate: true });
    const duplicate = await categoriaModel.findCategoryByName(fields.nombre);
    if (duplicate) {
        throw createError('Ya existe una categoría con ese nombre.', 409);
    }

    let id;
    try {
        id = await categoriaModel.createCategory(fields);
    } catch (error) {
        handleDuplicateName(error);
    }

    const category = await categoriaModel.getCategoryById(id);
    if (!category) {
        throw createError('No se pudo recuperar la categoría creada.', 500);
    }
    return category;
}

async function updateCategory(id, input) {
    validateId(id);
    const existing = await categoriaModel.getCategoryById(id);
    if (!existing) throw createError('Categoría no encontrada.', 404);

    const fields = normalizeCategoryFields(input);
    if (fields.nombre !== undefined) {
        const duplicate = await categoriaModel.findCategoryByName(fields.nombre, id);
        if (duplicate) {
            throw createError('Ya existe una categoría con ese nombre.', 409);
        }
    }

    try {
        await categoriaModel.updateCategory(id, fields);
    } catch (error) {
        handleDuplicateName(error);
    }

    return getCategoryById(id);
}

async function deactivateCategory(id) {
    validateId(id);
    const existing = await categoriaModel.getCategoryById(id);
    if (!existing) throw createError('Categoría no encontrada.', 404);

    if (Number(existing.activo) === 1) {
        await categoriaModel.deactivateCategory(id);
    }
    return getCategoryById(id);
}

async function reactivateCategory(id) {
    validateId(id);
    const existing = await categoriaModel.getCategoryById(id);
    if (!existing) throw createError('Categoría no encontrada.', 404);

    if (Number(existing.activo) !== 1) {
        await categoriaModel.reactivateCategory(id);
    }
    return getCategoryById(id);
}

module.exports = {
    listCategories,
    getCategoryById,
    createCategory,
    updateCategory,
    deactivateCategory,
    reactivateCategory,
};
