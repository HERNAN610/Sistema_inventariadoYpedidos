const pool = require('../../config/db');

const SELECT_MOVEMENTS = `SELECT m.id, m.turno_caja_id, m.usuario_id, m.pago_venta_id,
                                 m.tipo, m.concepto, m.descripcion, m.monto,
                                 m.fecha_movimiento
                          FROM movimientos_caja m
                          INNER JOIN turnos_caja t ON t.id = m.turno_caja_id`;

function buildFilters(filters = {}) {
    const conditions = [];
    const parameters = [];

    if (filters.turnoId !== undefined) {
        conditions.push('t.id = ?');
        parameters.push(filters.turnoId);
    }

    if (filters.cajaId !== undefined) {
        conditions.push('t.caja_id = ?');
        parameters.push(filters.cajaId);
    }

    if (filters.desde !== undefined) {
        conditions.push('m.fecha_movimiento >= ?');
        parameters.push(filters.desde);
    }

    if (filters.hasta !== undefined) {
        conditions.push('m.fecha_movimiento <= ?');
        parameters.push(filters.hasta);
    }

    return { conditions, parameters };
}

async function listAll(filters = {}, executor = pool) {
    const { conditions, parameters } = buildFilters(filters);
    const where = conditions.length > 0
        ? ` WHERE ${conditions.join(' AND ')}`
        : '';
    const [rows] = await executor.execute(
        `${SELECT_MOVEMENTS}${where} ORDER BY m.fecha_movimiento DESC, m.id DESC`,
        parameters,
    );

    return rows;
}

async function listForTurnOwner(userId, filters = {}, executor = pool) {
    const { conditions, parameters } = buildFilters(filters);
    conditions.unshift('t.usuario_apertura_id = ?', 'm.usuario_id = ?');
    parameters.unshift(userId, userId);

    const [rows] = await executor.execute(
        `${SELECT_MOVEMENTS} WHERE ${conditions.join(' AND ')}
         ORDER BY m.fecha_movimiento DESC, m.id DESC`,
        parameters,
    );

    return rows;
}

module.exports = {
    listAll,
    listForTurnOwner,
};
