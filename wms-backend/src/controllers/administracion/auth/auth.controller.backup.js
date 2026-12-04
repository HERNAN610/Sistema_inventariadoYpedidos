
const authService = require('../../../services/administracion/auth/auth.service');
const { PERMISSIONS } = require('../../../config/permissions');

async function login(req, res) {
    const data = await authService.login(req.body);

    return res.status(200).json({
        success: true,
        message: 'Inicio de sesión correcto.',
        data,
    });
}

function getCurrentUser(req, res) {
    const { id, username, role } = req.user;

    // Obtener los permisos correspondientes al rol actual.
    const permissions = Object.entries(PERMISSIONS)
        .filter(([, allowedRoles]) =>
            Array.isArray(allowedRoles) && allowedRoles.includes(role)
        )
        .map(([permission]) => permission)
        .sort();

    return res.status(200).json({
        success: true,
        message: 'Usuario autenticado.',
        data: {
            user: { id, username, role },
            permissions,
        },
    });
}

module.exports = {
    login,
    getCurrentUser,
};
