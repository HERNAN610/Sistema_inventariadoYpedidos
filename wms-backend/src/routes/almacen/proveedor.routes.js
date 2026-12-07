const express = require('express');
const proveedorController = require('../../controllers/almacen/proveedor.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const {
    validateProviderQuery,
    validateProviderId,
    validateCreateProvider,
    validateUpdateProvider,
} = require('../../validators/almacen/proveedor.validator');

const router = express.Router();

router.get(
    '/',
    requireAuth,
    authorize('proveedores.listar'),
    validateProviderQuery,
    proveedorController.listProviders,
);

router.get(
    '/:id',
    requireAuth,
    authorize('proveedores.listar'),
    validateProviderId,
    proveedorController.getProviderById,
);

router.post(
    '/',
    requireAuth,
    authorize('proveedores.crear'),
    validateCreateProvider,
    proveedorController.createProvider,
);

router.put(
    '/:id',
    requireAuth,
    authorize('proveedores.editar'),
    validateProviderId,
    validateUpdateProvider,
    proveedorController.updateProvider,
);

router.patch(
    '/:id/desactivar',
    requireAuth,
    authorize('proveedores.anular'),
    validateProviderId,
    proveedorController.deactivateProvider,
);

router.patch(
    '/:id/reactivar',
    requireAuth,
    authorize('proveedores.anular'),
    validateProviderId,
    proveedorController.reactivateProvider,
);

module.exports = router;
