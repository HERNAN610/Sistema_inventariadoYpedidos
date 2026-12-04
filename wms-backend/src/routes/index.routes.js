const express = require('express');
const healthController = require('../controllers/health.controller');
const authRoutes = require('./administracion/auth.routes');
const ventaRoutes = require('./ventas/venta.routes');

const router = express.Router();
router.get('/health', healthController.getHealth);
router.use('/auth', authRoutes);
router.use('/ventas', ventaRoutes);

module.exports = router;
