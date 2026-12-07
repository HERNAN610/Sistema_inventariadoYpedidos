const rolesService = require('../../../services/administracion/roles/roles.service');

async function listRoles(req, res, next) {
    try {
        const authenticatedUser = req.user;

        const result = await rolesService.listRoles({ authenticatedUser });

        return res.status(200).json({
            success: true,
            message: 'Roles listados correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function listPermissions(req, res, next) {
    try {
        const authenticatedUser = req.user;

        const result = await rolesService.listPermissions({ authenticatedUser });

        return res.status(200).json({
            success: true,
            message: 'Permisos obtenidos correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listRoles,
    listPermissions,
};
