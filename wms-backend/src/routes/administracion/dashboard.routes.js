const express = require('express');
const dashboardController = require('../../controllers/administracion/dashboard/dashboard.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');

const router = express.Router();

// GET /api/dashboard - Resumen de indicadores del panel
router.get(
    '/',
    requireAuth,
    authorize('dashboard.ver'),
    dashboardController.getSummary
);

module.exports = router;
