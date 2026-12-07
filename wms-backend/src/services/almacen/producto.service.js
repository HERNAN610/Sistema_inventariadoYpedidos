const productoModel = require('../../models/almacen/producto.model');

const PRODUCT_FIELDS = new Set([
    'codigo_sku',
    'codigo_barras',
    'nombre',
    'descripcion',
    'categoria_id',
    'stock_minimo',
    'precio_unitario',
]);

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function normalizeOptionalText(value, field, maxLength, allowLineBreaks = false) {
    if (value === null) return null;
    if (typeof value !== 'string') {
        throw createError(`El campo ${field} debe ser texto o null.`, 400);
    }
    const normalized = value.trim();
    const invalidControlCharacters = allowLineBreaks
        ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/
        : /[\u0000-\u001f\u007f]/;
    if (normalized.length > maxLength || invalidControlCharacters.test(normalized)) {
        throw createError(`El campo ${field} no es válido.`, 400);
    }
    return normalized || null;
}

function normalizeProductFields(input, { forCreate = false } = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw createError('Los datos del producto no son válidos.', 400);
    }
    for (const field of Object.keys(input)) {
        if (!PRODUCT_FIELDS.has(field)) {
            throw createError(`El campo ${field} no está permitido.`, 400);
        }
    }

    const fields = {};
    if (Object.prototype.hasOwnProperty.call(input, 'codigo_sku')) {
        if (typeof input.codigo_sku !== 'string') {
            throw createError('El SKU debe ser texto.', 400);
        }
        const sku = input.codigo_sku.trim();
        if (sku.length === 0 || sku.length > 50 || /[\u0000-\u001f\u007f]/.test(sku)) {
            throw createError('El SKU es obligatorio y no puede superar 50 caracteres.', 400);
        }
        fields.codigo_sku = sku;
    } else if (forCreate) {
        throw createError('El SKU es obligatorio.', 400);
    }

    if (Object.prototype.hasOwnProperty.call(input, 'codigo_barras')) {
        fields.codigo_barras = normalizeOptionalText(input.codigo_barras, 'código de barras', 50);
    } else if (forCreate) {
        fields.codigo_barras = null;
    }

    if (Object.prototype.hasOwnProperty.call(input, 'nombre')) {
        if (typeof input.nombre !== 'string') {
            throw createError('El nombre del producto debe ser texto.', 400);
        }
        const nombre = input.nombre.normalize('NFC').trim().replace(/\s+/g, ' ');
        if (nombre.length === 0 || nombre.length > 150
            || /[\u0000-\u001f\u007f]/.test(nombre)) {
            throw createError('El nombre es obligatorio y no puede superar 150 caracteres.', 400);
        }
        fields.nombre = nombre;
    } else if (forCreate) {
        throw createError('El nombre del producto es obligatorio.', 400);
    }

    if (Object.prototype.hasOwnProperty.call(input, 'descripcion')) {
        fields.descripcion = normalizeOptionalText(
            input.descripcion,
            'descripción',
            5000,
            true,
        );
    } else if (forCreate) {
        fields.descripcion = null;
    }

    if (Object.prototype.hasOwnProperty.call(input, 'categoria_id')) {
        const categoryId = input.categoria_id;
        if (categoryId !== null
            && (!Number.isSafeInteger(categoryId) || categoryId < 1)) {
            throw createError('La categoría debe ser un ID entero positivo o null.', 400);
        }
        fields.categoria_id = categoryId;
    } else if (forCreate) {
        fields.categoria_id = null;
    }

    if (Object.prototype.hasOwnProperty.call(input, 'stock_minimo')) {
        if (!Number.isSafeInteger(input.stock_minimo)
            || input.stock_minimo < 0
            || input.stock_minimo > 2147483647) {
            throw createError('El stock mínimo debe ser un entero no negativo válido.', 400);
        }
        fields.stock_minimo = input.stock_minimo;
    } else if (forCreate) {
        fields.stock_minimo = 5;
    }

    if (Object.prototype.hasOwnProperty.call(input, 'precio_unitario')) {
        const price = typeof input.precio_unitario === 'number'
            ? String(input.precio_unitario)
            : input.precio_unitario;
        if (typeof price !== 'string' || !/^\d{1,8}(?:\.\d{1,2})?$/.test(price)) {
            throw createError('El precio debe ser un número no negativo con hasta 8 enteros y 2 decimales.', 400);
        }
        fields.precio_unitario = price;
    } else if (forCreate) {
        throw createError('El precio unitario es obligatorio.', 400);
    }

    if (!forCreate && Object.keys(fields).length === 0) {
        throw createError('Debe proporcionar al menos un campo para actualizar.', 400);
    }
    return fields;
}

