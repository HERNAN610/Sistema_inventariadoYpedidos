const express = require('express');
const productoController = require('../../controllers/almacen/producto.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const {
    validateProductQuery,
    validateProductId,
    validateCreateProduct,
    validateUpdateProduct,
} = require('../../validators/almacen/producto.validator');

const router = express.Router();

router.get(
    '/',
    requireAuth,
    authorize('productos.listar'),
    validateProductQuery,
    productoController.listProducts,
);

router.get(
    '/:id',
    requireAuth,
    authorize('productos.listar'),
    validateProductId,
    productoController.getProductById,
);

router.post(
    '/',
    requireAuth,
    authorize('productos.crear'),
    validateCreateProduct,
    productoController.createProduct,
);

router.put(
    '/:id',
    requireAuth,
    authorize('productos.editar'),
    validateProductId,
    validateUpdateProduct,
    productoController.updateProduct,
);

router.patch(
    '/:id/desactivar',
    requireAuth,
    authorize('productos.anular'),
    validateProductId,
    productoController.deactivateProduct,
);

module.exports = router;
