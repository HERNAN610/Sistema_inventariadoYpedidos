const pool = require('../../../config/db');

async function findByUsername(username, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT u.id, u.username, u.password_hash, u.activo,
                r.nombre_rol AS role
         FROM usuarios u
         INNER JOIN roles r ON r.id = u.rol_id
         WHERE u.username = ?
         LIMIT 1`,
        [username],
    );

    return rows[0] || null;
}

async function findActiveUserById(userId, executor = pool) {
    const [rows] = await executor.execute(
        `SELECT u.id, u.username, u.activo, r.nombre_rol AS role
         FROM usuarios u
         INNER JOIN roles r ON r.id = u.rol_id
         WHERE u.id = ? AND u.activo = 1
         LIMIT 1`,
        [userId],
    );

    return rows[0] || null;
}

module.exports = {
    findByUsername,
    findActiveUserById,
};
