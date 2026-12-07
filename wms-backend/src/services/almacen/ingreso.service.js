const pool = require('../../config/db');
const ingresoModel = require('../../models/almacen/ingreso.model');

const MAX_INT = 2147483647;
const MAX_DECIMAL_CENTS = 9999999999n;
const MAX_TEXT_BYTES = 65535;
const INCOME_STATUSES = new Set(['REGISTRADO', 'ANULADO']);

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function isPositiveDatabaseId(value) {
    return Number.isSafeInteger(value) && value > 0 && value <= MAX_INT;
}

function validateId(id) {
    if (!isPositiveDatabaseId(id)) {
        throw createError('El ID del ingreso debe ser un entero positivo válido.', 400);
    }
}

function validateUserId(userId) {
    if (!isPositiveDatabaseId(userId)) {
        throw createError('El usuario autenticado no tiene un ID válido.', 401);
    }
}

function formatCents(cents) {
    const whole = cents / 100n;
    const fraction = String(cents % 100n).padStart(2, '0');
    return `${whole}.${fraction}`;
}

function parseMoney(value, field) {
    const text = typeof value === 'number' && Number.isFinite(value)
        ? String(value)
        : value;
    if (typeof text !== 'string' || !/^\d{1,8}(?:\.\d{1,2})?$/.test(text)) {
        throw createError(`${field} debe ser no negativo y admitir hasta 8 enteros y 2 decimales.`, 400);
    }

    const [whole, fraction = ''] = text.split('.');
    const cents = (BigInt(whole) * 100n) + BigInt(fraction.padEnd(2, '0'));
    if (cents > MAX_DECIMAL_CENTS) {
        throw createError(`${field} excede el máximo permitido por la base de datos.`, 400);
    }

    return { cents, decimal: formatCents(cents) };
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
        throw createError(`${field} debe ser texto o null.`, 400);
    }

    const normalized = value.trim();
    const invalidControlCharacters = allowLineBreaks
        ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/
        : /[\u0000-\u001f\u007f]/;
    const length = measureBytes
        ? Buffer.byteLength(normalized, 'utf8')
        : Array.from(normalized).length;
    if (invalidControlCharacters.test(normalized) || length > maxLength) {
        throw createError(`${field} no es válido o excede el límite permitido.`, 400);
    }

    return normalized || null;
}

function normalizeIngresoInput(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw createError('Los datos del ingreso deben ser un objeto JSON.', 400);
    }

    const allowedFields = new Set([
        'proveedor_id',
        'numero_documento',
        'observacion',
        'detalles',
    ]);
    for (const field of Object.keys(input)) {
        if (!allowedFields.has(field)) {
            throw createError(`El campo ${field} no está permitido.`, 400);
        }
    }

    if (!isPositiveDatabaseId(input.proveedor_id)) {
        throw createError('El proveedor debe ser un ID entero positivo válido.', 400);
    }
    if (!Array.isArray(input.detalles) || input.detalles.length === 0) {
        throw createError('El ingreso debe contener al menos un detalle.', 400);
    }

    const numeroDocumento = normalizeOptionalText(
        input.numero_documento,
        'El número de documento',
        50,
    );
    const observacion = normalizeOptionalText(
        input.observacion,
        'La observación',
        MAX_TEXT_BYTES,
        true,
        true,
    );
    const seenProductIds = new Set();
    const detalles = input.detalles.map((detail, index) => {
        if (!detail || typeof detail !== 'object' || Array.isArray(detail)) {
            throw createError(`El detalle ${index + 1} debe ser un objeto.`, 400);
        }

        for (const field of Object.keys(detail)) {
            if (!['producto_id', 'cantidad', 'costo_unitario'].includes(field)) {
                throw createError(
                    `El campo ${field} no está permitido en el detalle ${index + 1}.`,
                    400,
                );
            }
        }

        const { producto_id: productId, cantidad: quantity } = detail;
        if (!isPositiveDatabaseId(productId)) {
            throw createError(
                `El producto del detalle ${index + 1} debe tener un ID válido.`,
                400,
            );
        }
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_INT) {
            throw createError(
                `La cantidad del detalle ${index + 1} debe ser un entero positivo válido.`,
                400,
            );
        }
        if (seenProductIds.has(productId)) {
            throw createError('No se puede repetir un producto en el mismo ingreso.', 400);
        }
        seenProductIds.add(productId);

        const cost = parseMoney(
            detail.costo_unitario,
            `El costo unitario del detalle ${index + 1}`,
        );
        const subtotalCents = BigInt(quantity) * cost.cents;
        if (subtotalCents > MAX_DECIMAL_CENTS) {
            throw createError(
                `El subtotal del detalle ${index + 1} excede el máximo permitido por la base de datos.`,
                400,
            );
        }

        return {
            producto_id: productId,
            cantidad: quantity,
            costo_unitario: cost.decimal,
            subtotal: formatCents(subtotalCents),
        };
    });

    return {
        proveedor_id: input.proveedor_id,
        numero_documento: numeroDocumento,
        observacion,
        detalles,
    };
}

