const reportesService = require('../../../services/administracion/reportes/reportes.service');

async function getSalesReport(req, res, next) {
    try {
        const filters = req.validatedQuery;
        const authenticatedUser = req.user;

        const result = await reportesService.getSalesReport({ authenticatedUser, filters });

        return res.status(200).json({
            success: true,
            message: 'Reporte de ventas generado correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function getTopProductsReport(req, res, next) {
    try {
        const filters = req.validatedQuery;
        const authenticatedUser = req.user;

        const result = await reportesService.getTopProductsReport({ authenticatedUser, filters });

        return res.status(200).json({
            success: true,
            message: 'Reporte de productos más vendidos generado correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function getLowStockReport(req, res, next) {
    try {
        const filters = req.validatedQuery;
        const authenticatedUser = req.user;

        const result = await reportesService.getLowStockReport({ authenticatedUser, filters });

        return res.status(200).json({
            success: true,
            message: 'Reporte de stock bajo generado correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function getPurchasesReport(req, res, next) {
    try {
        const filters = req.validatedQuery;
        const authenticatedUser = req.user;

        const result = await reportesService.getPurchasesReport({ authenticatedUser, filters });

        return res.status(200).json({
            success: true,
            message: 'Reporte de compras generado correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function getCashMovementsReport(req, res, next) {
    try {
        const filters = req.validatedQuery;
        const authenticatedUser = req.user;

        const result = await reportesService.getCashMovementsReport({ authenticatedUser, filters });

        return res.status(200).json({
            success: true,
            message: 'Reporte de movimientos de caja generado correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    getSalesReport,
    getTopProductsReport,
    getLowStockReport,
    getPurchasesReport,
    getCashMovementsReport,
};
