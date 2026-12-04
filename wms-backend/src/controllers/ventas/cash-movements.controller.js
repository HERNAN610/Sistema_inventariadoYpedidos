const cashMovementsService = require('../../services/ventas/cash-movements.service');

async function listMovements(req, res) {
    const data = await cashMovementsService.listMovements({
        authenticatedUser: req.user,
        filters: req.query,
    });

    return res.status(200).json({
        success: true,
        message: 'Movimientos de caja obtenidos.',
        data,
    });
}

module.exports = {
    listMovements,
};