function normalizeFilters(filters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    if (!Number.isSafeInteger(page) || page < 1
        || !Number.isSafeInteger(limit) || limit < 1 || limit > 100
        || !Number.isSafeInteger((page - 1) * limit)) {
        throw createError('Los parámetros de paginación no son válidos.', 400);
    }

    if (filters.proveedorId !== undefined
        && !isPositiveDatabaseId(filters.proveedorId)) {
        throw createError('El filtro de proveedor no es válido.', 400);
    }
    if (filters.estado !== undefined && !INCOME_STATUSES.has(filters.estado)) {
        throw createError('El estado del ingreso no es válido.', 400);
    }
    if (filters.search !== undefined
        && (typeof filters.search !== 'string' || filters.search.length > 100)) {
        throw createError('El término de búsqueda no es válido.', 400);
    }

    const search = filters.search?.trim();
    return {
        page,
        limit,
        ...(search ? { search } : {}),
        ...(filters.proveedorId !== undefined
            ? { proveedorId: filters.proveedorId }
            : {}),
        ...(filters.estado !== undefined ? { estado: filters.estado } : {}),
    };
}

async function listIngresos(filters = {}) {
    const normalizedFilters = normalizeFilters(filters);
    const [items, total] = await Promise.all([
        ingresoModel.listIngresos(normalizedFilters),
        ingresoModel.countIngresos(normalizedFilters),
    ]);

    return {
        items,
        pagination: {
            page: normalizedFilters.page,
            limit: normalizedFilters.limit,
            total,
            totalPages: Math.ceil(total / normalizedFilters.limit),
        },
    };
}

async function getIngresoById(id) {
    validateId(id);
    const ingreso = await ingresoModel.getIngresoById(id);
    if (!ingreso) throw createError('Ingreso no encontrado.', 404);
    return ingreso;
}

function ensureValidProductStock(product) {
    const stock = Number(product.stock_actual);
    if (!Number.isSafeInteger(stock) || stock < 0 || stock > MAX_INT) {
        throw createError(
            `El stock actual del producto ${product.id} no es válido para operar.`,
            409,
        );
    }
    return stock;
}

