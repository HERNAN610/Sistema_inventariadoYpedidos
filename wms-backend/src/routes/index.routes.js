const express = require('express');
const healthController = require('../controllers/health.controller');
const authRoutes = require('./administracion/auth.routes');
const usersRoutes = require('./administracion/users.routes');
const almacenRoutes = require('./almacen/index.routes');

const router = express.Router();
router.get('/health', healthController.getHealth);
router.use('/auth', authRoutes);
router.use('/usuarios', usersRoutes);
router.use('/almacen', almacenRoutes);

module.exports = router;
