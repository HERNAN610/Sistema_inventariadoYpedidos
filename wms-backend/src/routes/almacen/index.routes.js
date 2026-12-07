const express = require('express');
const productoRoutes = require('./producto.routes');
const categoriaRoutes = require('./categoria.routes');
const proveedorRoutes = require('./proveedor.routes');

const router = express.Router();

router.use('/productos', productoRoutes);
router.use('/categorias', categoriaRoutes);
router.use('/proveedores', proveedorRoutes);

module.exports = router;
