const pool = require('../../config/db');

async function listActivePaymentMethods(executor = pool) {
    const [rows] = await executor.execute(
        `SELECT id, nombre
         FROM metodos_pago
         WHERE activo = 1
         ORDER BY id`,
        [],
    );

    return rows;
}

async function listSales(executor = pool) {
    const [sales] = await executor.execute(
        `SELECT v.id, v.fecha_venta AS fecha, v.usuario_id AS usuarioId,
                u.username AS usuario, v.total, v.estado
         FROM ventas v
         INNER JOIN usuarios u ON u.id = v.usuario_id
         ORDER BY v.fecha_venta DESC, v.id DESC`,
        [],
    );

    if (sales.length === 0) {
        return { sales: [], details: [], payments: [] };
    }

    const [details] = await executor.execute(
        `SELECT dv.venta_id AS ventaId, dv.producto_id AS productoId,
                p.nombre AS nombre, dv.cantidad
         FROM detalle_ventas dv
         INNER JOIN productos p ON p.id = dv.producto_id
         ORDER BY dv.venta_id, dv.id`,
        [],
    );

    const [payments] = await executor.execute(
        `SELECT pv.venta_id AS ventaId, mp.nombre AS metodoPago
         FROM pagos_venta pv
         INNER JOIN metodos_pago mp ON mp.id = pv.metodo_pago_id
         ORDER BY pv.venta_id, pv.id`,
        [],
    );

    return { sales, details, payments };
}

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
    listActivePaymentMethods,
    listSales,
    findActivePaymentMethodById,
    findActiveProductsByIds,
    createSale,
    createSaleDetail,
    createSalePayment,
};
