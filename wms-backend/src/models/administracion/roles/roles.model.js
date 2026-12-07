const pool = require('../../../config/db');

/**
 * Lista los roles registrados en la base de datos.
 * Consulta de solo lectura sobre la tabla `roles`.
 * @param {Object} [executor=pool]
 * @returns {Promise<Array<{id: number, name: string, description: string|null}>>}
 */
async function listRoles(executor = pool) {
    const [rows] = await executor.execute(
        `SELECT id, nombre_rol AS name, descripcion AS description
         FROM roles
         ORDER BY id ASC`
    );

    return rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        description: row.description || null,
    }));
}

module.exports = {
    listRoles,
};
