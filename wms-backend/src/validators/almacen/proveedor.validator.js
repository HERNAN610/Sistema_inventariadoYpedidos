const {
    isPositiveInteger,
    isValidSearchTerm,
    parsePagination,
} = require('../common/rules');

const MAX_ADDRESS_BYTES = 65535;
const EMAIL_LOCAL_PART_PATTERN = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const EMAIL_DOMAIN_LABEL_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;
const PROVIDER_FIELDS = new Set([
    'ruc',
    'razon_social',
    'telefono',
    'email',
    'direccion',
]);

function isValidEmail(email) {
    if (typeof email !== 'string' || email.length > 100) return false;

    const separator = email.indexOf('@');
    if (separator <= 0 || separator !== email.lastIndexOf('@')) return false;

    const localPart = email.slice(0, separator);
    const domain = email.slice(separator + 1);
    if (localPart.length > 64 || !EMAIL_LOCAL_PART_PATTERN.test(localPart)
        || domain.length > 253
        || domain.startsWith('.')
        || domain.endsWith('.')
        || domain.startsWith('-')
        || domain.endsWith('-')
        || domain.includes('..')) {
        return false;
    }

    const labels = domain.split('.');
    return labels.length >= 2 && labels.every((label) => (
        label.length <= 63 && EMAIL_DOMAIN_LABEL_PATTERN.test(label)
    ));
}

function sendValidationError(res, message, errors) {
    return res.status(400).json({
        success: false,
        message,
        errors,
    });
}

function validateProviderQuery(req, res, next) {
    const query = req.query || {};
    const errors = [];
    const paginationInput = {};

    for (const key of ['page', 'limit']) {
        if (query[key] === undefined) continue;

        if (typeof query[key] !== 'string' || !/^\d+$/.test(query[key])) {
            errors.push({
                field: key,
                message: 'Debe ser un entero positivo en un único valor.',
            });
        } else {
            paginationInput[key] = query[key];
        }
    }

    const pagination = parsePagination(paginationInput);
    if (!pagination.valid) errors.push(...pagination.errors);

    const search = query.search;
    if (search !== undefined
        && (typeof search !== 'string' || !isValidSearchTerm(search, 100))) {
        errors.push({
            field: 'search',
            message: 'Debe ser texto de hasta 100 caracteres sin caracteres de control.',
        });
    }

    if (pagination.valid
        && !Number.isSafeInteger((pagination.page - 1) * pagination.limit)) {
        errors.push({
            field: 'page',
            message: 'El desplazamiento solicitado está fuera de rango.',
        });
    }

    if (errors.length > 0) {
        return sendValidationError(
            res,
            'Los parámetros de consulta no son válidos.',
            errors,
        );
    }

    req.providerQuery = {
        page: pagination.page,
        limit: pagination.limit,
        ...(search !== undefined && search.trim() !== ''
            ? { search: search.trim() }
            : {}),
    };
    return next();
}

function validateProviderId(req, res, next) {
    const rawId = req.params.id;
    if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)
        || !isPositiveInteger(rawId)) {
        return sendValidationError(res, 'El ID del proveedor no es válido.', [{
            field: 'id',
            message: 'Debe ser un entero positivo.',
        }]);
    }

    req.providerId = Number(rawId);
    return next();
}

