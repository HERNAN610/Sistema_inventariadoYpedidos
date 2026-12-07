const healthService = require('../services/health.service');

async function getHealth(req, res) {
    const health = await healthService.getHealthStatus();

    return res.status(health.httpStatus).json({
        success: health.httpStatus === 200,
        message: health.httpStatus === 200
            ? 'API y MySQL disponibles.'
            : 'API disponible, pero MySQL no está disponible.',
        status: health.status,
        database: health.database,
        data: {
            status: health.status,
            database: health.database,
        },
        errors: [],
    });
}

module.exports = {
    getHealth,
};
