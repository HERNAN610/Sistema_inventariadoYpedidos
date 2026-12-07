const {
    isValidDate,
    isValidSearchTerm,
    parsePagination,
    isRequiredString,
    isOptionalString,
} = require('../../../validators/common/rules');

const ALLOWED_ROLES = new Set([
    'ADMINISTRADOR',
    'SUPERVISOR',
    'ALMACENERO',
    'CAJERO',
    'AUDITOR',
    'ENCARGADO_COMPRAS',
    'GERENTE',
    'ASISTENTE',
    'RESPONSABLE_CAJA',
    'CONSULTOR',
]);

const ALLOWED_SORT_FIELDS = new Set(['id', 'username', 'email', 'created_at', 'updated_at']);
const ALLOWED_SORT_ORDERS = new Set(['ASC', 'DESC']);
const ALLOWED_LIMITS = new Set([10, 20, 50, 100]);

function validateListUsersQuery(req, res, next) {
    try {
        const query = req.query || {};
        const errors = [];

        // Validar paginación
        const page = query.page === undefined ? 1 : Number(query.page);
        const limit = query.limit === undefined ? 10 : Number(query.limit);

        if (!Number.isSafeInteger(page) || page < 1) {
            errors.push({ field: 'page', message: 'Debe ser un entero positivo.' });
        }

        if (!Number.isSafeInteger(limit) || !ALLOWED_LIMITS.has(limit)) {
            errors.push({
                field: 'limit',
                message: `Debe ser uno de los siguientes valores: ${Array.from(ALLOWED_LIMITS).join(', ')}.`,
            });
        }

        // Validar búsqueda
        if (Object.prototype.hasOwnProperty.call(query, 'search') && query.search !== undefined) {
            const search = query.search;
            if (typeof search !== 'string' || !isValidSearchTerm(search, 100)) {
                errors.push({
                    field: 'search',
                    message: 'El término de búsqueda debe ser una cadena válida (máx. 100 caracteres).',
                });
            }
        }

        // Validar rol
        if (Object.prototype.hasOwnProperty.call(query, 'role') && query.role !== undefined) {
            const role = query.role;
            if (typeof role !== 'string' || role.trim().length === 0 || !ALLOWED_ROLES.has(role.trim())) {
                errors.push({
                    field: 'role',
                    message: `El rol debe ser uno de: ${Array.from(ALLOWED_ROLES).join(', ')}.`,
                });
            }
        }

        // Validar estado activo
        if (Object.prototype.hasOwnProperty.call(query, 'active') && query.active !== undefined && query.active !== '') {
            const active = query.active;
            const activeStr = String(active).toLowerCase();
            if (!['true', 'false', '1', '0'].includes(activeStr)) {
                errors.push({
                    field: 'active',
                    message: 'El estado debe ser true/false o 1/0.',
                });
            }
        }

        // Validar rango de fechas
        if (Object.prototype.hasOwnProperty.call(query, 'dateFrom') && query.dateFrom !== undefined) {
            const dateFrom = query.dateFrom;
            if (typeof dateFrom !== 'string' || !isValidDate(dateFrom)) {
                errors.push({
                    field: 'dateFrom',
                    message: 'La fecha de inicio debe tener formato YYYY-MM-DD o ISO 8601.',
                });
            }
        }

        if (Object.prototype.hasOwnProperty.call(query, 'dateTo') && query.dateTo !== undefined) {
            const dateTo = query.dateTo;
            if (typeof dateTo !== 'string' || !isValidDate(dateTo)) {
                errors.push({
                    field: 'dateTo',
                    message: 'La fecha de fin debe tener formato YYYY-MM-DD o ISO 8601.',
                });
            }
        }

        // Validar coherencia de rango de fechas
        if (query.dateFrom && query.dateTo) {
            const fromDate = new Date(query.dateFrom);
            const toDate = new Date(query.dateTo);
            if (fromDate > toDate) {
                errors.push({
                    field: 'dateRange',
                    message: 'La fecha de inicio no puede ser posterior a la fecha de fin.',
                });
            }
        }

        // Validar ordenamiento
        if (Object.prototype.hasOwnProperty.call(query, 'sortBy') && query.sortBy !== undefined) {
            const sortBy = query.sortBy;
            if (typeof sortBy !== 'string' || !ALLOWED_SORT_FIELDS.has(sortBy)) {
                errors.push({
                    field: 'sortBy',
                    message: `El campo de ordenamiento debe ser uno de: ${Array.from(ALLOWED_SORT_FIELDS).join(', ')}.`,
                });
            }
        }

        if (Object.prototype.hasOwnProperty.call(query, 'sortOrder') && query.sortOrder !== undefined) {
            const sortOrder = query.sortOrder;
            if (typeof sortOrder !== 'string' || !ALLOWED_SORT_ORDERS.has(sortOrder.toUpperCase())) {
                errors.push({
                    field: 'sortOrder',
                    message: 'La dirección de ordenamiento debe ser ASC o DESC.',
                });
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Parámetros de consulta inválidos.',
                errors,
            });
        }

        // Normalizar y adjuntar parámetros validados a req.validatedQuery
        req.validatedQuery = {
            page,
            limit,
            search: query.search?.trim() || undefined,
            role: query.role?.trim() || undefined,
            active: query.active !== undefined && query.active !== '' ? query.active : undefined,
            dateFrom: query.dateFrom?.trim() || undefined,
            dateTo: query.dateTo?.trim() || undefined,
            sortBy: query.sortBy || 'created_at',
            sortOrder: query.sortOrder?.toUpperCase() || 'DESC',
        };

        return next();
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Error interno del servidor.',
            errors: [],
        });
    }
}