function validateProviderBody(body, { requireIdentity = false } = {}) {
    const errors = [];
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return {
            errors: [{
                field: 'body',
                message: 'El cuerpo de la solicitud debe ser un objeto JSON.',
            }],
        };
    }

    for (const key of Object.keys(body)) {
        if (!PROVIDER_FIELDS.has(key)) {
            errors.push({
                field: key,
                message: 'El campo no está permitido.',
            });
        }
    }

    const normalized = {};
    const hasRuc = Object.prototype.hasOwnProperty.call(body, 'ruc');
    const hasBusinessName = Object.prototype.hasOwnProperty.call(body, 'razon_social');

    if (requireIdentity && !hasRuc) {
        errors.push({
            field: 'ruc',
            message: 'El RUC es obligatorio.',
        });
    }
    if (requireIdentity && !hasBusinessName) {
        errors.push({
            field: 'razon_social',
            message: 'La razón social es obligatoria.',
        });
    }
    if (!requireIdentity && Object.keys(body).length === 0) {
        errors.push({
            field: 'body',
            message: 'Debe proporcionar al menos un campo para actualizar.',
        });
    }

    if (hasRuc) {
        if (typeof body.ruc !== 'string' || !/^\d{11}$/.test(body.ruc)) {
            errors.push({
                field: 'ruc',
                message: 'Debe contener exactamente 11 dígitos numéricos.',
            });
        } else {
            normalized.ruc = body.ruc;
        }
    }

    if (hasBusinessName) {
        if (typeof body.razon_social !== 'string') {
            errors.push({
                field: 'razon_social',
                message: 'Debe ser texto.',
            });
        } else {
            const razonSocial = body.razon_social.trim();
            if (razonSocial.length === 0 || razonSocial.length > 150) {
                errors.push({
                    field: 'razon_social',
                    message: 'Es obligatoria y no puede superar 150 caracteres.',
                });
            } else {
                normalized.razon_social = razonSocial;
            }
        }
    }

    for (const [field, maxLength] of [['telefono', 20], ['email', 100]]) {
        if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
        const value = body[field];
        if (value !== null && typeof value !== 'string') {
            errors.push({
                field,
                message: 'Debe ser texto o null.',
            });
            continue;
        }

        const normalizedValue = typeof value === 'string' ? value.trim() : null;
        if (normalizedValue !== null && normalizedValue.length > maxLength) {
            errors.push({
                field,
                message: `No puede superar ${maxLength} caracteres.`,
            });
            continue;
        }
        if (field === 'email' && normalizedValue
            && !isValidEmail(normalizedValue)) {
            errors.push({
                field,
                message: 'El formato del correo electrónico no es válido.',
            });
            continue;
        }

        normalized[field] = normalizedValue || null;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'direccion')) {
        const value = body.direccion;
        if (value !== null && typeof value !== 'string') {
            errors.push({
                field: 'direccion',
                message: 'Debe ser texto o null.',
            });
        } else if (typeof value === 'string'
            && value.length > 0
            && value.trim().length === 0) {
            errors.push({
                field: 'direccion',
                message: 'No puede estar vacía o compuesta únicamente por espacios.',
            });
        } else {
            const normalizedAddress = typeof value === 'string'
                ? value.trim()
                : null;
            if (normalizedAddress !== null
                && Buffer.byteLength(normalizedAddress, 'utf8') > MAX_ADDRESS_BYTES) {
                errors.push({
                    field: 'direccion',
                    message: `No puede superar ${MAX_ADDRESS_BYTES} bytes en UTF-8.`,
                });
            } else {
                normalized.direccion = normalizedAddress || null;
            }
        }
    }

    if (requireIdentity) {
        for (const field of ['telefono', 'email', 'direccion']) {
            if (!Object.prototype.hasOwnProperty.call(normalized, field)
                && !Object.prototype.hasOwnProperty.call(body, field)) {
                normalized[field] = null;
            }
        }
    }

    return { errors, normalized };
}

function validateCreateProvider(req, res, next) {
    const { errors, normalized } = validateProviderBody(req.body, {
        requireIdentity: true,
    });
    if (errors.length > 0) {
        return sendValidationError(res, 'Los datos enviados no son válidos.', errors);
    }

    req.providerData = normalized;
    return next();
}

function validateUpdateProvider(req, res, next) {
    const { errors, normalized } = validateProviderBody(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, 'Los datos enviados no son válidos.', errors);
    }

    req.providerData = normalized;
    return next();
}

module.exports = {
    validateProviderQuery,
    validateProviderId,
    validateCreateProvider,
    validateUpdateProvider,
};
