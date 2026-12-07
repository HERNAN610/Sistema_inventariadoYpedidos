const pool = require('../../config/db');

const ALLOWED_SORT_FIELDS = ['id', 'fecha_venta', 'total', 'estado'];
const ALLOWED_SORT_ORDERS = ['ASC', 'DESC'];

/**
 * Lista ventas con paginación, búsqueda, filtros y ordenamiento.
 */
async function listSales(params = {}, executor = pool) {
    const {
        page = 1,
        limit = 10,
        search,
        estado,
        usuarioId,
        dateFrom,
        dateTo,
        sortBy = 'fecha_venta',
        sortOrder = 'DESC',
    } = params;

    const safeSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'fecha_venta';
    const safeSortOrder = ALLOWED_SORT_ORDERS.includes(String(sortOrder).toUpperCase())
        ? String(sortOrder).toUpperCase()
        : 'DESC';

    const offset = (page - 1) * limit;
    const whereClauses = [];
    const queryParams = [];

    if (search && typeof search === 'string' && search.trim().length > 0) {
        whereClauses.push('(u.username LIKE ? OR v.observacion LIKE ?)');
        const term = `%${search.trim()}%`;
        queryParams.push(term, term);
    }

    if (estado && typeof estado === 'string' && estado.trim().length > 0) {
        whereClauses.push('v.estado = ?');
        queryParams.push(estado.trim().toUpperCase());
    }

    if (usuarioId !== undefined && usuarioId !== null) {
        whereClauses.push('v.usuario_id = ?');
        queryParams.push(usuarioId);
    }

    if (dateFrom && typeof dateFrom === 'string' && dateFrom.trim().length > 0) {
        whereClauses.push('DATE(v.fecha_venta) >= ?');
        queryParams.push(dateFrom.trim());
    }

    if (dateTo && typeof dateTo === 'string' && dateTo.trim().length > 0) {
        whereClauses.push('DATE(v.fecha_venta) <= ?');
        queryParams.push(dateTo.trim());
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const countSql = `
        SELECT COUNT(*) AS total
        FROM ventas v
        INNER JOIN usuarios u ON u.id = v.usuario_id
        ${whereSql}
    `;
    const [countRows] = await executor.execute(countSql, queryParams);
    const totalRecords = Number(countRows[0]?.total) || 0;

    const dataSql = `
        SELECT
            v.id,
            v.usuario_id AS usuarioId,
            u.username AS username,
            v.turno_caja_id AS turnoCajaId,
            v.fecha_venta AS fechaVenta,
            v.total,
            v.estado,
            v.observacion
        FROM ventas v
        INNER JOIN usuarios u ON u.id = v.usuario_id
        ${whereSql}
        ORDER BY v.${safeSortBy} ${safeSortOrder}
        LIMIT ? OFFSET ?
    `;
    const [rows] = await executor.execute(dataSql, [...queryParams, limit, offset]);

    return {
        sales: rows.map((row) => ({
            id: Number(row.id),
            usuarioId: Number(row.usuarioId),
            username: row.username,
            turnoCajaId: row.turnoCajaId === null ? null : Number(row.turnoCajaId),
            fechaVenta: row.fechaVenta,
            total: Number(row.total) || 0,
            estado: row.estado,
            observacion: row.observacion || null,
        })),
        totalRecords,
    };
}

/**
 * Obtiene una venta por ID con el nombre del usuario vendedor.
 */
async function getSaleById(id, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT
            v.id,
            v.usuario_id AS usuarioId,
            u.username AS username,
            v.turno_caja_id AS turnoCajaId,
            v.fecha_venta AS fechaVenta,
            v.total,
            v.estado,
            v.observacion
         FROM ventas v
         INNER JOIN usuarios u ON u.id = v.usuario_id
         WHERE v.id = ?`,
        [id]
    );
    const row = rows[0];
    if (!row) return null;
    return {
        id: Number(row.id),
        usuarioId: Number(row.usuarioId),
        username: row.username,
        turnoCajaId: row.turnoCajaId === null ? null : Number(row.turnoCajaId),
        fechaVenta: row.fechaVenta,
        total: Number(row.total) || 0,
        estado: row.estado,
        observacion: row.observacion || null,
    };
}

/**
 * Obtiene los detalles (líneas) de una venta.
 */
async function getSaleDetails(saleId, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT
            dv.id,
            dv.producto_id AS productoId,
            p.nombre AS producto,
            dv.cantidad,
            dv.precio_unitario AS precioUnitario,
            dv.subtotal
         FROM detalle_ventas dv
         INNER JOIN productos p ON p.id = dv.producto_id
         WHERE dv.venta_id = ?
         ORDER BY dv.id ASC`,
        [saleId]
    );
    return rows.map((row) => ({
        id: Number(row.id),
        productoId: Number(row.productoId),
        producto: row.producto,
        cantidad: Number(row.cantidad),
        precioUnitario: Number(row.precioUnitario) || 0,
        subtotal: Number(row.subtotal) || 0,
    }));
}

