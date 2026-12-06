const pool = require('../../config/db');

async function listProducts(filters, executor = pool) {
    const conditions = [];
    const parameters = [];

    if (filters.search) {
        conditions.push('(p.codigo_sku LIKE ? OR p.codigo_barras LIKE ? OR p.nombre LIKE ?)');
        const term = `%${filters.search}%`;
        parameters.push(term, term, term);
    }
    if (filters.categoriaId) {
        conditions.push('p.categoria_id = ?');
        parameters.push(Number(filters.categoriaId));
    }
    if (filters.activo !== undefined) {
        const active = ['1', 'true', 'activo'].includes(
            String(filters.activo).toLowerCase(),
        );
        conditions.push('p.activo = ?');
        parameters.push(active ? 1 : 0);
    }

    const whereClause = conditions.length > 0
        ? `WHERE ${conditions.join(' AND ')}`
        : '';
    const offset = (filters.page - 1) * filters.limit;

    const [countRows] = await executor.execute(
        `SELECT COUNT(*) AS total
         FROM productos p
         ${whereClause}`,
        parameters,
    );
    const [rows] = await executor.execute(
        `SELECT p.id, p.codigo_sku, p.codigo_barras, p.nombre, p.descripcion,
                p.categoria_id, c.nombre AS categoria_nombre,
                p.stock_actual, p.stock_minimo, p.precio_unitario,
                p.activo, p.created_at, p.updated_at
         FROM productos p
         LEFT JOIN categorias c ON c.id = p.categoria_id
         ${whereClause}
         ORDER BY p.id DESC
         LIMIT ? OFFSET ?`,
        [...parameters, filters.limit, offset],
    );

    return {
        items: rows,
        total: Number(countRows[0].total),
    };
}

async function findProductById(id, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT p.id, p.codigo_sku, p.codigo_barras, p.nombre, p.descripcion,
                p.categoria_id, c.nombre AS categoria_nombre,
                p.stock_actual, p.stock_minimo, p.precio_unitario,
                p.activo, p.created_at, p.updated_at
         FROM productos p
         LEFT JOIN categorias c ON c.id = p.categoria_id
         WHERE p.id = ?
         LIMIT 1`,
        [id],
    );
    return rows[0] || null;
}

async function findProductBySku(sku, excludeId = null, executor = pool) {
    const sql = excludeId
        ? 'SELECT id FROM productos WHERE codigo_sku = ? AND id <> ? LIMIT 1'
        : 'SELECT id FROM productos WHERE codigo_sku = ? LIMIT 1';
    const parameters = excludeId ? [sku, excludeId] : [sku];
    const [rows] = await executor.execute(sql, parameters);
    return rows[0] || null;
}

async function findProductByBarcode(barcode, excludeId = null, executor = pool) {
    if (barcode === null || barcode === undefined || barcode === '') {
        return null;
    }
    const sql = excludeId
        ? 'SELECT id FROM productos WHERE codigo_barras = ? AND id <> ? LIMIT 1'
        : 'SELECT id FROM productos WHERE codigo_barras = ? LIMIT 1';
    const parameters = excludeId ? [barcode, excludeId] : [barcode];
    const [rows] = await executor.execute(sql, parameters);
    return rows[0] || null;
}

async function findCategoryById(categoryId, executor = pool) {
    if (categoryId === null || categoryId === undefined) return null;
    const [rows] = await executor.execute(
        'SELECT id, nombre, activo FROM categorias WHERE id = ? LIMIT 1',
        [categoryId],
    );
    return rows[0] || null;
}

async function createProduct(product, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO productos
            (codigo_sku, codigo_barras, nombre, descripcion, categoria_id,
             stock_actual, stock_minimo, precio_unitario, activo)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, 1)`,
        [
            product.codigo_sku,
            product.codigo_barras,
            product.nombre,
            product.descripcion,
            product.categoria_id,
            product.stock_minimo,
            product.precio_unitario,
        ],
    );
    return findProductById(result.insertId, executor);
}

async function updateProduct(id, product, executor = pool) {
    await executor.execute(
        `UPDATE productos
         SET codigo_sku = ?, codigo_barras = ?, nombre = ?, descripcion = ?,
             categoria_id = ?, stock_minimo = ?, precio_unitario = ?, updated_at = UTC_TIMESTAMP()
         WHERE id = ?`,
        [
            product.codigo_sku,
            product.codigo_barras,
            product.nombre,
            product.descripcion,
            product.categoria_id,
            product.stock_minimo,
            product.precio_unitario,
            id,
        ],
    );
    return findProductById(id, executor);
}

async function setProductActive(id, active, executor = pool) {
    await executor.execute(
        'UPDATE productos SET activo = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
        [active ? 1 : 0, id],
    );
    return findProductById(id, executor);
}

module.exports = {
    listProducts,
    findProductById,
    findProductBySku,
    findProductByBarcode,
    findCategoryById,
    createProduct,
    updateProduct,
    setProductActive,
};
