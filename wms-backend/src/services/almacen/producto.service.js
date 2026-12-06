const pool = require('../../config/db');
const productoModel = require('../../models/almacen/producto.model');
const auditService = require('../administracion/audit.service');

function createError(message, statusCode, errors = []) {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.errors = errors;
    return error;
}

function normalizeOptionalText(value) {
    if (value === undefined || value === null) return null;
    return typeof value === 'string' ? value.trim() : value;
}

function normalizeProductInput(body, existing = null) {
    return {
        codigo_sku: body.codigo_sku === undefined
            ? (existing ? existing.codigo_sku : null)
            : normalizeOptionalText(body.codigo_sku),
        codigo_barras: body.codigo_barras === undefined
            ? (existing ? existing.codigo_barras : null)
            : normalizeOptionalText(body.codigo_barras),
        nombre: body.nombre === undefined
            ? (existing ? existing.nombre : null)
            : normalizeOptionalText(body.nombre),
        descripcion: body.descripcion === undefined
            ? (existing ? existing.descripcion : null)
            : normalizeOptionalText(body.descripcion),
        categoria_id: body.categoria_id === undefined
            ? (existing ? existing.categoria_id : null)
            : (body.categoria_id === null ? null : Number(body.categoria_id)),
        stock_minimo: body.stock_minimo === undefined
            ? (existing ? existing.stock_minimo : 5)
            : Number(body.stock_minimo),
        precio_unitario: body.precio_unitario === undefined
            ? (existing ? existing.precio_unitario : null)
            : (typeof body.precio_unitario === 'number'
                ? body.precio_unitario.toFixed(2)
                : String(body.precio_unitario)),
    };
}

async function validateCategory(categoryId, executor) {
    if (categoryId === null) return;
    const category = await productoModel.findCategoryById(categoryId, executor);
    if (!category) {
        throw createError('La categoría indicada no existe.', 422);
    }
    if (Number(category.activo) !== 1) {
        throw createError('La categoría indicada está inactiva.', 422);
    }
}

async function validateUniqueness(input, excludeId, executor) {
    const sku = await productoModel.findProductBySku(input.codigo_sku, excludeId, executor);
    if (sku) {
        throw createError('El código SKU ya está registrado.', 409, [
            { field: 'codigo_sku', message: 'Ya existe otro producto con este código.' },
        ]);
    }
    if (input.codigo_barras) {
        const barcode = await productoModel.findProductByBarcode(
            input.codigo_barras,
            excludeId,
            executor,
        );
        if (barcode) {
            throw createError('El código de barras ya está registrado.', 409, [
                { field: 'codigo_barras', message: 'Ya existe otro producto con este código.' },
            ]);
        }
    }
}

async function listProducts(filters) {
    const result = await productoModel.listProducts(filters);
    const pages = result.total === 0
        ? 0
        : Math.ceil(result.total / filters.limit);
    return {
        items: result.items,
        pagination: {
            page: filters.page,
            limit: filters.limit,
            total: result.total,
            pages,
        },
    };
}

async function getProduct(id) {
    const product = await productoModel.findProductById(Number(id));
    if (!product) throw createError('Producto no encontrado.', 404);
    return product;
}

async function createProduct(body, actor) {
    const input = normalizeProductInput(body);

    return pool.withTransaction(async (executor) => {
        await validateCategory(input.categoria_id, executor);
        await validateUniqueness(input, null, executor);
        let product;
        try {
            product = await productoModel.createProduct(input, executor);
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                throw createError('El código SKU o de barras ya está registrado.', 409);
            }
            throw error;
        }

        await auditService.recordAudit({
            usuarioId: actor.id,
            accion: 'INSERTAR',
            tablaAfectada: 'productos',
            registroId: product.id,
            descripcion: 'Creación de producto',
            datosAnteriores: null,
            datosNuevos: product,
            ipOrigen: actor.ip,
        }, executor);

        return product;
    });
}

async function updateProduct(id, body, actor) {
    return pool.withTransaction(async (executor) => {
        const existing = await productoModel.findProductById(Number(id), executor);
        if (!existing) throw createError('Producto no encontrado.', 404);

        const input = normalizeProductInput(body, existing);
        await validateCategory(input.categoria_id, executor);
        await validateUniqueness(input, Number(id), executor);

        let product;
        try {
            product = await productoModel.updateProduct(Number(id), input, executor);
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                throw createError('El código SKU o de barras ya está registrado.', 409);
            }
            throw error;
        }

        await auditService.recordAudit({
            usuarioId: actor.id,
            accion: 'ACTUALIZAR',
            tablaAfectada: 'productos',
            registroId: Number(id),
            descripcion: 'Actualización de producto',
            datosAnteriores: existing,
            datosNuevos: product,
            ipOrigen: actor.ip,
        }, executor);

        return product;
    });
}

async function setProductActive(id, active, actor) {
    return pool.withTransaction(async (executor) => {
        const existing = await productoModel.findProductById(Number(id), executor);
        if (!existing) throw createError('Producto no encontrado.', 404);

        const product = await productoModel.setProductActive(
            Number(id),
            active,
            executor,
        );

        await auditService.recordAudit({
            usuarioId: actor.id,
            accion: active ? 'REACTIVAR' : 'ANULAR',
            tablaAfectada: 'productos',
            registroId: Number(id),
            descripcion: active ? 'Reactivación de producto' : 'Anulación de producto',
            datosAnteriores: existing,
            datosNuevos: product,
            ipOrigen: actor.ip,
        }, executor);

        return product;
    });
}

module.exports = {
    listProducts,
    getProduct,
    createProduct,
    updateProduct,
    setProductActive,
};
