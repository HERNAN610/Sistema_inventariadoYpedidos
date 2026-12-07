const pool = require('../../../config/db');

/**
 * Lista usuarios con paginaciÃ³n, bÃºsqueda, filtros y ordenamiento.
 * @param {Object} params
 * @param {number} params.page - PÃ¡gina actual (1-indexed)
 * @param {number} params.limit - LÃ­mite por pÃ¡gina
 * @param {string} [params.search] - TÃ©rmino de bÃºsqueda para username o email
 * @param {string} [params.role] - Filtrar por rol (nombre del rol)
 * @param {boolean|string} [params.active] - Filtrar por estado activo/inactivo
 * @param {string} [params.dateFrom] - Fecha de registro desde (YYYY-MM-DD)
 * @param {string} [params.dateTo] - Fecha de registro hasta (YYYY-MM-DD)
 * @param {string} [params.sortBy] - Campo de ordenamiento
 * @param {string} [params.sortOrder] - DirecciÃ³n de ordenamiento (ASC/DESC)
 * @param {Object} [executor=pool] - Ejecutor de consultas (para testing)
 * @returns {Promise<{users: Array, totalRecords: number}>}
 */
async function listUsers(params, executor = pool) {
    const {
        page = 1,
        limit = 10,
        search,
        role,
        active,
        dateFrom,
        dateTo,
        sortBy = 'created_at',
        sortOrder = 'DESC',
    } = params;

    const allowedSortFields = ['id', 'username', 'email', 'created_at', 'updated_at'];
    const allowedSortOrders = ['ASC', 'DESC'];

    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = allowedSortOrders.includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

    const offset = (page - 1) * limit;

    // Construir WHERE dinÃ¡mico
    const whereClauses = [];
    const queryParams = [];

    // BÃºsqueda por username o email
    if (search && typeof search === 'string' && search.trim().length > 0) {
        whereClauses.push('(u.username LIKE ? OR u.email LIKE ?)');
        const searchTerm = `%${search.trim()}%`;
        queryParams.push(searchTerm, searchTerm);
    }

    // Filtro por rol
    if (role && typeof role === 'string' && role.trim().length > 0) {
        whereClauses.push('r.nombre_rol = ?');
        queryParams.push(role.trim());
    }

    // Filtro por estado activo/inactivo
    if (active !== undefined && active !== null && active !== '') {
        const activeValue = active === true || active === 'true' || active === '1' ? 1 : 0;
        whereClauses.push('u.activo = ?');
        queryParams.push(activeValue);
    }

    // Rango de fechas de registro
    if (dateFrom && typeof dateFrom === 'string' && dateFrom.trim().length > 0) {
        whereClauses.push('DATE(u.created_at) >= ?');
        queryParams.push(dateFrom.trim());
    }

    if (dateTo && typeof dateTo === 'string' && dateTo.trim().length > 0) {
        whereClauses.push('DATE(u.created_at) <= ?');
        queryParams.push(dateTo.trim());
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Consulta para contar total de registros
    const countSql = `
        SELECT COUNT(*) as total
        FROM usuarios u
        INNER JOIN roles r ON r.id = u.rol_id
        ${whereSql}
    `;

    const [countRows] = await executor.execute(countSql, queryParams);
    const totalRecords = countRows[0]?.total || 0;

    // Consulta principal con paginaciÃ³n y ordenamiento
    const dataSql = `
        SELECT
            u.id,
            u.username,
            u.email,
            r.nombre_rol AS role,
            u.activo AS active,
            u.created_at AS createdAt,
            u.updated_at AS updatedAt
        FROM usuarios u
        INNER JOIN roles r ON r.id = u.rol_id
        ${whereSql}
        ORDER BY u.${safeSortBy} ${safeSortOrder}
        LIMIT ? OFFSET ?
    `;

    const dataParams = [...queryParams, limit, offset];
    const [dataRows] = await executor.execute(dataSql, dataParams);

    return {
        users: dataRows,
        totalRecords,
    };
}


/**
 * Busca un usuario por ID.
 * @param {number} id
 * @param {Object} [executor=pool]
 * @returns {Promise<Object|null>}
 */
async function getUserById(id, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT
            u.id,
            u.username,
            u.email,
            r.nombre_rol AS role,
            u.rol_id AS roleId,
            u.activo AS active,
            u.created_at AS createdAt,
            u.updated_at AS updatedAt
         FROM usuarios u
         INNER JOIN roles r ON r.id = u.rol_id
         WHERE u.id = ?`,
        [id]
    );
    return rows[0] || null;
}

/**
 * Verifica si existe un usuario con el username o email dado, excluyendo un ID opcional.
 * @param {string} username
 * @param {string} email
 * @param {number} [excludeId]
 * @param {Object} [executor=pool]
 * @returns {Promise<{usernameExists: boolean, emailExists: boolean}>}
 */
async function checkUniqueConstraints(username, email, excludeId = null, executor = pool) {
    const params = [username, email];
    let sql = `
        SELECT username, email
        FROM usuarios
        WHERE username = ? OR email = ?
    `;
    if (excludeId !== null) {
        sql += ` AND id != ?`;
        params.push(excludeId);
    }
    const [rows] = await executor.execute(sql, params);
    return {
        usernameExists: rows.some(r => r.username === username),
        emailExists: rows.some(r => r.email === email),
    };
}

/**
 * Crea un nuevo usuario.
 * @param {Object} data
 * @param {string} data.username
 * @param {string} data.email
 * @param {string} data.passwordHash
 * @param {number} data.roleId
 * @param {number} [data.active=1]
 * @param {Object} [executor=pool]
 * @returns {Promise<number>} ID del usuario creado
 */
async function createUser({ username, email, passwordHash, roleId, active = 1 }, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO usuarios (username, email, password_hash, rol_id, activo)
         VALUES (?, ?, ?, ?, ?)`,
        [username, email, passwordHash, roleId, active]
    );
    return result.insertId;
}

