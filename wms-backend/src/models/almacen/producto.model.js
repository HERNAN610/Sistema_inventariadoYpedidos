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

async function getProductById(id, executor = pool) {
    const [rows] = await executor.execute(
        `${SELECT_PRODUCTS}
         WHERE p.id = ?`,
        [id],
    );

    return rows[0] || null;
}

async function findProductBySku(codigoSku, excludeId = null, executor = pool) {
    const parameters = [codigoSku];
    let sql = 'SELECT p.id FROM productos p WHERE p.codigo_sku = ?';

    if (excludeId !== null) {
        sql += ' AND p.id <> ?';
        parameters.push(excludeId);
    }
    sql += ' LIMIT 1';

    const [rows] = await executor.execute(sql, parameters);
    return rows[0] || null;
}

async function findProductByBarcode(codigoBarras, excludeId = null, executor = pool) {
    if (codigoBarras === null) return null;

    const parameters = [codigoBarras];
    let sql = 'SELECT p.id FROM productos p WHERE p.codigo_barras = ?';

    if (excludeId !== null) {
        sql += ' AND p.id <> ?';
        parameters.push(excludeId);
    }
    sql += ' LIMIT 1';

    const [rows] = await executor.execute(sql, parameters);
    return rows[0] || null;
}

async function getCategoryById(id, executor = pool) {
    const [rows] = await executor.execute(
        'SELECT c.id, c.activo FROM categorias c WHERE c.id = ?',
        [id],
    );

    return rows[0] || null;
}

async function createProduct(data, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO productos (
            codigo_sku, codigo_barras, nombre, descripcion, categoria_id,
            stock_minimo, precio_unitario
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            data.codigo_sku,
            data.codigo_barras,
            data.nombre,
            data.descripcion,
            data.categoria_id,
            data.stock_minimo,
            data.precio_unitario,
        ],
    );

    return result.insertId;
}

async function updateProduct(id, data, executor = pool) {
    const columnByField = {
        codigo_sku: 'codigo_sku',
        codigo_barras: 'codigo_barras',
        nombre: 'nombre',
        descripcion: 'descripcion',
        categoria_id: 'categoria_id',
        stock_minimo: 'stock_minimo',
        precio_unitario: 'precio_unitario',
    };
    const assignments = [];
    const parameters = [];

    for (const [field, column] of Object.entries(columnByField)) {
        if (data[field] !== undefined) {
            assignments.push(`${column} = ?`);
            parameters.push(data[field]);
        }
    }

    if (assignments.length === 0) return false;

    assignments.push('updated_at = CURRENT_TIMESTAMP');
    parameters.push(id);
    const [result] = await executor.execute(
        `UPDATE productos
         SET ${assignments.join(', ')}
         WHERE id = ?`,
        parameters,
    );

    return result.affectedRows > 0;
}

async function setProductActive(id, active, executor = pool) {
    const [result] = await executor.execute(
        `UPDATE productos
         SET activo = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND activo <> ?`,
        [active, id, active],
    );

    return result.affectedRows > 0;
}

module.exports = {
    listProducts,
    countProducts,
    getProductById,
    findProductBySku,
    findProductByBarcode,
    getCategoryById,
    createProduct,
    updateProduct,
    setProductActive,
};
