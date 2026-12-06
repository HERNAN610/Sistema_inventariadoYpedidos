const pool = require('../../config/db');

const SELECT_PRODUCTS = `SELECT p.id, p.codigo_sku, p.codigo_barras, p.nombre,
                                p.descripcion, p.categoria_id,
                                c.nombre AS categoria_nombre, p.stock_actual,
                                p.stock_minimo, p.precio_unitario, p.activo,
                                p.created_at, p.updated_at
                         FROM productos p
                         LEFT JOIN categorias c ON p.categoria_id = c.id`;

function buildWhere(filters = {}) {
    const conditions = [];
    const parameters = [];

    if (filters.search !== undefined) {
        conditions.push(
            '(p.nombre LIKE ? OR p.codigo_sku LIKE ? OR p.codigo_barras LIKE ?)',
        );
        const searchPattern = `%${filters.search}%`;
        parameters.push(searchPattern, searchPattern, searchPattern);
    }

    if (filters.categoriaId !== undefined) {
        conditions.push('p.categoria_id = ?');
        parameters.push(filters.categoriaId);
    }

    if (filters.activo !== undefined) {
        conditions.push('p.activo = ?');
        parameters.push(filters.activo);
    }

    return {
        clause: conditions.length > 0
            ? ` WHERE ${conditions.join(' AND ')}`
            : '',
        parameters,
    };
}

async function listProducts(filters = {}, executor = pool) {
    const { clause, parameters } = buildWhere(filters);
    const offset = (filters.page - 1) * filters.limit;
    const [rows] = await executor.execute(
        `${SELECT_PRODUCTS}${clause}
         ORDER BY p.id DESC
         LIMIT ? OFFSET ?`,
        [...parameters, filters.limit, offset],
    );

    return rows;
}

async function countProducts(filters = {}, executor = pool) {
    const { clause, parameters } = buildWhere(filters);
    const [rows] = await executor.execute(
        `SELECT COUNT(*) AS total
         FROM productos p
         LEFT JOIN categorias c ON p.categoria_id = c.id${clause}`,
        parameters,
    );
    const total = Number(rows[0]?.total ?? 0);

    if (!Number.isSafeInteger(total) || total < 0) {
        throw new Error('El total de productos devuelto por la base de datos no es válido.');
    }

    return total;
}

module.exports = {
    listProducts,
    countProducts,
};
