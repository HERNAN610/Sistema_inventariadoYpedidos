const pool = require('../../config/db');
const ventasModel = require('../../models/ventas/ventas.model');
const { PERMISSIONS, ROLES } = require('../../config/permissions');

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function getConfiguredRoles(permissionName, permissionMap = PERMISSIONS) {
    const configuredRoles = permissionMap
        && Object.prototype.hasOwnProperty.call(permissionMap, permissionName)
        ? permissionMap[permissionName]
        : null;

    const knownRoles = new Set(Object.values(ROLES));

    if (!Array.isArray(configuredRoles)
        || configuredRoles.length === 0
        || new Set(configuredRoles).size !== configuredRoles.length
        || configuredRoles.some((role) => !knownRoles.has(role))) {
        throw createError(`La configuracion de permisos para ${permissionName} no es valida.`, 500);
    }

    return configuredRoles;
}

function authorizeUser(authenticatedUser, permissionName) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getConfiguredRoles(permissionName);
    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para esta operacion.', 403);
    }
}

/**
 * Convierte un valor monetario a entero de centavos (evita errores decimales).
 */
function toCents(value) {
    const normalized = typeof value === 'string' ? value.trim() : String(value);
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
        throw createError('Importe monetario inválido.', 400);
    }
    const [integerPart, decimalPart = ''] = normalized.split('.');
    const decimals = (decimalPart + '00').slice(0, 2);
    return Number(integerPart) * 100 + Number(decimals);
}

/**
 * Convierte centavos a string decimal con 2 posiciones ('1234' -> '12.34').
 */
function fromCents(cents) {
    const sign = cents < 0 ? '-' : '';
    const abs = Math.abs(cents);
    const integerPart = Math.floor(abs / 100);
    const decimalPart = String(abs % 100).padStart(2, '0');
    return `${sign}${integerPart}.${decimalPart}`;
}

/**
 * Registra una venta siguiendo las reglas de negocio, de forma atómica.
 */
async function createSale({ authenticatedUser, body } = {}) {
    authorizeUser(authenticatedUser, 'ventas.crear');

    const usuarioId = authenticatedUser.id;
    const { items, payments, observacion } = body;

    return pool.withTransaction(async (connection) => {
        // 1. Turno ABIERTO del propio usuario (bloqueado).
        const shift = await ventasModel.findOpenShiftForUser(usuarioId, connection, true);
        if (!shift) {
            throw createError('No tiene un turno de caja abierto para registrar la venta.', 409);
        }

        // 2. Productos (bloqueados): existencia, estado y stock.
        const productIds = [...new Set(items.map((item) => item.productoId))];
        const products = await ventasModel.getProductsByIds(productIds, connection, true);
        const productById = new Map(products.map((p) => [p.id, p]));

        for (const item of items) {
            const product = productById.get(item.productoId);
            if (!product) {
                throw createError(`El producto ${item.productoId} no existe.`, 404);
            }
            if (!product.activo) {
                throw createError(`El producto "${product.nombre}" está inactivo.`, 409);
            }
            if (item.cantidad > product.stockActual) {
                throw createError(`Stock insuficiente para "${product.nombre}". Disponible: ${product.stockActual}.`, 409);
            }
        }

        // 3. Cálculo de subtotales y total en centavos (precios reales de BD).
        let totalCents = 0;
        const detailRows = items.map((item) => {
            const product = productById.get(item.productoId);
            const priceCents = toCents(product.precioUnitario.toFixed(2));
            const subtotalCents = priceCents * item.cantidad;
            totalCents += subtotalCents;
            return {
                productoId: item.productoId,
                cantidad: item.cantidad,
                precioUnitario: fromCents(priceCents),
                subtotal: fromCents(subtotalCents),
            };
        });

        // 4. Métodos de pago activos y existentes.
        const metodoIds = [...new Set(payments.map((p) => p.metodoPagoId))];
        const methods = await ventasModel.getPaymentMethodsByIds(metodoIds, connection);
        const methodById = new Map(methods.map((m) => [m.id, m]));

        for (const payment of payments) {
            const method = methodById.get(payment.metodoPagoId);
            if (!method) {
                throw createError(`El método de pago ${payment.metodoPagoId} no existe.`, 404);
            }
            if (!method.activo) {
                throw createError(`El método de pago "${method.nombre}" está inactivo.`, 409);
            }
        }

        // 5. La suma de pagos debe igualar exactamente el total.
        const paymentsCents = payments.reduce((acc, p) => acc + toCents(p.monto), 0);
        if (paymentsCents !== totalCents) {
            throw createError('La suma de los pagos no coincide con el total de la venta.', 400);
        }

        // 6. Insertar venta.
        const saleId = await ventasModel.insertSale({
            usuarioId,
            turnoCajaId: shift.id,
            total: fromCents(totalCents),
            estado: 'COMPLETADA',
            observacion,
        }, connection);

        // 7. Insertar detalles.
        await ventasModel.insertSaleDetails(
            detailRows.map((d) => ({
                ventaId: saleId,
                productoId: d.productoId,
                cantidad: d.cantidad,
                precioUnitario: d.precioUnitario,
                subtotal: d.subtotal,
            })),
            connection
        );

        // 8. Insertar pagos.
        await ventasModel.insertSalePayments(
            payments.map((p) => ({
                ventaId: saleId,
                metodoPagoId: p.metodoPagoId,
                monto: p.monto,
                referencia: p.referencia,
            })),
            connection
        );

        // 9. Descontar stock y registrar movimientos de almacén por línea.
        const insertedDetails = await ventasModel.getSaleDetailsForReversal(saleId, connection);
        const detailIdByProduct = new Map(insertedDetails.map((d) => [d.productoId, d.id]));

        for (const d of detailRows) {
            const decreased = await ventasModel.decreaseStock(d.productoId, d.cantidad, connection);
            if (!decreased) {
                throw createError(`No se pudo descontar stock del producto ${d.productoId}.`, 409);
            }

            await ventasModel.insertStockMovement({
                tipoMovimiento: 'SALIDA',
                productoId: d.productoId,
                usuarioId,
                detalleVentaId: detailIdByProduct.get(d.productoId) ?? null,
                cantidad: d.cantidad,
                referencia: `VENTA-${saleId}`,
                observacion: 'Salida por venta.',
            }, connection);
        }

        return { saleId, total: fromCents(totalCents) };
    });
}

