const productoService = require('../../services/almacen/producto.service');

async function listProducts(req, res, next) {
    try {
        const data = await productoService.listProducts(req.productQuery);
        return res.status(200).json({
            success: true,
            message: 'Productos obtenidos correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function getProductById(req, res, next) {
    try {
        const data = await productoService.getProductById(req.productId);
        return res.status(200).json({
            success: true,
            message: 'Producto obtenido correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function createProduct(req, res, next) {
    try {
        const data = await productoService.createProduct(req.productData);
        return res.status(201).json({
            success: true,
            message: 'Producto creado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function updateProduct(req, res, next) {
    try {
        const data = await productoService.updateProduct(
            req.productId,
            req.productData,
        );
        return res.status(200).json({
            success: true,
            message: 'Producto actualizado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function deactivateProduct(req, res, next) {
    try {
        const data = await productoService.deactivateProduct(req.productId);
        return res.status(200).json({
            success: true,
            message: 'Producto desactivado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listProducts,
    getProductById,
    createProduct,
    updateProduct,
    deactivateProduct,
};