/**
 * Actualiza un usuario existente.
 * @param {number} id
 * @param {Object} data
 * @param {string} [data.username]
 * @param {string} [data.email]
 * @param {number} [data.roleId]
 * @param {number} [data.active]
 * @param {Object} [executor=pool]
 * @returns {Promise<boolean>} true si se actualizÃ³
 */
async function updateUser(id, data, executor = pool) {
    const fields = [];
    const params = [];

    if (data.username !== undefined) {
        fields.push('username = ?');
        params.push(data.username);
    }
    if (data.email !== undefined) {
        fields.push('email = ?');
        params.push(data.email);
    }
    if (data.roleId !== undefined) {
        fields.push('rol_id = ?');
        params.push(data.roleId);
    }
    if (data.active !== undefined) {
        fields.push('activo = ?');
        params.push(data.active);
    }

    if (fields.length === 0) return false;

    fields.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    const [result] = await executor.execute(
        `UPDATE usuarios SET ${fields.join(', ')} WHERE id = ?`,
        params
    );
    return result.affectedRows > 0;
}

/**
 * Cambia el estado activo/inactivo de un usuario.
 * @param {number} id
 * @param {number} active 0 o 1
 * @param {Object} [executor=pool]
 * @returns {Promise<boolean>}
 */
async function setUserActive(id, active, executor = pool) {
    const [result] = await executor.execute(
        `UPDATE usuarios SET activo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [active, id]
    );
    return result.affectedRows > 0;
}

/**
 * Verifica si un rol existe.
 * @param {number} roleId
 * @param {Object} [executor=pool]
 * @returns {Promise<boolean>}
 */
async function roleExists(roleId, executor = pool) {
    const [rows] = await executor.execute(`SELECT 1 FROM roles WHERE id = ?`, [roleId]);
    return rows.length > 0;
}

module.exports = {
    listUsers,
    getUserById,
    checkUniqueConstraints,
    createUser,
    updateUser,
    setUserActive,
    roleExists,
};
