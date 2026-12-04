const pool = require('../../config/db');

async function findActivePaymentMethodById(paymentMethodId, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT id
         FROM metodos_pago
         WHERE id = ? AND activo = 1
         LIMIT 1`,
        [paymentMethodId],
    );

    return rows[0] || null;
}

async function findActiveProductsByIds(productIds, executor = pool) {
    const placeholders = productIds.map(() => '?').join(', ');
    const [rows] = await executor.execute(
        `SELECT id, precio_unitario
         FROM productos
         WHERE activo = 1 AND id IN (${placeholders})`,
        productIds,
    );

    return rows;
}

async function createSale({ usuarioId, total }, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO ventas (usuario_id, turno_caja_id, total, estado)
         VALUES (?, NULL, ?, 'COMPLETADA')`,
        [usuarioId, total],
    );

    return result.insertId;
}

async function createSaleDetail({
    ventaId,
    productoId,
    cantidad,
    precioUnitario,
    subtotal,
}, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO detalle_ventas
            (venta_id, producto_id, cantidad, precio_unitario, subtotal)
         VALUES (?, ?, ?, ?, ?)`,
        [ventaId, productoId, cantidad, precioUnitario, subtotal],
    );

    return result.insertId;
}

async function createSalePayment({
    ventaId,
    metodoPagoId,
    monto,
}, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO pagos_venta (venta_id, metodo_pago_id, monto)
         VALUES (?, ?, ?)`,
        [ventaId, metodoPagoId, monto],
    );

    return result.insertId;
}

module.exports = {
    findActivePaymentMethodById,
    findActiveProductsByIds,
    createSale,
    createSaleDetail,
    createSalePayment,
};
