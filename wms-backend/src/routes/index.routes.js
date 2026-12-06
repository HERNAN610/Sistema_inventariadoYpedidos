const express = require('express');
const healthController = require('../controllers/health.controller');
const authRoutes = require('./administracion/auth.routes');
const productoRoutes = require('./almacen/producto.routes');

const router = express.Router();
router.get('/health', healthController.getHealth);
router.use('/auth', authRoutes);
router.use('/productos', productoRoutes);

module.exports = router;
