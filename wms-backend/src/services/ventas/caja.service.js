const cajaModel = require('../../models/ventas/caja.model');

async function listCajas() {
    return cajaModel.listAll();
}

module.exports = {
    listCajas,
};
