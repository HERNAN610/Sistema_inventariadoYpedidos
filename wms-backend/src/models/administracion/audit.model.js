const pool = require('../../config/db');

async function createAudit(record, executor = pool) {
    const [result] = await executor.execute(
        `INSERT INTO auditorias
            (usuario_id, accion, tabla_afectada, registro_id, descripcion,
             datos_anteriores, datos_nuevos, ip_origen, estado)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            record.usuarioId,
            record.accion,
            record.tablaAfectada,
            record.registroId,
            record.descripcion,
            record.datosAnteriores === null
                ? null
                : JSON.stringify(record.datosAnteriores),
            record.datosNuevos === null
                ? null
                : JSON.stringify(record.datosNuevos),
            record.ipOrigen,
            record.estado,
        ],
    );

    return result.insertId;
}

module.exports = {
    createAudit,
};
