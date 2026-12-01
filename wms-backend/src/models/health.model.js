const pool = require('../config/db');

async function checkDatabaseConnection() {
    await pool.query('SELECT 1');
    return true;
}

module.exports = {
    checkDatabaseConnection,
};
