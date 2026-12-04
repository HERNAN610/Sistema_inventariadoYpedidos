const express = require('express');
const ventaController = require('../../controllers/ventas/venta.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const { validateCreateSale } = require('../../validators/ventas/venta.validator');

const router = express.Router();

router.post(
    '/',
    requireAuth,
    authorize('ventas.crear'),
    validateCreateSale,
    ventaController.createSale,
);

module.exports = router;
