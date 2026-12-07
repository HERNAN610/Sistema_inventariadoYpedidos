const mysql = require('mysql2/promise');

const port = Number(process.env.DB_PORT);
const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT);

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number.isInteger(port) && port > 0 ? port : 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'db_inventario_pedidos_bodega',
    timezone: 'Z',
    waitForConnections: true,
    connectionLimit: Number.isInteger(connectionLimit) && connectionLimit > 0
        ? connectionLimit
        : 10,
    queueLimit: 0,
});

pool.on('connection', (connection) => {
    connection.query("SET time_zone = '+00:00'", (error) => {
        if (!error) {
            return;
        }

        connection.destroy();
        console.error('No se pudo fijar UTC en una conexión MySQL.', error);
    });
});

pool.withTransaction = async (work) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();
        const result = await work(connection);
        await connection.commit();
        return result;
    } catch (error) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            throw new AggregateError(
                [error, rollbackError],
                'La transacción falló y tampoco pudo revertirse.',
            );
        }
        throw error;
    } finally {
        connection.release();
    }
};

module.exports = pool;
