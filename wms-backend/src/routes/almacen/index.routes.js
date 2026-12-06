const express = require('express');
const productoRoutes = require('./producto.routes');

const router = express.Router();

router.use('/productos', productoRoutes);

module.exports = router;
