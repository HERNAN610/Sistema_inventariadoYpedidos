const productoService = require('../../services/almacen/producto.service');

async function listProducts(req, res) {
    const data = await productoService.listProducts(req.productQuery);

    return res.status(200).json({
        success: true,
        message: 'Productos obtenidos correctamente.',
        data,
    });
}

module.exports = { listProducts };
