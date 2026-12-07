const auditService = require('../../../services/administracion/audit.service');

async function listAudits(req, res, next) {
    try {
        const filters = req.validatedQuery;
        const authenticatedUser = req.user;

        const result = await auditService.listAudits({ authenticatedUser, filters });

        return res.status(200).json({
            success: true,
            message: 'Auditorías listadas correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listAudits,
};
