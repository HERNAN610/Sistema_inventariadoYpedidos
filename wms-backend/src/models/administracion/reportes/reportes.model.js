const pool = require('../../../config/db');

function buildDateRange(conditions, parameters, desde, hasta, column) {
    if (desde) {
        conditions.push(`${column} >= ?`);
        parameters.push(desde);
    }
    if (hasta) {
        conditions.push(`${column} <= ?`);
        parameters.push(hasta);
    }
}

/**
 * Reporte de ventas por rango de fechas.
 * Excluye ventas anuladas por defecto (estado = COMPLETADA).
 * @param {Object} filters {desde, hasta, usuarioId, estado}
 * @param {Object} [executor=pool]
 */
async function salesReport(filters = {}, executor = pool) {
    const conditions = [];
    const parameters = [];

    buildDateRange(conditions, parameters, filters.desde, filters.hasta, 'v.fecha_venta');

    if (filters.usuarioId !== undefined) {
        conditions.push('v.usuario_id = ?');
        parameters.push(filters.usuarioId);
    }

    if (filters.estado && filters.estado !== 'TODAS') {
        conditions.push('v.estado = ?');
        parameters.push(filters.estado);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await executor.execute(
        `SELECT
            v.id,
            v.fecha_venta AS fechaVenta,
            v.usuario_id AS usuarioId,
            u.username,
            v.estado,
            v.total
         FROM ventas v
         LEFT JOIN usuarios u ON u.id = v.usuario_id
         ${where}
         ORDER BY v.fecha_venta DESC, v.id DESC`,
        parameters
    );

    const [summaryRows] = await executor.execute(
        `SELECT
            COUNT(*) AS count,
            COALESCE(SUM(v.total), 0) AS amount
         FROM ventas v
         ${where}`,
        parameters
    );

    return {
        sales: rows.map((row) => ({
            id: Number(row.id),
            fechaVenta: row.fechaVenta,
            usuarioId: row.usuarioId === null ? null : Number(row.usuarioId),
            username: row.username || null,
            estado: row.estado,
            total: Number(row.total) || 0,
        })),
        summary: {
            count: Number(summaryRows[0]?.count) || 0,
            amount: Number(summaryRows[0]?.amount) || 0,
        },
    };
}

/**
 * Productos más vendidos por cantidad (solo ventas completadas).
 * @param {Object} filters {desde, hasta, limit}
 * @param {Object} [executor=pool]
 */
async function topProductsReport(filters = {}, executor = pool) {
    const conditions = ["v.estado = 'COMPLETADA'"];
    const parameters = [];

    buildDateRange(conditions, parameters, filters.desde, filters.hasta, 'v.fecha_venta');

    const limit = Number.isSafeInteger(filters.limit) && filters.limit > 0 ? filters.limit : 10;
    parameters.push(limit);

    const [rows] = await executor.execute(
        `SELECT
            p.id AS productId,
            p.nombre AS name,
            COALESCE(SUM(dv.cantidad), 0) AS quantity,
            COALESCE(SUM(dv.subtotal), 0) AS amount
         FROM detalle_ventas dv
         INNER JOIN ventas v ON v.id = dv.venta_id
         INNER JOIN productos p ON p.id = dv.producto_id
         WHERE ${conditions.join(' AND ')}
         GROUP BY p.id, p.nombre
         ORDER BY quantity DESC, p.id ASC
         LIMIT ?`,
        parameters
    );

    return rows.map((row) => ({
        productId: Number(row.productId),
        name: row.name,
        quantity: Number(row.quantity) || 0,
        amount: Number(row.amount) || 0,
    }));
}

/**
 * Inventario con stock bajo (stock_actual <= stock_minimo), productos activos.
 * @param {Object} filters {categoriaId, limit}
 * @param {Object} [executor=pool]
 */
async function lowStockReport(filters = {}, executor = pool) {
    const conditions = ['p.activo = 1', 'p.stock_actual <= p.stock_minimo'];
    const parameters = [];

    if (filters.categoriaId !== undefined) {
        conditions.push('p.categoria_id = ?');
        parameters.push(filters.categoriaId);
    }

    const limit = Number.isSafeInteger(filters.limit) && filters.limit > 0 ? filters.limit : 100;
    parameters.push(limit);

    const [rows] = await executor.execute(
        `SELECT
            p.id,
            p.nombre AS name,
            p.stock_actual AS stockActual,
            p.stock_minimo AS stockMinimo,
            p.categoria_id AS categoriaId,
            c.nombre AS categoria
         FROM productos p
         LEFT JOIN categorias c ON c.id = p.categoria_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY (p.stock_minimo - p.stock_actual) DESC, p.nombre ASC
         LIMIT ?`,
        parameters
    );

    return rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        stockActual: Number(row.stockActual) || 0,
        stockMinimo: Number(row.stockMinimo) || 0,
        categoriaId: row.categoriaId === null ? null : Number(row.categoriaId),
        categoria: row.categoria || null,
    }));
}

