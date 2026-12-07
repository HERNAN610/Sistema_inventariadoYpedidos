const healthModel = require('../models/health.model');

async function getHealthStatus() {
    try {
        await healthModel.checkDatabaseConnection();
        return {
            status: 'ok',
            database: 'connected',
            httpStatus: 200,
        };
    } catch (error) {
        return {
            status: 'degraded',
            database: 'disconnected',
            httpStatus: 503,
        };
    }
}

module.exports = {
    getHealthStatus,
};
