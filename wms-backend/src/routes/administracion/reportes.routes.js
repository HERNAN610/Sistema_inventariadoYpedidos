const express = require('express');
const reportesController = require('../../controllers/administracion/reportes/reportes.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const {
    validateSalesReportQuery,
    validateTopProductsReportQuery,
    validateStockReportQuery,
    validatePurchasesReportQuery,
    validateCashReportQuery,
} = require('../../validators/administracion/reportes/reportes.validator');

const router = express.Router();

// GET /api/reportes/ventas - Ventas por rango de fechas (permiso reportes.ver)
router.get(
    '/ventas',
    requireAuth,
    authorize('reportes.ver'),
    validateSalesReportQuery,
    reportesController.getSalesReport
);

// GET /api/reportes/productos-mas-vendidos - Top productos (permiso reportes.ver)
router.get(
    '/productos-mas-vendidos',
    requireAuth,
    authorize('reportes.ver'),
    validateTopProductsReportQuery,
    reportesController.getTopProductsReport
);

// GET /api/reportes/inventario/stock-bajo - Stock bajo (permiso reportes.ver)
router.get(
    '/inventario/stock-bajo',
    requireAuth,
    authorize('reportes.ver'),
    validateStockReportQuery,
    reportesController.getLowStockReport
);

// GET /api/reportes/compras - Compras por proveedor (permiso reportes.compras.ver)
router.get(
    '/compras',
    requireAuth,
    authorize('reportes.compras.ver'),
    validatePurchasesReportQuery,
    reportesController.getPurchasesReport
);

// GET /api/reportes/caja/movimientos - Movimientos de caja (permiso reportes.caja.ver)
router.get(
    '/caja/movimientos',
    requireAuth,
    authorize('reportes.caja.ver'),
    validateCashReportQuery,
    reportesController.getCashMovementsReport
);

module.exports = router;