/**
 * Obtiene los pagos de una venta.
 */
async function getSalePayments(saleId, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT
            pv.id,
            pv.metodo_pago_id AS metodoPagoId,
            mp.nombre AS metodo,
            pv.monto,
            pv.referencia,
            pv.fecha_pago AS fechaPago
         FROM pagos_venta pv
         INNER JOIN metodos_pago mp ON mp.id = pv.metodo_pago_id
         WHERE pv.venta_id = ?
         ORDER BY pv.id ASC`,
        [saleId]
    );
    return rows.map((row) => ({
        id: Number(row.id),
        metodoPagoId: Number(row.metodoPagoId),
        metodo: row.metodo,
        monto: Number(row.monto) || 0,
        referencia: row.referencia || null,
        fechaPago: row.fechaPago,
    }));
}

/**
 * Busca el turno de caja ABIERTO del usuario (con bloqueo opcional).
 */
async function findOpenShiftForUser(userId, executor = pool, lock = false) {
    const lockClause = lock ? ' FOR UPDATE' : '';
    const [rows] = await executor.execute(
        `SELECT id, caja_id AS cajaId, usuario_apertura_id AS usuarioAperturaId, estado
         FROM turnos_caja
         WHERE usuario_apertura_id = ? AND estado = 'ABIERTO'
         ORDER BY id DESC
         LIMIT 1${lockClause}`,
        [userId]
    );
    const row = rows[0];
    if (!row) return null;
    return {
        id: Number(row.id),
        cajaId: Number(row.cajaId),
        usuarioAperturaId: Number(row.usuarioAperturaId),
        estado: row.estado,
    };
}

/**
 * Obtiene los productos por ID (con bloqueo FOR UPDATE si se solicita).
 */
async function getProductsByIds(productIds, executor = pool, lock = false) {
    if (!Array.isArray(productIds) || productIds.length === 0) return [];

    const placeholders = productIds.map(() => '?').join(', ');
    const lockClause = lock ? ' FOR UPDATE' : '';
    const [rows] = await executor.execute(
        `SELECT id, nombre, stock_actual AS stockActual, precio_unitario AS precioUnitario, activo
         FROM productos
         WHERE id IN (${placeholders})
         ORDER BY id${lockClause}`,
        productIds
    );
    return rows.map((row) => ({
        id: Number(row.id),
        nombre: row.nombre,
        stockActual: Number(row.stockActual) || 0,
        precioUnitario: Number(row.precioUnitario) || 0,
        activo: Number(row.activo) === 1,
    }));
}

/**
 * Obtiene los métodos de pago por ID.
 */
async function getPaymentMethodsByIds(methodIds, executor = pool) {
    if (!Array.isArray(methodIds) || methodIds.length === 0) return [];

    const placeholders = methodIds.map(() => '?').join(', ');
    const [rows] = await executor.execute(
        `SELECT id, nombre, activo
         FROM metodos_pago
         WHERE id IN (${placeholders})`,
        methodIds
    );
    return rows.map((row) => ({
        id: Number(row.id),
        nombre: row.nombre,
        activo: Number(row.activo) === 1,
    }));
}

/**
 * Inserta una venta y devuelve su ID.
 */
async function insertSale({ usuarioId, turnoCajaId, total, estado, observacion }, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO ventas (usuario_id, turno_caja_id, total, estado, observacion)
         VALUES (?, ?, ?, ?, ?)`,
        [usuarioId, turnoCajaId, total, estado, observacion]
    );
    return result.insertId;
}

