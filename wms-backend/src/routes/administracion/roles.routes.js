const express = require('express');
const rolesController = require('../../controllers/administracion/roles/roles.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');

const router = express.Router();

// GET /api/roles - Listar roles registrados (permiso roles.listar)
router.get(
    '/',
    requireAuth,
    authorize('roles.listar'),
    rolesController.listRoles
);

// GET /api/roles/permisos - Matriz de permisos agrupada por rol (permiso roles.listar)
router.get(
    '/permisos',
    requireAuth,
    authorize('roles.listar'),
    rolesController.listPermissions
);

module.exports = router;
