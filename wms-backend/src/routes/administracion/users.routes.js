const express = require('express');
const usersController = require('../../controllers/administracion/users/users.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const {
    validateListUsersQuery,
    validateUserId,
    validateCreateUser,
    validateUpdateUser,
    validateUserEstado,
} = require('../../validators/administracion/users/users.validator');

const router = express.Router();

// GET /api/usuarios - Listar usuarios (ya existente)
router.get(
    '/',
    requireAuth,
    authorize('usuarios.listar'),
    validateListUsersQuery,
    usersController.listUsers
);

// POST /api/usuarios - Crear usuario
router.post(
    '/',
    requireAuth,
    authorize('usuarios.crear'),
    validateCreateUser,
    usersController.createUser
);

// GET /api/usuarios/:id - Obtener usuario por ID
router.get(
    '/:id',
    requireAuth,
    authorize('usuarios.listar'),
    validateUserId,
    usersController.getUserById
);

// PUT /api/usuarios/:id - Actualizar usuario
router.put(
    '/:id',
    requireAuth,
    authorize('usuarios.editar'),
    validateUserId,
    validateUpdateUser,
    usersController.updateUser
);

// PATCH /api/usuarios/:id/estado - Activar/desactivar usuario
router.patch(
    '/:id/estado',
    requireAuth,
    authorize('usuarios.desactivar'),
    validateUserId,
    validateUserEstado,
    usersController.setUserEstado
);

module.exports = router;