const pool = require('../../config/db');

async function listAll(executor = pool) {
    const [rows] = await executor.execute(
        `SELECT t.id,
                t.caja_id AS cajaId,
                c.numero_caja AS cajaNumero,
                c.nombre AS cajaNombre,
                t.usuario_apertura_id AS usuarioAperturaId,
                usuario_apertura.username AS usuarioApertura,
                t.fecha_apertura AS fechaApertura,
                t.usuario_cierre_id AS usuarioCierreId,
                usuario_cierre.username AS usuarioCierre,
                t.fecha_cierre AS fechaCierre,
                t.monto_inicial AS montoInicial,
                t.monto_final AS montoFinal,
                t.estado,
                t.observacion
         FROM turnos_caja t
         INNER JOIN cajas c ON c.id = t.caja_id
         INNER JOIN usuarios usuario_apertura
             ON usuario_apertura.id = t.usuario_apertura_id
         LEFT JOIN usuarios usuario_cierre
             ON usuario_cierre.id = t.usuario_cierre_id
         ORDER BY t.fecha_apertura DESC, t.id DESC`,
        [],
    );

    return rows;
}

module.exports = {
    listAll,
};
