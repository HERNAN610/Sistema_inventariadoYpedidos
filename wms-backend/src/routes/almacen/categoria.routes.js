const express = require('express');
const categoriaController = require('../../controllers/almacen/categoria.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const {
    validateCategoryQuery,
    validateCategoryId,
    validateCreateCategory,
    validateUpdateCategory,
} = require('../../validators/almacen/categoria.validator');

const router = express.Router();

router.get(
    '/',
    requireAuth,
    authorize('categorias.listar'),
    validateCategoryQuery,
    categoriaController.listCategories,
);

router.post(
    '/',
    requireAuth,
    authorize('categorias.crear'),
    validateCreateCategory,
    categoriaController.createCategory,
);

router.put(
    '/:id',
    requireAuth,
    authorize('categorias.editar'),
    validateCategoryId,
    validateUpdateCategory,
    categoriaController.updateCategory,
);

router.patch(
    '/:id/anular',
    requireAuth,
    authorize('categorias.anular'),
    validateCategoryId,
    categoriaController.deactivateCategory,
);

router.patch(
    '/:id/reactivar',
    requireAuth,
    authorize('categorias.anular'),
    validateCategoryId,
    categoriaController.reactivateCategory,
);

module.exports = router;
