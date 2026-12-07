const ingresoService = require('../../services/almacen/ingreso.service');

async function listIngresos(req, res, next) {
    try {
        const data = await ingresoService.listIngresos(req.ingresoQuery);
        return res.status(200).json({
            success: true,
            message: 'Ingresos obtenidos correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function getIngresoById(req, res, next) {
    try {
        const data = await ingresoService.getIngresoById(req.ingresoId);
        return res.status(200).json({
            success: true,
            message: 'Ingreso obtenido correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function createIngreso(req, res, next) {
    try {
        const data = await ingresoService.createIngreso(req.ingresoData, req.user.id);
        return res.status(201).json({
            success: true,
            message: 'Ingreso registrado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function anularIngreso(req, res, next) {
    try {
        const data = await ingresoService.anularIngreso(req.ingresoId, req.user.id);
        return res.status(200).json({
            success: true,
            message: 'Ingreso anulado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listIngresos,
    getIngresoById,
    createIngreso,
    anularIngreso,
};
