const rolesModel = require('../../../models/administracion/roles/roles.model');
const { PERMISSIONS, ROLES } = require('../../../config/permissions');

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function getConfiguredRoles(permissionName, permissionMap = PERMISSIONS) {
    const configuredRoles = permissionMap
        && Object.prototype.hasOwnProperty.call(permissionMap, permissionName)
        ? permissionMap[permissionName]
        : null;

    const knownRoles = new Set(Object.values(ROLES));

    if (!Array.isArray(configuredRoles)
        || configuredRoles.length === 0
        || new Set(configuredRoles).size !== configuredRoles.length
        || configuredRoles.some((role) => !knownRoles.has(role))) {
        throw createError(`La configuracion de permisos para ${permissionName} no es valida.`, 500);
    }

    return configuredRoles;
}

function getAllowedRolesForPermission(permissionName) {
    return getConfiguredRoles(permissionName);
}

/**
 * Verifica sesión y permiso antes de ejecutar la consulta.
 */
function authorizeUser(authenticatedUser, permissionName) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission(permissionName);
    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para consultar roles.', 403);
    }
}

/**
 * Lista los roles registrados en la base de datos.
 */
async function listRoles({ authenticatedUser } = {}) {
    authorizeUser(authenticatedUser, 'roles.listar');
    const roles = await rolesModel.listRoles();
    return { roles };
}

/**
 * Consulta la matriz de permisos agrupada por rol.
 * Los permisos provienen de `config/permissions.js` (fuente real en código).
 */
async function listPermissions({ authenticatedUser } = {}) {
    authorizeUser(authenticatedUser, 'roles.listar');

    const roleNames = Object.values(ROLES);

    const byRole = roleNames.map((role) => ({
        role,
        permissions: Object.entries(PERMISSIONS)
            .filter(([, allowedRoles]) => (
                Array.isArray(allowedRoles) && allowedRoles.includes(role)
            ))
            .map(([permission]) => permission)
            .sort(),
    }));

    const availablePermissions = Object.keys(PERMISSIONS).sort();

    return {
        permissions: availablePermissions,
        byRole,
    };
}

module.exports = {
    listRoles,
    listPermissions,
    getConfiguredRoles,
    getAllowedRolesForPermission,
};
