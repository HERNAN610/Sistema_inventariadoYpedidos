const pool = require('../../config/db');

async function listAll(executor = pool) {
    const [rows] = await executor.execute(
        `SELECT id, numero_caja AS numeroCaja, nombre, ubicacion, estado,
                created_at AS createdAt
         FROM cajas
         ORDER BY numero_caja`,
        [],
    );

    return rows;
}

module.exports = {
    listAll,
};
