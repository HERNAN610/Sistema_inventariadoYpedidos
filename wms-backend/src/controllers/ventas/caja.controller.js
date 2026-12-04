const cajaService = require('../../services/ventas/caja.service');

async function listCajas(req, res) {
    const data = await cajaService.listCajas();

    return res.status(200).json({
        success: true,
        message: 'Cajas obtenidas.',
        data,
    });
}

module.exports = {
    listCajas,
};
