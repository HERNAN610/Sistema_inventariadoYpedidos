const express = require('express');
const ventaController = require('../../controllers/ventas/venta.controller');
const cashMovementsController = require('../../controllers/ventas/cash-movements.controller');
const turnoController = require('../../controllers/ventas/turno.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const { validateCreateSale } = require('../../validators/ventas/venta.validator');
const cajaRoutes = require('./caja.routes');

const router = express.Router();

router.use('/cajas', cajaRoutes);

router.get(
    '/turnos',
    requireAuth,
    authorize('turnos.listar'),
    turnoController.listTurnos,
);

router.get(
    '/movimientos-caja',
    requireAuth,
    authorize('movimientos_caja.listar'),
    cashMovementsController.listMovements,
);

router.get(
    '/metodos-pago',
    requireAuth,
    authorize('metodos_pago.listar'),
    ventaController.listActivePaymentMethods,
);

router.get(
    '/',
    requireAuth,
    authorize('ventas.listar'),
    ventaController.listSales,
);

router.post(
    '/',
    requireAuth,
    authorize('ventas.crear'),
    validateCreateSale,
    ventaController.createSale,
);

module.exports = router;
