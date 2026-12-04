const ventaService = require('../../services/ventas/venta.service');

async function createSale(req, res) {
    const data = await ventaService.createSale({
        authenticatedUser: req.user,
        detalles: req.body.detalles,
        metodoPagoId: req.body.metodoPagoId,
    });

    return res.status(201).json({
        success: true,
        message: 'Venta registrada.',
        data,
    });
}

module.exports = {
    createSale,
};
