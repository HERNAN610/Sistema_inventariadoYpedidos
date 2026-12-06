const express = require('express');
const productoController = require('../../controllers/almacen/producto.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const { validateIdParam } = require('../../validators/common/validateId');
const {
    validateProductBody,
    validateProductList,
} = require('../../validators/almacen/producto.validator');

const router = express.Router();

router.get(
    '/',
    requireAuth,
    authorize('productos.listar'),
    validateProductList,
    productoController.listProducts,
);
router.get(
    '/:id',
    requireAuth,
    authorize('productos.listar'),
    validateIdParam('id'),
    productoController.getProduct,
);
router.post(
    '/',
    requireAuth,
    authorize('productos.crear'),
    validateProductBody,
    productoController.createProduct,
);
router.put(
    '/:id',
    requireAuth,
    authorize('productos.editar'),
    validateIdParam('id'),
    validateProductBody,
    productoController.updateProduct,
);
router.patch(
    '/:id/anular',
    requireAuth,
    authorize('productos.anular'),
    validateIdParam('id'),
    productoController.anularProduct,
);
router.patch(
    '/:id/reactivar',
    requireAuth,
    authorize('productos.anular'),
    validateIdParam('id'),
    productoController.reactivarProduct,
);

module.exports = router;
