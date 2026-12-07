const express = require('express');
const ingresoController = require('../../controllers/almacen/ingreso.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const {
    validateIngresoQuery,
    validateIngresoId,
    validateCreateIngreso,
} = require('../../validators/almacen/ingreso.validator');

const router = express.Router();

router.get(
    '/',
    requireAuth,
    authorize('ingresos.listar'),
    validateIngresoQuery,
    ingresoController.listIngresos,
);

router.get(
    '/:id',
    requireAuth,
    authorize('ingresos.listar'),
    validateIngresoId,
    ingresoController.getIngresoById,
);

router.post(
    '/',
    requireAuth,
    authorize('ingresos.crear'),
    validateCreateIngreso,
    ingresoController.createIngreso,
);

router.patch(
    '/:id/anular',
    requireAuth,
    authorize('ingresos.anular'),
    validateIngresoId,
    ingresoController.anularIngreso,
);

module.exports = router;