function validateUserId(req, res, next) {
    const id = req.params.id;
    const parsed = Number(id);

    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        return res.status(400).json({
            success: false,
            message: 'ID de usuario inválido.',
            errors: [{ field: 'id', message: 'Debe ser un entero positivo.' }],
        });
    }

    req.validatedParams = { id: parsed };
    return next();
}


function validateCreateUser(req, res, next) {
    try {
        const body = req.body;
        const errors = [];

        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return res.status(400).json({
                success: false,
                message: 'El cuerpo de la solicitud debe ser un objeto JSON.',
                errors: [],
            });
        }

        if (!isRequiredString(body.username, 50)) {
            errors.push({ field: 'username', message: 'El username es obligatorio y debe tener como máximo 50 caracteres.' });
        }

        if (!isRequiredString(body.email, 100)) {
            errors.push({ field: 'email', message: 'El email es obligatorio y debe tener como máximo 100 caracteres.' });
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
            errors.push({ field: 'email', message: 'El email no tiene un formato válido.' });
        }

        if (!isRequiredString(body.password, 72) || Buffer.byteLength(body.password, 'utf8') > 72) {
            errors.push({ field: 'password', message: 'La contraseña es obligatoria y no debe exceder 72 bytes.' });
        }

        if (body.roleId === undefined || body.roleId === null || body.roleId === '') {
            errors.push({ field: 'roleId', message: 'El rol es obligatorio.' });
        } else {
            const roleId = Number(body.roleId);
            if (!Number.isSafeInteger(roleId) || roleId < 1) {
                errors.push({ field: 'roleId', message: 'El ID del rol debe ser un entero positivo.' });
            }
        }

        if (Object.prototype.hasOwnProperty.call(body, 'active') && body.active !== undefined) {
            const active = body.active;
            const activeStr = String(active).toLowerCase();
            if (!['true', 'false', '1', '0'].includes(activeStr)) {
                errors.push({ field: 'active', message: 'El estado debe ser true/false o 1/0.' });
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({ success: false, message: 'Los datos enviados no son válidos.', errors });
        }

        req.validatedBody = {
            username: body.username.trim(),
            email: body.email.trim(),
            password: body.password,
            roleId: Number(body.roleId),
            active: body.active !== undefined ? (body.active === true || body.active === 'true' || body.active === 1 || body.active === '1' ? 1 : 0) : 1,
        };

        return next();
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Error interno del servidor.', errors: [] });
    }
}

