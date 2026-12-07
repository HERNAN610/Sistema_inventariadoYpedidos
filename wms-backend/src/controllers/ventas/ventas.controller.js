const ventasService = require('../../services/ventas/ventas.service');

async function createSale(req, res, next) {
    try {
        const authenticatedUser = req.user;
        const body = req.validatedBody;

        const result = await ventasService.createSale({ authenticatedUser, body });

        return res.status(201).json({
            success: true,
            message: 'Venta registrada correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function listSales(req, res, next) {
    try {
        const authenticatedUser = req.user;
        const filters = req.validatedQuery;

        const result = await ventasService.listSales({ authenticatedUser, filters });

        return res.status(200).json({
            success: true,
            message: 'Ventas listadas correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function getSaleById(req, res, next) {
    try {
        const authenticatedUser = req.user;
        const saleId = Number(req.params.id);

        const result = await ventasService.getSaleById({ authenticatedUser, saleId });

        return res.status(200).json({
            success: true,
            message: 'Venta obtenida correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function annulSale(req, res, next) {
    try {
        const authenticatedUser = req.user;
        const saleId = Number(req.params.id);

        const result = await ventasService.annulSale({ authenticatedUser, saleId });

        return res.status(200).json({
            success: true,
            message: 'Venta anulada correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    createSale,
    listSales,
    getSaleById,
    annulSale,
};
