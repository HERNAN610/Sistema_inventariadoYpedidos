const express = require('express');
const ventasController = require('../../controllers/ventas/ventas.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const {
    validateCreateSale,
    validateListSalesQuery,
    validateSaleId,
} = require('../../validators/ventas/ventas.validator');

const router = express.Router();

// POST /api/ventas - Registrar venta (permiso ventas.crear)
router.post(
    '/',
    requireAuth,
    authorize('ventas.crear'),
    validateCreateSale,
    ventasController.createSale
);

// GET /api/ventas - Listar ventas (permiso ventas.listar)
router.get(
    '/',
    requireAuth,
    authorize('ventas.listar'),
    validateListSalesQuery,
    ventasController.listSales
);

// GET /api/ventas/:id - Detalle de una venta (permiso ventas.listar)
router.get(
    '/:id',
    requireAuth,
    authorize('ventas.listar'),
    validateSaleId,
    ventasController.getSaleById
);

// PATCH /api/ventas/:id/anular - Anular venta (permiso ventas.anular)
router.patch(
    '/:id/anular',
    requireAuth,
    authorize('ventas.anular'),
    validateSaleId,
    ventasController.annulSale
);

module.exports = router;