function validateId(id) {
    if (!Number.isSafeInteger(id) || id < 1) {
        throw createError('El ID del producto debe ser un entero positivo.', 400);
    }
}

function handleDuplicateProduct(error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
        const detail = `${error.message || ''} ${error.sqlMessage || ''}`;
        if (detail.includes('codigo_sku')) {
            throw createError('Ya existe un producto con ese SKU.', 409);
        }
        if (detail.includes('codigo_barras')) {
            throw createError('Ya existe un producto con ese código de barras.', 409);
        }
        throw createError('El SKU o el código de barras ya pertenece a otro producto.', 409);
    }
    throw error;
}

async function validateCategory(fields, existing = null) {
    if (fields.categoria_id === undefined || fields.categoria_id === null) return;
    const category = await productoModel.getCategoryById(fields.categoria_id);
    const unchangedInactiveCategory = existing
        && Number(existing.categoria_id) === fields.categoria_id;
    if (!category || (Number(category.activo) !== 1 && !unchangedInactiveCategory)) {
        throw createError('La categoría seleccionada no existe o está inactiva.', 400);
    }
}

async function listProducts(filters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const modelFilters = {
        ...(filters.search !== undefined ? { search: filters.search } : {}),
        ...(filters.categoriaId !== undefined
            ? { categoriaId: filters.categoriaId }
            : {}),
        ...(filters.activo !== undefined ? { activo: filters.activo } : {}),
    };

    const [items, total] = await Promise.all([
        productoModel.listProducts({
            ...modelFilters,
            page,
            limit,
        }),
        productoModel.countProducts(modelFilters),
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

async function getProductById(id) {
    validateId(id);
    const product = await productoModel.getProductById(id);
    if (!product) throw createError('Producto no encontrado.', 404);
    return product;
}

async function createProduct(input) {
    const fields = normalizeProductFields(input, { forCreate: true });
    await validateCategory(fields);

    const duplicateSku = await productoModel.findProductBySku(fields.codigo_sku);
    if (duplicateSku) throw createError('Ya existe un producto con ese SKU.', 409);
    const duplicateBarcode = await productoModel.findProductByBarcode(fields.codigo_barras);
    if (duplicateBarcode) {
        throw createError('Ya existe un producto con ese código de barras.', 409);
    }

    let id;
    try {
        id = await productoModel.createProduct(fields);
    } catch (error) {
        handleDuplicateProduct(error);
    }
    const product = await productoModel.getProductById(id);
    if (!product) throw createError('No se pudo recuperar el producto creado.', 500);
    return product;
}

async function updateProduct(id, input) {
    validateId(id);
    const existing = await productoModel.getProductById(id);
    if (!existing) throw createError('Producto no encontrado.', 404);
    const fields = normalizeProductFields(input);
    await validateCategory(fields, existing);

    if (fields.codigo_sku !== undefined) {
        const duplicateSku = await productoModel.findProductBySku(fields.codigo_sku, id);
        if (duplicateSku) throw createError('Ya existe un producto con ese SKU.', 409);
    }
    if (fields.codigo_barras !== undefined && fields.codigo_barras !== null) {
        const duplicateBarcode = await productoModel.findProductByBarcode(
            fields.codigo_barras,
            id,
        );
        if (duplicateBarcode) {
            throw createError('Ya existe un producto con ese código de barras.', 409);
        }
    }

    try {
        await productoModel.updateProduct(id, fields);
    } catch (error) {
        handleDuplicateProduct(error);
    }
    return getProductById(id);
}

async function setProductActive(id, active) {
    validateId(id);
    const existing = await productoModel.getProductById(id);
    if (!existing) throw createError('Producto no encontrado.', 404);
    if (Number(existing.activo) !== active) {
        await productoModel.setProductActive(id, active);
    }
    return getProductById(id);
}

async function deactivateProduct(id) {
    return setProductActive(id, 0);
}

module.exports = {
    listProducts,
    getProductById,
    createProduct,
    updateProduct,
    deactivateProduct,
};