/**
 * Inserta los detalles de la venta (multi-fila).
 */
async function insertSaleDetails(rows, executor = pool) {
    if (rows.length === 0) return;
    const placeholders = rows.map(() => '(?, ?, ?, ?, ?)').join(', ');
    const params = rows.flatMap((row) => [
        row.ventaId,
        row.productoId,
        row.cantidad,
        row.precioUnitario,
        row.subtotal,
    ]);
    await executor.execute(
        `INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario, subtotal)
         VALUES ${placeholders}`,
        params
    );
}

/**
 * Inserta los pagos de la venta (multi-fila).
 */
async function insertSalePayments(rows, executor = pool) {
    if (rows.length === 0) return;
    const placeholders = rows.map(() => '(?, ?, ?, ?)').join(', ');
    const params = rows.flatMap((row) => [
        row.ventaId,
        row.metodoPagoId,
        row.monto,
        row.referencia,
    ]);
    await executor.execute(
        `INSERT INTO pagos_venta (venta_id, metodo_pago_id, monto, referencia)
         VALUES ${placeholders}`,
        params
    );
}


/**
 * Descuenta stock de un producto (falla si no hay suficiente).
 */
async function decreaseStock(productId, quantity, executor = pool) {
    const [result] = await executor.execute(
        `UPDATE productos
         SET stock_actual = stock_actual - ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND stock_actual >= ?`,
        [quantity, productId, quantity]
    );
    return result.affectedRows === 1;
}

/**
 * Incrementa stock de un producto (para reversión de anulación).
 */
async function increaseStock(productId, quantity, executor = pool) {
    await executor.execute(
        `UPDATE productos
         SET stock_actual = stock_actual + ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [quantity, productId]
    );
}

/**
 * Registra un movimiento de almacén.
 */
async function insertStockMovement(movement, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO movimientos_almacen
            (tipo_movimiento, producto_id, usuario_id, detalle_venta_id, cantidad, referencia, observacion)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            movement.tipoMovimiento,
            movement.productoId,
            movement.usuarioId,
            movement.detalleVentaId,
            movement.cantidad,
            movement.referencia,
            movement.observacion,
        ]
    );
    return result.insertId;
}

/**
 * Actualiza el estado de una venta.
 */
async function updateSaleStatus(saleId, estado, executor = pool) {
    const [result] = await executor.execute(
        `UPDATE ventas SET estado = ? WHERE id = ?`,
        [estado, saleId]
    );
    return result.affectedRows === 1;
}

/**
 * Obtiene los detalles de una venta para la reversión (producto, cantidad, id).
 */
async function getSaleDetailsForReversal(saleId, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT id, producto_id AS productoId, cantidad
         FROM detalle_ventas
         WHERE venta_id = ?
         ORDER BY id ASC`,
        [saleId]
    );
    return rows.map((row) => ({
        id: Number(row.id),
        productoId: Number(row.productoId),
        cantidad: Number(row.cantidad),
    }));
}

module.exports = {
    listSales,
    getSaleById,
    getSaleDetails,
    getSalePayments,
    findOpenShiftForUser,
    getProductsByIds,
    getPaymentMethodsByIds,
    insertSale,
    insertSaleDetails,
    insertSalePayments,
    decreaseStock,
    increaseStock,
    insertStockMovement,
    updateSaleStatus,
    getSaleDetailsForReversal,
};

