const pool = require('../../config/db');

const CATEGORY_COLUMNS = `c.id, c.nombre, c.descripcion, c.activo, c.created_at,
                          (SELECT COUNT(*)
                           FROM productos p
                           WHERE p.categoria_id = c.id) AS cantidad_productos`;

function buildWhere(filters = {}) {
    const conditions = [];
    const parameters = [];

    if (filters.search !== undefined) {
        conditions.push('c.nombre LIKE ?');
        parameters.push(`%${filters.search}%`);
    }

    if (filters.activo !== undefined) {
        conditions.push('c.activo = ?');
        parameters.push(filters.activo);
    }

    return {
        clause: conditions.length > 0
            ? ` WHERE ${conditions.join(' AND ')}`
            : '',
        parameters,
    };
}

async function listCategories(filters = {}, executor = pool) {
    const { clause, parameters } = buildWhere(filters);
    const offset = (filters.page - 1) * filters.limit;
    const [rows] = await executor.execute(
        `SELECT ${CATEGORY_COLUMNS}
         FROM categorias c${clause}
         ORDER BY c.nombre ASC, c.id ASC
         LIMIT ? OFFSET ?`,
        [...parameters, filters.limit, offset],
    );

    return rows.map((row) => {
        const quantity = Number(row.cantidad_productos);
        if (!Number.isSafeInteger(quantity) || quantity < 0) {
            throw new Error('La cantidad de productos asociados no es válida.');
        }
        return { ...row, cantidad_productos: quantity };
    });
}

async function countCategories(filters = {}, executor = pool) {
    const { clause, parameters } = buildWhere(filters);
    const [rows] = await executor.execute(
        `SELECT COUNT(*) AS total
         FROM categorias c${clause}`,
        parameters,
    );
    const total = Number(rows[0]?.total ?? 0);

    if (!Number.isSafeInteger(total) || total < 0) {
        throw new Error('El total de categorías devuelto por la base de datos no es válido.');
    }

    return total;
}

async function getCategoryById(id, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT ${CATEGORY_COLUMNS}
         FROM categorias c
         WHERE c.id = ?`,
        [id],
    );

    if (!rows[0]) return null;

    const quantity = Number(rows[0].cantidad_productos);
    if (!Number.isSafeInteger(quantity) || quantity < 0) {
        throw new Error('La cantidad de productos asociados no es válida.');
    }
    return { ...rows[0], cantidad_productos: quantity };
}

async function findCategoryByName(nombre, excludeId = null, executor = pool) {
    const parameters = [nombre];
    let sql = 'SELECT c.id FROM categorias c WHERE c.nombre = ?';

    if (excludeId !== null) {
        sql += ' AND c.id <> ?';
        parameters.push(excludeId);
    }
    sql += ' LIMIT 1';

    const [rows] = await executor.execute(sql, parameters);
    return rows[0] || null;
}

async function createCategory({ nombre, descripcion }, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO categorias (nombre, descripcion)
         VALUES (?, ?)`,
        [nombre, descripcion],
    );
    return result.insertId;
}

async function updateCategory(id, data, executor = pool) {
    const fields = [];
    const parameters = [];

    if (data.nombre !== undefined) {
        fields.push('nombre = ?');
        parameters.push(data.nombre);
    }
    if (data.descripcion !== undefined) {
        fields.push('descripcion = ?');
        parameters.push(data.descripcion);
    }
    if (fields.length === 0) return false;

    parameters.push(id);
    const [result] = await executor.execute(
        `UPDATE categorias
         SET ${fields.join(', ')}
         WHERE id = ?`,
        parameters,
    );
    return result.affectedRows > 0;
}

async function deactivateCategory(id, executor = pool) {
    const [result] = await executor.execute(
        'UPDATE categorias SET activo = 0 WHERE id = ? AND activo <> 0',
        [id],
    );
    return result.affectedRows > 0;
}

async function reactivateCategory(id, executor = pool) {
    const [result] = await executor.execute(
        'UPDATE categorias SET activo = 1 WHERE id = ? AND activo <> 1',
        [id],
    );
    return result.affectedRows > 0;
}

module.exports = {
    listCategories,
    countCategories,
    getCategoryById,
    findCategoryByName,
    createCategory,
    updateCategory,
    deactivateCategory,
    reactivateCategory,
};
