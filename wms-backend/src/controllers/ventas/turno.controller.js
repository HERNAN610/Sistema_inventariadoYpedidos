const turnoService = require('../../services/ventas/turno.service');

async function listTurnos(req, res) {
    const data = await turnoService.listTurnos();

    return res.status(200).json({
        success: true,
        message: 'Turnos de caja obtenidos.',
        data,
    });
}

module.exports = {
    listTurnos,
};
