const pool = require('../../config/db');

function buildWhere(filters = {}) {
    const conditions = [];
    const parameters = [];

    if (filters.search !== undefined) {
        const searchPattern = `%${filters.search}%`;
        conditions.push('(i.numero_documento LIKE ? OR p.razon_social LIKE ?)');
        parameters.push(searchPattern, searchPattern);
    }

    if (filters.proveedorId !== undefined) {
        conditions.push('i.proveedor_id = ?');
        parameters.push(filters.proveedorId);
    }

    if (filters.estado !== undefined) {
        conditions.push('i.estado = ?');
        parameters.push(filters.estado);
    }

    return {
        clause: conditions.length > 0
            ? ` WHERE ${conditions.join(' AND ')}`
            : '',
        parameters,
    };
}

async function listIngresos(filters = {}, executor = pool) {
    const { clause, parameters } = buildWhere(filters);
    const offset = (filters.page - 1) * filters.limit;
    const [rows] = await executor.execute(
        `SELECT i.id, i.proveedor_id, p.razon_social AS proveedor_razon_social,
                i.usuario_id, i.numero_documento, i.fecha_ingreso, i.estado,
                i.observacion, i.created_at,
                COALESCE(detalles.total, 0.00) AS total
         FROM ingresos i
         INNER JOIN proveedores p ON p.id = i.proveedor_id
         LEFT JOIN (
             SELECT ingreso_id, SUM(subtotal) AS total
             FROM detalle_ingresos
             GROUP BY ingreso_id
         ) detalles ON detalles.ingreso_id = i.id${clause}
         ORDER BY i.fecha_ingreso DESC, i.id DESC
         LIMIT ? OFFSET ?`,
        [...parameters, filters.limit, offset],
    );

    return rows;
}

async function countIngresos(filters = {}, executor = pool) {
    const { clause, parameters } = buildWhere(filters);
    const [rows] = await executor.execute(
        `SELECT COUNT(*) AS total
         FROM ingresos i
         INNER JOIN proveedores p ON p.id = i.proveedor_id${clause}`,
        parameters,
    );
    const total = Number(rows[0]?.total ?? 0);

    if (!Number.isSafeInteger(total) || total < 0) {
        throw new Error('El total de ingresos devuelto por la base de datos no es válido.');
    }

    return total;
}

async function getIngresoById(id, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT i.id, i.proveedor_id, p.razon_social AS proveedor_razon_social,
                i.usuario_id, i.numero_documento, i.fecha_ingreso, i.estado,
                i.observacion, i.created_at,
                COALESCE((
                    SELECT SUM(di.subtotal)
                    FROM detalle_ingresos di
                    WHERE di.ingreso_id = i.id
                ), 0.00) AS total
         FROM ingresos i
         INNER JOIN proveedores p ON p.id = i.proveedor_id
         WHERE i.id = ?`,
        [id],
    );

    if (!rows[0]) return null;

    const [details] = await executor.execute(
        `SELECT di.id, di.ingreso_id, di.producto_id, p.codigo_sku,
                p.nombre AS producto_nombre, di.cantidad, di.costo_unitario,
                di.subtotal
         FROM detalle_ingresos di
         INNER JOIN productos p ON p.id = di.producto_id
         WHERE di.ingreso_id = ?
         ORDER BY di.id ASC`,
        [id],
    );

    return {
        ...rows[0],
        detalles: details,
    };
}

async function lockProviderById(id, executor) {
    const [rows] = await executor.execute(
        `SELECT id, activo
         FROM proveedores
         WHERE id = ?
         FOR UPDATE`,
        [id],
    );

    return rows[0] || null;
}

async function findIngresoByProviderAndDocument(proveedorId, numeroDocumento, executor) {
    const [rows] = await executor.execute(
        `SELECT id
         FROM ingresos
         WHERE proveedor_id = ? AND numero_documento = ?
         FOR UPDATE`,
        [proveedorId, numeroDocumento],
    );

    return rows[0] || null;
}

async function lockProductsByIds(ids, executor) {
    if (ids.length === 0) return [];

    const placeholders = ids.map(() => '?').join(', ');
    const [rows] = await executor.execute(
        `SELECT id, stock_actual, activo
         FROM productos
         WHERE id IN (${placeholders})
         ORDER BY id ASC
         FOR UPDATE`,
        ids,
    );

    return rows;
}

async function createIngreso(data, executor) {
    const [result] = await executor.execute(
        `INSERT INTO ingresos (
            proveedor_id, usuario_id, numero_documento, observacion
         ) VALUES (?, ?, ?, ?)`,
        [
            data.proveedor_id,
            data.usuario_id,
            data.numero_documento,
            data.observacion,
        ],
    );

    return result.insertId;
}

async function createIngresoDetail(data, executor) {
    const [result] = await executor.execute(
        `INSERT INTO detalle_ingresos (
            ingreso_id, producto_id, cantidad, costo_unitario, subtotal
         ) VALUES (?, ?, ?, ?, ?)`,
        [
            data.ingreso_id,
            data.producto_id,
            data.cantidad,
            data.costo_unitario,
            data.subtotal,
        ],
    );

    return result.insertId;
}

async function increaseProductStock(id, quantity, executor) {
    const maxPreviousStock = 2147483647 - quantity;
    const [result] = await executor.execute(
        `UPDATE productos
         SET stock_actual = stock_actual + ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND activo = 1 AND stock_actual >= 0
           AND stock_actual <= ?`,
        [quantity, id, maxPreviousStock],
    );

    return result.affectedRows === 1;
}

async function decreaseProductStock(id, quantity, executor) {
    const [result] = await executor.execute(
        `UPDATE productos
         SET stock_actual = stock_actual - ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND stock_actual >= ?`,
        [quantity, id, quantity],
    );

    return result.affectedRows === 1;
}

async function createWarehouseMovement(data, executor) {
    const [result] = await executor.execute(
        `INSERT INTO movimientos_almacen (
            tipo_movimiento, producto_id, usuario_id, detalle_ingreso_id,
            cantidad, referencia, observacion
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            data.tipo_movimiento,
            data.producto_id,
            data.usuario_id,
            data.detalle_ingreso_id,
            data.cantidad,
            data.referencia,
            data.observacion,
        ],
    );

    return result.insertId;
}

async function lockIngresoById(id, executor) {
    const [rows] = await executor.execute(
        `SELECT id, proveedor_id, usuario_id, numero_documento, fecha_ingreso,
                estado, observacion, created_at
         FROM ingresos
         WHERE id = ?
         FOR UPDATE`,
        [id],
    );

    return rows[0] || null;
}

async function getIngresoDetails(id, executor) {
    const [rows] = await executor.execute(
        `SELECT id, ingreso_id, producto_id, cantidad, costo_unitario, subtotal
         FROM detalle_ingresos
         WHERE ingreso_id = ?
         ORDER BY producto_id ASC
         FOR UPDATE`,
        [id],
    );

    return rows;
}

async function setIngresoStatus(id, expectedStatus, status, executor) {
    const [result] = await executor.execute(
        `UPDATE ingresos
         SET estado = ?
         WHERE id = ? AND estado = ?`,
        [status, id, expectedStatus],
    );

    return result.affectedRows === 1;
}

module.exports = {
    listIngresos,
    countIngresos,
    getIngresoById,
    lockProviderById,
    findIngresoByProviderAndDocument,
    lockProductsByIds,
    createIngreso,
    createIngresoDetail,
    increaseProductStock,
    decreaseProductStock,
    createWarehouseMovement,
    lockIngresoById,
    getIngresoDetails,
    setIngresoStatus,
};
