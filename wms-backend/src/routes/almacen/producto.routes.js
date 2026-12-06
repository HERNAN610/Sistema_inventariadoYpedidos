const express = require('express');
const productoController = require('../../controllers/almacen/producto.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const { validateProductQuery } = require('../../validators/almacen/producto.validator');

const router = express.Router();

router.get(
    '/',
    requireAuth,
    authorize('productos.listar'),
    validateProductQuery,
    productoController.listProducts,
);

module.exports = router;
