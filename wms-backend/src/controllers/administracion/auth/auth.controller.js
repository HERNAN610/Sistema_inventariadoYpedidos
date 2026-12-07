const authService = require('../../../services/administracion/auth/auth.service');
const { PERMISSIONS } = require('../../../config/permissions');

/**
 * Calcula los permisos ordenados asignados a un rol desde la matriz central.
 * @param {string} role Rol vigente del usuario autenticado.
 * @returns {string[]} Lista ordenada de permisos.
 */
function getPermissionsForRole(role) {
    return Object.entries(PERMISSIONS)
        .filter(([, allowedRoles]) => (
            Array.isArray(allowedRoles) && allowedRoles.includes(role)
        ))
        .map(([permission]) => permission)
        .sort();
}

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
    const permissions = getPermissionsForRole(role);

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
