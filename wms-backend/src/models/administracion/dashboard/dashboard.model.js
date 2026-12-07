const pool = require('../../../config/db');

/**
 * Cuenta el total de usuarios y su distribución por estado.
 * @param {Object} [executor=pool]
 * @returns {Promise<{total: number, active: number, inactive: number}>}
 */
async function countUsers(executor = pool) {
    const [rows] = await executor.execute(
        `SELECT
            COUNT(*) AS total,
            COALESCE(SUM(activo = 1), 0) AS active,
            COALESCE(SUM(activo = 0), 0) AS inactive
         FROM usuarios`
    );
    const row = rows[0] || {};
    return {
        total: Number(row.total) || 0,
        active: Number(row.active) || 0,
        inactive: Number(row.inactive) || 0,
    };
}

/**
 * Cuenta productos activos y aquellos con stock bajo (<= stock mínimo).
 * @param {Object} [executor=pool]
 * @returns {Promise<{active: number, lowStock: number}>}
 */
async function countProducts(executor = pool) {
    const [rows] = await executor.execute(
        `SELECT
            COALESCE(SUM(activo = 1), 0) AS active,
            COALESCE(SUM(activo = 1 AND stock_actual <= stock_minimo), 0) AS lowStock
         FROM productos`
    );
    const row = rows[0] || {};
    return {
        active: Number(row.active) || 0,
        lowStock: Number(row.lowStock) || 0,
    };
}

/**
 * Cuenta categorías y proveedores activos.
 * @param {Object} [executor=pool]
 * @returns {Promise<{categoriesActive: number, suppliersActive: number}>}
 */
async function countCatalogs(executor = pool) {
    const [categoryRows] = await executor.execute(
        'SELECT COALESCE(SUM(activo = 1), 0) AS active FROM categorias'
    );
    const [supplierRows] = await executor.execute(
        'SELECT COALESCE(SUM(activo = 1), 0) AS active FROM proveedores'
    );
    return {
        categoriesActive: Number(categoryRows[0]?.active) || 0,
        suppliersActive: Number(supplierRows[0]?.active) || 0,
    };
}

/**
 * Cuenta las ventas completadas dentro de un rango de fechas y su importe total.
 * @param {string} from Fecha/hora inicio (formato 'YYYY-MM-DD HH:mm:ss')
 * @param {string} to Fecha/hora fin (formato 'YYYY-MM-DD HH:mm:ss')
 * @param {Object} [executor=pool]
 * @returns {Promise<{count: number, amount: number}>}
 */
async function sumCompletedSales(from, to, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT
            COUNT(*) AS count,
            COALESCE(SUM(total), 0) AS amount
         FROM ventas
         WHERE estado = 'COMPLETADA'
           AND fecha_venta >= ?
           AND fecha_venta <= ?`,
        [from, to]
    );
    const row = rows[0] || {};
    return {
        count: Number(row.count) || 0,
        amount: Number(row.amount) || 0,
    };
}

/**
 * Devuelve el total de ventas completadas por mes para el año indicado.
 * @param {number} year Año (4 dígitos)
 * @param {Object} [executor=pool]
 * @returns {Promise<Array<{month: string, count: number, amount: number}>>}
 */
async function listCompletedSalesByMonth(year, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT
            DATE_FORMAT(fecha_venta, '%Y-%m') AS month,
            COUNT(*) AS count,
            COALESCE(SUM(total), 0) AS amount
         FROM ventas
         WHERE estado = 'COMPLETADA'
           AND YEAR(fecha_venta) = ?
         GROUP BY DATE_FORMAT(fecha_venta, '%Y-%m')
         ORDER BY month ASC`,
        [year]
    );

    return rows.map((row) => ({
        month: row.month,
        count: Number(row.count) || 0,
        amount: Number(row.amount) || 0,
    }));
}

/**
 * Devuelve los productos más vendidos por cantidad (ventas completadas).
 * @param {number} limit Número máximo de productos a devolver
 * @param {Object} [executor=pool]
 * @returns {Promise<Array<{productId: number, name: string, quantity: number, amount: number}>>}
 */
async function listTopProducts(limit, executor = pool) {
    const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? limit : 5;
    const [rows] = await executor.execute(
        `SELECT
            p.id AS productId,
            p.nombre AS name,
            COALESCE(SUM(dv.cantidad), 0) AS quantity,
            COALESCE(SUM(dv.subtotal), 0) AS amount
         FROM detalle_ventas dv
         INNER JOIN ventas v ON v.id = dv.venta_id AND v.estado = 'COMPLETADA'
         INNER JOIN productos p ON p.id = dv.producto_id
         GROUP BY p.id, p.nombre
         ORDER BY quantity DESC, p.id ASC
         LIMIT ?`,
        [safeLimit]
    );

    return rows.map((row) => ({
        productId: Number(row.productId),
        name: row.name,
        quantity: Number(row.quantity) || 0,
        amount: Number(row.amount) || 0,
    }));
}

/**
 * Cuenta los turnos de caja abiertos actualmente.
 * @param {Object} [executor=pool]
 * @returns {Promise<number>}
 */
async function countOpenCashShifts(executor = pool) {
    const [rows] = await executor.execute(
        "SELECT COUNT(*) AS count FROM turnos_caja WHERE estado = 'ABIERTO'"
    );
    return Number(rows[0]?.count) || 0;
}

module.exports = {
    countUsers,
    countProducts,
    countCatalogs,
    sumCompletedSales,
    listCompletedSalesByMonth,
    listTopProducts,
    countOpenCashShifts,
};
