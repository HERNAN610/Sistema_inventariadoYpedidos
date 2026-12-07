const dashboardService = require('../../../services/administracion/dashboard/dashboard.service');

async function getSummary(req, res, next) {
    try {
        const authenticatedUser = req.user;

        const summary = await dashboardService.getSummary({ authenticatedUser });

        return res.status(200).json({
            success: true,
            message: 'Panel obtenido correctamente.',
            data: summary,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    getSummary,
};
