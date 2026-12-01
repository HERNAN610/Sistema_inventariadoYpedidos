const mysql = require('mysql2/promise');

const port = Number(process.env.DB_PORT);
const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT);

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number.isInteger(port) && port > 0 ? port : 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'db_inventario_pedidos_bodega',
    waitForConnections: true,
    connectionLimit: Number.isInteger(connectionLimit) && connectionLimit > 0
        ? connectionLimit
        : 10,
    queueLimit: 0,
});

module.exports = pool;
