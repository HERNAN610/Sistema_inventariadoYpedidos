const categoriaService = require('../../services/almacen/categoria.service');

async function listCategories(req, res, next) {
    try {
        const data = await categoriaService.listCategories(req.categoryQuery);
        return res.status(200).json({
            success: true,
            message: 'Categorías obtenidas correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function createCategory(req, res, next) {
    try {
        const data = await categoriaService.createCategory(req.categoryData);
        return res.status(201).json({
            success: true,
            message: 'Categoría creada correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function updateCategory(req, res, next) {
    try {
        const data = await categoriaService.updateCategory(
            req.categoryId,
            req.categoryData,
        );
        return res.status(200).json({
            success: true,
            message: 'Categoría actualizada correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function deactivateCategory(req, res, next) {
    try {
        const data = await categoriaService.deactivateCategory(req.categoryId);
        return res.status(200).json({
            success: true,
            message: 'Categoría desactivada correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function reactivateCategory(req, res, next) {
    try {
        const data = await categoriaService.reactivateCategory(req.categoryId);
        return res.status(200).json({
            success: true,
            message: 'Categoría reactivada correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listCategories,
    createCategory,
    updateCategory,
    deactivateCategory,
    reactivateCategory,
};
