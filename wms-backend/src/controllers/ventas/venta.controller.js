const ventaService = require('../../services/ventas/venta.service');

async function listActivePaymentMethods(req, res) {
    const data = await ventaService.listActivePaymentMethods();

    return res.status(200).json({
        success: true,
        message: 'Métodos de pago obtenidos.',
        data,
    });
}

async function listSales(req, res) {
    const data = await ventaService.listSales();

    return res.status(200).json({
        success: true,
        message: 'Ventas obtenidas.',
        data,
    });
}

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
    listActivePaymentMethods,
    listSales,
    createSale,
};