async function createIngreso(input, userId) {
    validateUserId(userId);
    const data = normalizeIngresoInput(input);

    return pool.withTransaction(async (executor) => {
        const provider = await ingresoModel.lockProviderById(
            data.proveedor_id,
            executor,
        );
        if (!provider) throw createError('Proveedor no encontrado.', 404);
        if (Number(provider.activo) !== 1) {
            throw createError('No se puede registrar un ingreso para un proveedor inactivo.', 409);
        }

        if (data.numero_documento !== null) {
            const duplicate = await ingresoModel.findIngresoByProviderAndDocument(
                data.proveedor_id,
                data.numero_documento,
                executor,
            );
            if (duplicate) {
                throw createError(
                    'Ya existe un ingreso con ese número de documento para el proveedor.',
                    409,
                );
            }
        }

        const productIds = data.detalles
            .map((detail) => detail.producto_id)
            .sort((left, right) => left - right);
        const products = await ingresoModel.lockProductsByIds(productIds, executor);
        const productsById = new Map(
            products.map((product) => [Number(product.id), product]),
        );

        for (const detail of data.detalles) {
            const product = productsById.get(detail.producto_id);
            if (!product) {
                throw createError(`Producto ${detail.producto_id} no encontrado.`, 404);
            }
            if (Number(product.activo) !== 1) {
                throw createError(
                    `El producto ${detail.producto_id} está inactivo.`,
                    409,
                );
            }

            const currentStock = ensureValidProductStock(product);
            if (currentStock + detail.cantidad > MAX_INT) {
                throw createError(
                    `El ingreso excedería el stock máximo del producto ${detail.producto_id}.`,
                    409,
                );
            }
        }

        const ingresoId = await ingresoModel.createIngreso({
            ...data,
            usuario_id: userId,
        }, executor);

        for (const detail of data.detalles) {
            const detailId = await ingresoModel.createIngresoDetail({
                ingreso_id: ingresoId,
                ...detail,
            }, executor);

            const updated = await ingresoModel.increaseProductStock(
                detail.producto_id,
                detail.cantidad,
                executor,
            );
            if (!updated) {
                throw createError(
                    `No se pudo actualizar el stock del producto ${detail.producto_id}.`,
                    409,
                );
            }

            await ingresoModel.createWarehouseMovement({
                tipo_movimiento: 'ENTRADA',
                producto_id: detail.producto_id,
                usuario_id: userId,
                detalle_ingreso_id: detailId,
                cantidad: detail.cantidad,
                referencia: `INGRESO-${ingresoId}`,
                observacion: `Ingreso de mercadería #${ingresoId}.`,
            }, executor);
        }

        const created = await ingresoModel.getIngresoById(ingresoId, executor);
        if (!created) throw createError('No se pudo recuperar el ingreso creado.', 500);
        return created;
    });
}

async function anularIngreso(id, userId) {
    validateId(id);
    validateUserId(userId);

    return pool.withTransaction(async (executor) => {
        const ingreso = await ingresoModel.lockIngresoById(id, executor);
        if (!ingreso) throw createError('Ingreso no encontrado.', 404);
        if (ingreso.estado !== 'REGISTRADO') {
            throw createError('El ingreso ya está anulado y no puede anularse de nuevo.', 409);
        }

        const details = await ingresoModel.getIngresoDetails(id, executor);
        if (details.length === 0) {
            throw createError('El ingreso no tiene detalles y no se puede anular.', 409);
        }

        const productIds = [...new Set(details.map((detail) => Number(detail.producto_id)))]
            .sort((left, right) => left - right);
        const products = await ingresoModel.lockProductsByIds(productIds, executor);
        const productsById = new Map(
            products.map((product) => [Number(product.id), product]),
        );

        for (const detail of details) {
            const productId = Number(detail.producto_id);
            const product = productsById.get(productId);
            if (!product) {
                throw createError(
                    `No se puede anular: el producto ${productId} no existe.`,
                    409,
                );
            }

            const currentStock = ensureValidProductStock(product);
            const quantity = Number(detail.cantidad);
            if (!Number.isSafeInteger(quantity) || quantity < 1 || currentStock < quantity) {
                throw createError(
                    `Stock insuficiente para anular el ingreso del producto ${productId}.`,
                    409,
                );
            }
        }

        for (const detail of details) {
            const productId = Number(detail.producto_id);
            const quantity = Number(detail.cantidad);
            const updated = await ingresoModel.decreaseProductStock(
                productId,
                quantity,
                executor,
            );
            if (!updated) {
                throw createError(
                    `No se pudo descontar el stock del producto ${productId}.`,
                    409,
                );
            }

            await ingresoModel.createWarehouseMovement({
                tipo_movimiento: 'AJUSTE_NEGATIVO',
                producto_id: productId,
                usuario_id: userId,
                detalle_ingreso_id: detail.id,
                cantidad: quantity,
                referencia: `ANULACION-INGRESO-${id}`,
                observacion: `Reversión por anulación del ingreso #${id}.`,
            }, executor);
        }

        const updated = await ingresoModel.setIngresoStatus(
            id,
            'REGISTRADO',
            'ANULADO',
            executor,
        );
        if (!updated) {
            throw createError('El estado del ingreso cambió durante la anulación.', 409);
        }

        const cancelled = await ingresoModel.getIngresoById(id, executor);
        if (!cancelled) throw createError('No se pudo recuperar el ingreso anulado.', 500);
        return cancelled;
    });
}

module.exports = {
    listIngresos,
    getIngresoById,
    createIngreso,
    anularIngreso,
};
