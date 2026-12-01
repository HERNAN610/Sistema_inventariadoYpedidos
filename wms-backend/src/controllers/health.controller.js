const healthService = require('../services/health.service');

async function getHealth(req, res) {
    const health = await healthService.getHealthStatus();

    return res.status(health.httpStatus).json({
        status: health.status,
        database: health.database,
    });
}

module.exports = {
    getHealth,
};
