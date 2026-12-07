const bcrypt = require('bcrypt');
const usersModel = require('../../../models/administracion/users/users.model');
const { PERMISSIONS, ROLES } = require('../../../config/permissions');

const BCRYPT_ROUNDS = 10;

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
 * Lista usuarios con paginacion, busqueda, filtros y ordenamiento.
 */
async function listUsers({ authenticatedUser, filters } = {}) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission('usuarios.listar');

    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para listar usuarios.', 403);
    }

    const { users, totalRecords } = await usersModel.listUsers(filters);

    const { page = 1, limit = 10 } = filters;
    const totalPages = Math.ceil(totalRecords / limit) || 1;

    return {
        users,
        pagination: {
            page,
            limit,
            totalRecords,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
        },
        filters: {
            search: filters.search,
            role: filters.role,
            active: filters.active !== undefined
                ? (filters.active === true || filters.active === 'true' || filters.active === '1')
                : undefined,
            dateFrom: filters.dateFrom,
            dateTo: filters.dateTo,
            sortBy: filters.sortBy,
            sortOrder: filters.sortOrder,
        },
    };
}

/**
 * Crea un nuevo usuario.
 */
async function createUser({ authenticatedUser, userData } = {}) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission('usuarios.crear');

    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para crear usuarios.', 403);
    }

    const { username, email, password, roleId, active } = userData;

    // Verificar que el rol existe
    const roleExists = await usersModel.roleExists(roleId);
    if (!roleExists) {
        throw createError('El rol especificado no existe.', 400);
    }

    // Verificar unicidad de username y email
    const { usernameExists, emailExists } = await usersModel.checkUniqueConstraints(username, email);
    if (usernameExists) {
        throw createError('El username ya existe.', 409);
    }
    if (emailExists) {
        throw createError('El email ya existe.', 409);
    }

    // Hashear la contraseña
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Crear el usuario
    const userId = await usersModel.createUser({
        username,
        email,
        passwordHash,
        roleId,
        active,
    });

    // Obtener el usuario creado (sin password_hash)
    const user = await usersModel.getUserById(userId);

    return user;
}

/**
 * Obtiene un usuario por ID.
 */
async function getUserById({ authenticatedUser, userId } = {}) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission('usuarios.listar');

    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para ver usuarios.', 403);
    }

    if (!Number.isSafeInteger(userId) || userId < 1) {
        throw createError('ID de usuario inválido.', 400);
    }

    const user = await usersModel.getUserById(userId);

    if (!user) {
        throw createError('Usuario no encontrado.', 404);
    }

    return user;
}

/**
 * Actualiza un usuario existente.
 */
async function updateUser({ authenticatedUser, userId, userData } = {}) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission('usuarios.editar');

    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para editar usuarios.', 403);
    }

    if (!Number.isSafeInteger(userId) || userId < 1) {
        throw createError('ID de usuario inválido.', 400);
    }

    // Verificar que el usuario existe
    const existingUser = await usersModel.getUserById(userId);
    if (!existingUser) {
        throw createError('Usuario no encontrado.', 404);
    }

    const { username, email, roleId, active } = userData;

    // Verificar unicidad si se está cambiando username o email
    if (username !== undefined && username !== existingUser.username) {
        const { usernameExists } = await usersModel.checkUniqueConstraints(username, email || existingUser.email, userId);
        if (usernameExists) {
            throw createError('El username ya existe.', 409);
        }
    }

    if (email !== undefined && email !== existingUser.email) {
        const { emailExists } = await usersModel.checkUniqueConstraints(username || existingUser.username, email, userId);
        if (emailExists) {
            throw createError('El email ya existe.', 409);
        }
    }

    // Verificar que el rol existe si se está cambiando
    if (roleId !== undefined) {
        const roleExists = await usersModel.roleExists(roleId);
        if (!roleExists) {
            throw createError('El rol especificado no existe.', 400);
        }
    }

    // Actualizar usuario (el modelo no permite actualizar password_hash)
    const updated = await usersModel.updateUser(userId, {
        username,
        email,
        roleId,
        active,
    });

    if (!updated) {
        throw createError('No se pudo actualizar el usuario.', 500);
    }

    // Obtener el usuario actualizado
    const user = await usersModel.getUserById(userId);

    return user;
}

/**
 * Cambia el estado activo/inactivo de un usuario.
 */
async function setUserEstado({ authenticatedUser, userId, active } = {}) {
    if (!authenticatedUser
        || !Number.isSafeInteger(authenticatedUser.id)
        || typeof authenticatedUser.role !== 'string') {
        throw createError('Se requiere autenticacion.', 401);
    }

    const allowedRoles = getAllowedRolesForPermission('usuarios.desactivar');

    if (!allowedRoles.includes(authenticatedUser.role)) {
        throw createError('No tiene permisos para cambiar el estado de usuarios.', 403);
    }

    if (!Number.isSafeInteger(userId) || userId < 1) {
        throw createError('ID de usuario inválido.', 400);
    }

    // Verificar que el usuario existe
    const existingUser = await usersModel.getUserById(userId);
    if (!existingUser) {
        throw createError('Usuario no encontrado.', 404);
    }

    // Cambiar estado (soft delete - no elimina físicamente)
    const updated = await usersModel.setUserActive(userId, active);

    if (!updated) {
        throw createError('No se pudo cambiar el estado del usuario.', 500);
    }

    // Obtener el usuario actualizado
    const user = await usersModel.getUserById(userId);

    return user;
}


module.exports = {
    listUsers,
    createUser,
    getUserById,
    updateUser,
    setUserEstado,
    getConfiguredRoles,
    getAllowedRolesForPermission,
};