function validateUpdateUser(req, res, next) {
    try {
        const body = req.body;
        const errors = [];

        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return res.status(400).json({ success: false, message: 'El cuerpo de la solicitud debe ser un objeto JSON.', errors: [] });
        }

        const allowedFields = ['username', 'email', 'roleId', 'active'];
        const providedFields = Object.keys(body).filter(key => allowedFields.includes(key));

        if (providedFields.length === 0) {
            errors.push({ field: 'body', message: 'Debe proporcionar al menos un campo para actualizar (username, email, roleId, active).' });
        }

        if (Object.prototype.hasOwnProperty.call(body, 'username')) {
            if (!isOptionalString(body.username, 50)) {
                errors.push({ field: 'username', message: 'El username debe ser una cadena de máximo 50 caracteres.' });
            } else if (body.username !== undefined && body.username !== null && body.username.trim().length === 0) {
                errors.push({ field: 'username', message: 'El username no puede estar vacío.' });
            }
        }

        if (Object.prototype.hasOwnProperty.call(body, 'email')) {
            if (!isOptionalString(body.email, 100)) {
                errors.push({ field: 'email', message: 'El email debe ser una cadena de máximo 100 caracteres.' });
            } else if (body.email !== undefined && body.email !== null && body.email.trim().length > 0) {
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
                    errors.push({ field: 'email', message: 'El email no tiene un formato válido.' });
                }
            }
        }

        if (Object.prototype.hasOwnProperty.call(body, 'roleId')) {
            if (body.roleId !== undefined && body.roleId !== null && body.roleId !== '') {
                const roleId = Number(body.roleId);
                if (!Number.isSafeInteger(roleId) || roleId < 1) {
                    errors.push({ field: 'roleId', message: 'El ID del rol debe ser un entero positivo.' });
                }
            } else {
                errors.push({ field: 'roleId', message: 'El ID del rol no puede estar vacío si se proporciona.' });
            }
        }

        if (Object.prototype.hasOwnProperty.call(body, 'active') && body.active !== undefined) {
            const active = body.active;
            const activeStr = String(active).toLowerCase();
            if (!['true', 'false', '1', '0'].includes(activeStr)) {
                errors.push({ field: 'active', message: 'El estado debe ser true/false o 1/0.' });
            }
        }

        if (Object.prototype.hasOwnProperty.call(body, 'password') || Object.prototype.hasOwnProperty.call(body, 'passwordHash')) {
            errors.push({ field: 'password', message: 'No se puede modificar la contraseña mediante este endpoint.' });
        }

        if (errors.length > 0) {
            return res.status(400).json({ success: false, message: 'Los datos enviados no son válidos.', errors });
        }

        const normalized = {};
        if (body.username !== undefined) normalized.username = body.username.trim();
        if (body.email !== undefined) normalized.email = body.email?.trim();
        if (body.roleId !== undefined) normalized.roleId = Number(body.roleId);
        if (body.active !== undefined) normalized.active = body.active === true || body.active === 'true' || body.active === 1 || body.active === '1' ? 1 : 0;

        req.validatedBody = normalized;
        return next();
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Error interno del servidor.', errors: [] });
    }
}

function validateUserEstado(req, res, next) {
    try {
        const body = req.body;
        const errors = [];

        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return res.status(400).json({ success: false, message: 'El cuerpo de la solicitud debe ser un objeto JSON.', errors: [] });
        }

        if (!Object.prototype.hasOwnProperty.call(body, 'active') || body.active === undefined) {
            errors.push({ field: 'active', message: 'El campo active es obligatorio.' });
        } else {
            const active = body.active;
            const activeStr = String(active).toLowerCase();
            if (!['true', 'false', '1', '0'].includes(activeStr)) {
                errors.push({ field: 'active', message: 'El estado debe ser true/false o 1/0.' });
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({ success: false, message: 'Los datos enviados no son válidos.', errors });
        }

        req.validatedBody = { active: body.active === true || body.active === 'true' || body.active === 1 || body.active === '1' ? 1 : 0 };
        return next();
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Error interno del servidor.', errors: [] });
    }
}

module.exports = {
    validateListUsersQuery,
    validateUserId,
    validateCreateUser,
    validateUpdateUser,
    validateUserEstado,
};
