const pool = require('../../config/db');

const ALLOWED_SORT_FIELDS = ['id', 'accion', 'tabla_afectada', 'estado', 'fecha_auditoria'];
const ALLOWED_SORT_ORDERS = ['ASC', 'DESC'];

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

/**
 * Lista auditorías con búsqueda, filtros, paginación y ordenamiento.
 * Usa LEFT JOIN para contemplar registros cuyo usuario ya no exista.
 * @param {Object} params
 * @param {number} [params.page=1]
 * @param {number} [params.limit=10]
 * @param {string} [params.search] - Busca en accion, tabla_afectada, descripcion o username
 * @param {string} [params.accion] - Filtra por acción exacta
 * @param {string} [params.tablaAfectada] - Filtra por tabla afectada exacta
 * @param {string} [params.estado] - Filtra por estado (EXITOSO/FALLIDO)
 * @param {string} [params.dateFrom] - Fecha inicio (YYYY-MM-DD o ISO)
 * @param {string} [params.dateTo] - Fecha fin (YYYY-MM-DD o ISO)
 * @param {string} [params.sortBy='fecha_auditoria']
 * @param {string} [params.sortOrder='DESC']
 * @param {Object} [executor=pool]
 * @returns {Promise<{audits: Array, totalRecords: number}>}
 */
async function listAudits(params = {}, executor = pool) {
    const {
        page = 1,
        limit = 10,
        search,
        accion,
        tablaAfectada,
        estado,
        dateFrom,
        dateTo,
        sortBy = 'fecha_auditoria',
        sortOrder = 'DESC',
    } = params;

    const safeSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'fecha_auditoria';
    const safeSortOrder = ALLOWED_SORT_ORDERS.includes(String(sortOrder).toUpperCase())
        ? String(sortOrder).toUpperCase()
        : 'DESC';

    const offset = (page - 1) * limit;
    const whereClauses = [];
    const queryParams = [];

    if (search && typeof search === 'string' && search.trim().length > 0) {
        whereClauses.push('(a.accion LIKE ? OR a.tabla_afectada LIKE ? OR a.descripcion LIKE ? OR u.username LIKE ?)');
        const searchTerm = `%${search.trim()}%`;
        queryParams.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    if (accion && typeof accion === 'string' && accion.trim().length > 0) {
        whereClauses.push('a.accion = ?');
        queryParams.push(accion.trim());
    }

    if (tablaAfectada && typeof tablaAfectada === 'string' && tablaAfectada.trim().length > 0) {
        whereClauses.push('a.tabla_afectada = ?');
        queryParams.push(tablaAfectada.trim());
    }

    if (estado && typeof estado === 'string' && estado.trim().length > 0) {
        whereClauses.push('a.estado = ?');
        queryParams.push(estado.trim());
    }

    if (dateFrom && typeof dateFrom === 'string' && dateFrom.trim().length > 0) {
        whereClauses.push('DATE(a.fecha_auditoria) >= ?');
        queryParams.push(dateFrom.trim());
    }

    if (dateTo && typeof dateTo === 'string' && dateTo.trim().length > 0) {
        whereClauses.push('DATE(a.fecha_auditoria) <= ?');
        queryParams.push(dateTo.trim());
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const countSql = `
        SELECT COUNT(*) AS total
        FROM auditorias a
        LEFT JOIN usuarios u ON u.id = a.usuario_id
        ${whereSql}
    `;

    const [countRows] = await executor.execute(countSql, queryParams);
    const totalRecords = Number(countRows[0]?.total) || 0;

    const dataSql = `
        SELECT
            a.id,
            a.usuario_id AS usuarioId,
            u.username AS username,
            a.accion,
            a.tabla_afectada AS tablaAfectada,
            a.registro_id AS registroId,
            a.descripcion,
            a.datos_anteriores AS datosAnteriores,
            a.datos_nuevos AS datosNuevos,
            a.ip_origen AS ipOrigen,
            a.estado,
            a.fecha_auditoria AS fechaAuditoria
        FROM auditorias a
        LEFT JOIN usuarios u ON u.id = a.usuario_id
        ${whereSql}
        ORDER BY a.${safeSortBy} ${safeSortOrder}
        LIMIT ? OFFSET ?
    `;

    const dataParams = [...queryParams, limit, offset];
    const [dataRows] = await executor.execute(dataSql, dataParams);

    return {
        audits: dataRows,
        totalRecords,
    };
}

module.exports = {
    createAudit,
    listAudits,
};
