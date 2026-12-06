const productoService = require('../../services/almacen/producto.service');

function actorFromRequest(req) {
    return {
        id: req.user.id,
        ip: req.ip,
    };
}

async function listProducts(req, res) {
    const data = await productoService.listProducts(req.productQuery);
    return res.status(200).json({
        success: true,
        message: 'Listado de productos obtenido correctamente.',
        data,
    });
}

async function getProduct(req, res) {
    const product = await productoService.getProduct(req.params.id);
    return res.status(200).json({
        success: true,
        message: 'Producto obtenido correctamente.',
        data: { product },
    });
}

async function createProduct(req, res) {
    const product = await productoService.createProduct(req.body, actorFromRequest(req));
    return res.status(201).json({
        success: true,
        message: 'Producto creado correctamente.',
        data: { product },
    });
}

async function updateProduct(req, res) {
    const product = await productoService.updateProduct(
        req.params.id,
        req.body,
        actorFromRequest(req),
    );
    return res.status(200).json({
        success: true,
        message: 'Producto actualizado correctamente.',
        data: { product },
    });
}

async function anularProduct(req, res) {
    const product = await productoService.setProductActive(
        req.params.id,
        false,
        actorFromRequest(req),
    );
    return res.status(200).json({
        success: true,
        message: 'Producto anulado correctamente.',
        data: { product },
    });
}

async function reactivarProduct(req, res) {
    const product = await productoService.setProductActive(
        req.params.id,
        true,
        actorFromRequest(req),
    );
    return res.status(200).json({
        success: true,
        message: 'Producto reactivado correctamente.',
        data: { product },
    });
}

module.exports = {
    listProducts,
    getProduct,
    createProduct,
    updateProduct,
    anularProduct,
    reactivarProduct,
};
