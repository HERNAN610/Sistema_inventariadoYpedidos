
const express = require('express');
const healthController = require('../controllers/health.controller');
const authRoutes = require('./administracion/auth.routes');
const usersRoutes = require('./administracion/users.routes');
const dashboardRoutes = require('./administracion/dashboard.routes');
const auditRoutes = require('./administracion/audit.routes');
const reportesRoutes = require('./administracion/reportes.routes');
const rolesRoutes = require('./administracion/roles.routes');
const ventasRoutes = require('./ventas/ventas.routes');
const almacenRoutes = require('./almacen/index.routes');

const router = express.Router();

router.get('/health', healthController.getHealth);
router.use('/auth', authRoutes);
router.use('/usuarios', usersRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/auditorias', auditRoutes);
router.use('/reportes', reportesRoutes);
router.use('/roles', rolesRoutes);
router.use('/ventas', ventasRoutes);
router.use('/almacen', almacenRoutes);

module.exports = router;