/**
 * Compras (ingresos de mercadería) por proveedor.
 * Monto calculado desde detalle_ingresos.subtotal.
 * @param {Object} filters {desde, hasta, proveedorId}
 * @param {Object} [executor=pool]
 */
async function purchasesReport(filters = {}, executor = pool) {
    const conditions = [];
    const parameters = [];

    buildDateRange(conditions, parameters, filters.desde, filters.hasta, 'i.fecha_ingreso');

    if (filters.proveedorId !== undefined) {
        conditions.push('i.proveedor_id = ?');
        parameters.push(filters.proveedorId);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await executor.execute(
        `SELECT
            i.id,
            i.proveedor_id AS proveedorId,
            pr.razon_social AS proveedor,
            i.fecha_ingreso AS fechaIngreso,
            i.estado,
            i.numero_documento AS numeroDocumento,
            COALESCE(SUM(di.subtotal), 0) AS amount
         FROM ingresos i
         LEFT JOIN proveedores pr ON pr.id = i.proveedor_id
         LEFT JOIN detalle_ingresos di ON di.ingreso_id = i.id
         ${where}
         GROUP BY i.id, i.proveedor_id, pr.razon_social, i.fecha_ingreso, i.estado, i.numero_documento
         ORDER BY i.fecha_ingreso DESC, i.id DESC`,
        parameters
    );

    const [summaryRows] = await executor.execute(
        `SELECT
            COUNT(DISTINCT i.id) AS count,
            COALESCE(SUM(di.subtotal), 0) AS amount
         FROM ingresos i
         LEFT JOIN detalle_ingresos di ON di.ingreso_id = i.id
         ${where}`,
        parameters
    );

    return {
        purchases: rows.map((row) => ({
            id: Number(row.id),
            proveedorId: Number(row.proveedorId),
            proveedor: row.proveedor || null,
            fechaIngreso: row.fechaIngreso,
            estado: row.estado,
            numeroDocumento: row.numeroDocumento || null,
            amount: Number(row.amount) || 0,
        })),
        summary: {
            count: Number(summaryRows[0]?.count) || 0,
            amount: Number(summaryRows[0]?.amount) || 0,
        },
    };
}

/**
 * Movimientos de caja por rango de fechas y tipo.
 * @param {Object} filters {desde, hasta, tipo}
 * @param {Object} [executor=pool]
 */
async function cashMovementsReport(filters = {}, executor = pool) {
    const conditions = [];
    const parameters = [];

    buildDateRange(conditions, parameters, filters.desde, filters.hasta, 'm.fecha_movimiento');

    if (filters.tipo && filters.tipo !== 'TODOS') {
        conditions.push('m.tipo = ?');
        parameters.push(filters.tipo);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await executor.execute(
        `SELECT
            m.id,
            m.fecha_movimiento AS fechaMovimiento,
            m.tipo,
            m.concepto,
            m.monto,
            m.usuario_id AS usuarioId,
            u.username
         FROM movimientos_caja m
         LEFT JOIN usuarios u ON u.id = m.usuario_id
         ${where}
         ORDER BY m.fecha_movimiento DESC, m.id DESC`,
        parameters
    );

    const [summaryRows] = await executor.execute(
        `SELECT
            COUNT(*) AS count,
            COALESCE(SUM(CASE WHEN m.tipo = 'INGRESO' THEN m.monto ELSE 0 END), 0) AS ingresos,
            COALESCE(SUM(CASE WHEN m.tipo = 'EGRESO' THEN m.monto ELSE 0 END), 0) AS egresos
         FROM movimientos_caja m
         ${where}`,
        parameters
    );

    return {
        movements: rows.map((row) => ({
            id: Number(row.id),
            fechaMovimiento: row.fechaMovimiento,
            tipo: row.tipo,
            concepto: row.concepto,
            monto: Number(row.monto) || 0,
            usuarioId: row.usuarioId === null ? null : Number(row.usuarioId),
            username: row.username || null,
        })),
        summary: {
            count: Number(summaryRows[0]?.count) || 0,
            ingresos: Number(summaryRows[0]?.ingresos) || 0,
            egresos: Number(summaryRows[0]?.egresos) || 0,
        },
    };
}

module.exports = {
    salesReport,
    topProductsReport,
    lowStockReport,
    purchasesReport,
    cashMovementsReport,
};