/**
 * Lista ventas con paginación/filtros (solo permiso ventas.listar).
 */
async function listSales({ authenticatedUser, filters } = {}) {
    authorizeUser(authenticatedUser, 'ventas.listar');

    const { sales, totalRecords } = await ventasModel.listSales(filters);

    const { page = 1, limit = 10 } = filters;
    const totalPages = Math.ceil(totalRecords / limit) || 1;

    return {
        sales,
        pagination: {
            page,
            limit,
            totalRecords,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
        },
        filters,
    };
}

/**
 * Obtiene el detalle completo de una venta (venta + líneas + pagos).
 */
async function getSaleById({ authenticatedUser, saleId } = {}) {
    authorizeUser(authenticatedUser, 'ventas.listar');

    const sale = await ventasModel.getSaleById(saleId);
    if (!sale) {
        throw createError('Venta no encontrada.', 404);
    }

    const [details, payments] = await Promise.all([
        ventasModel.getSaleDetails(saleId),
        ventasModel.getSalePayments(saleId),
    ]);

    return { sale, details, payments };
}

/**
 * Anula una venta COMPLETADA: revierte stock y registra movimientos de reversión.
 */
async function annulSale({ authenticatedUser, saleId } = {}) {
    authorizeUser(authenticatedUser, 'ventas.anular');

    const usuarioId = authenticatedUser.id;

    return pool.withTransaction(async (connection) => {
        // 1. Bloquear y leer la venta.
        const sale = await ventasModel.getSaleById(saleId, connection);
        if (!sale) {
            throw createError('Venta no encontrada.', 404);
        }
        if (sale.estado === 'ANULADA') {
            throw createError('La venta ya está anulada.', 409);
        }
        if (sale.estado !== 'COMPLETADA') {
            throw createError('Solo se pueden anular ventas completadas.', 409);
        }

        // 2. Detalles para revertir.
        const details = await ventasModel.getSaleDetailsForReversal(saleId, connection);

        // 3. Revertir stock y registrar movimientos de reversión.
        for (const detail of details) {
            await ventasModel.increaseStock(detail.productoId, detail.cantidad, connection);

            await ventasModel.insertStockMovement({
                tipoMovimiento: 'ENTRADA',
                productoId: detail.productoId,
                usuarioId,
                detalleVentaId: detail.id,
                cantidad: detail.cantidad,
                referencia: `ANULACION-VENTA-${saleId}`,
                observacion: 'Reversión de stock por anulación de venta.',
            }, connection);
        }

        // 4. Cambiar estado a ANULADA.
        const updated = await ventasModel.updateSaleStatus(saleId, 'ANULADA', connection);
        if (!updated) {
            throw createError('No se pudo anular la venta.', 500);
        }

        return { saleId, estado: 'ANULADA' };
    });
}

module.exports = {
    createSale,
    listSales,
    getSaleById,
    annulSale,
    getConfiguredRoles,
    toCents,
    fromCents,
};

