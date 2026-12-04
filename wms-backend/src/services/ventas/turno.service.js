const turnoModel = require('../../models/ventas/turno.model');

async function listTurnos() {
    return turnoModel.listAll();
}

module.exports = {
    listTurnos,
};
