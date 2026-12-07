const pool = require('../../config/db');

const PROVIDER_COLUMNS = `p.id, p.ruc, p.razon_social, p.telefono, p.email,
                          p.direccion, p.activo, p.created_at, p.updated_at`;

function buildWhere(filters = {}) {
    const conditions = [];
    const parameters = [];

    if (filters.search !== undefined) {
        conditions.push('(p.ruc LIKE ? OR p.razon_social LIKE ?)');
        const searchPattern = `%${filters.search}%`;
        parameters.push(searchPattern, searchPattern);
    }

    return {
        clause: conditions.length > 0
            ? ` WHERE ${conditions.join(' AND ')}`
            : '',
        parameters,
    };
}

async function listProviders(filters = {}, executor = pool) {
    const { clause, parameters } = buildWhere(filters);
    const offset = (filters.page - 1) * filters.limit;
    const [rows] = await executor.execute(
        `SELECT ${PROVIDER_COLUMNS}
         FROM proveedores p${clause}
         ORDER BY p.razon_social ASC, p.id ASC
         LIMIT ? OFFSET ?`,
        [...parameters, filters.limit, offset],
    );

    return rows;
}

async function countProviders(filters = {}, executor = pool) {
    const { clause, parameters } = buildWhere(filters);
    const [rows] = await executor.execute(
        `SELECT COUNT(*) AS total
         FROM proveedores p${clause}`,
        parameters,
    );
    const total = Number(rows[0]?.total ?? 0);

    if (!Number.isSafeInteger(total) || total < 0) {
        throw new Error('El total de proveedores devuelto por la base de datos no es válido.');
    }

    return total;
}

async function getProviderById(id, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT ${PROVIDER_COLUMNS}
         FROM proveedores p
         WHERE p.id = ?`,
        [id],
    );

    return rows[0] || null;
}

async function findProviderByRuc(ruc, excludeId = null, executor = pool) {
    const parameters = [ruc];
    let sql = 'SELECT p.id FROM proveedores p WHERE p.ruc = ?';

    if (excludeId !== null) {
        sql += ' AND p.id <> ?';
        parameters.push(excludeId);
    }
    sql += ' LIMIT 1';

    const [rows] = await executor.execute(sql, parameters);
    return rows[0] || null;
}

async function createProvider(data, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO proveedores (
            ruc, razon_social, telefono, email, direccion
         ) VALUES (?, ?, ?, ?, ?)`,
        [
            data.ruc,
            data.razon_social,
            data.telefono,
            data.email,
            data.direccion,
        ],
    );

    return result.insertId;
}

async function updateProvider(id, data, executor = pool) {
    const columnByField = {
        ruc: 'ruc',
        razon_social: 'razon_social',
        telefono: 'telefono',
        email: 'email',
        direccion: 'direccion',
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
        `UPDATE proveedores
         SET ${assignments.join(', ')}
         WHERE id = ?`,
        parameters,
    );

    return result.affectedRows > 0;
}

async function setProviderActive(id, active, executor = pool) {
    const [result] = await executor.execute(
        `UPDATE proveedores
         SET activo = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND activo <> ?`,
        [active, id, active],
    );

    return result.affectedRows > 0;
}

module.exports = {
    listProviders,
    countProviders,
    getProviderById,
    findProviderByRuc,
    createProvider,
    updateProvider,
    setProviderActive,
};
