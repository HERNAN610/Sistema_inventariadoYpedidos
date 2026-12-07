const proveedorModel = require('../../models/almacen/proveedor.model');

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

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function normalizeOptionalText(value, field, maxLength) {
    if (value === null) return null;
    if (typeof value !== 'string') {
        throw createError(`El campo ${field} debe ser texto o null.`, 400);
    }

    const normalized = value.trim();
    if (normalized.length > maxLength) {
        throw createError(`El campo ${field} no puede superar ${maxLength} caracteres.`, 400);
    }
    return normalized || null;
}

function normalizeProviderFields(input, { forCreate = false } = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw createError('Los datos del proveedor no son válidos.', 400);
    }

    for (const field of Object.keys(input)) {
        if (!PROVIDER_FIELDS.has(field)) {
            throw createError(`El campo ${field} no está permitido.`, 400);
        }
    }

    const fields = {};
    if (Object.prototype.hasOwnProperty.call(input, 'ruc')) {
        if (typeof input.ruc !== 'string' || !/^\d{11}$/.test(input.ruc)) {
            throw createError('El RUC debe contener exactamente 11 dígitos numéricos.', 400);
        }
        fields.ruc = input.ruc;
    } else if (forCreate) {
        throw createError('El RUC es obligatorio.', 400);
    }

    if (Object.prototype.hasOwnProperty.call(input, 'razon_social')) {
        if (typeof input.razon_social !== 'string') {
            throw createError('La razón social debe ser texto.', 400);
        }
        const razonSocial = input.razon_social.trim();
        if (razonSocial.length === 0 || razonSocial.length > 150) {
            throw createError('La razón social es obligatoria y no puede superar 150 caracteres.', 400);
        }
        fields.razon_social = razonSocial;
    } else if (forCreate) {
        throw createError('La razón social es obligatoria.', 400);
    }

    if (Object.prototype.hasOwnProperty.call(input, 'telefono')) {
        fields.telefono = normalizeOptionalText(input.telefono, 'teléfono', 20);
    } else if (forCreate) {
        fields.telefono = null;
    }

    if (Object.prototype.hasOwnProperty.call(input, 'email')) {
        const email = normalizeOptionalText(input.email, 'correo electrónico', 100);
        if (email !== null && !isValidEmail(email)) {
            throw createError('El formato del correo electrónico no es válido.', 400);
        }
        fields.email = email;
    } else if (forCreate) {
        fields.email = null;
    }

    if (Object.prototype.hasOwnProperty.call(input, 'direccion')) {
        if (input.direccion === null || input.direccion === '') {
            fields.direccion = null;
        } else if (typeof input.direccion !== 'string'
            || input.direccion.trim().length === 0) {
            throw createError('La dirección debe contener texto cuando se proporciona.', 400);
        } else {
            const address = input.direccion.trim();
            if (Buffer.byteLength(address, 'utf8') > MAX_ADDRESS_BYTES) {
                throw createError(
                    `La dirección no puede superar ${MAX_ADDRESS_BYTES} bytes en UTF-8.`,
                    400,
                );
            }
            fields.direccion = address;
        }
    } else if (forCreate) {
        fields.direccion = null;
    }

    if (!forCreate && Object.keys(fields).length === 0) {
        throw createError('Debe proporcionar al menos un campo para actualizar.', 400);
    }

    return fields;
}

function validateId(id) {
    if (!Number.isSafeInteger(id) || id < 1) {
        throw createError('El ID del proveedor debe ser un entero positivo.', 400);
    }
}

function handleDuplicateRuc(error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
        throw createError('Ya existe un proveedor con ese RUC.', 409);
    }
    throw error;
}

async function listProviders(filters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    if (!Number.isSafeInteger(page) || page < 1
        || !Number.isSafeInteger(limit) || limit < 1 || limit > 100
        || !Number.isSafeInteger((page - 1) * limit)) {
        throw createError('Los parámetros de paginación no son válidos.', 400);
    }

    const search = filters.search === undefined
        ? undefined
        : String(filters.search).trim();
    const modelFilters = search ? { search } : {};

    const [items, total] = await Promise.all([
        proveedorModel.listProviders({ ...modelFilters, page, limit }),
        proveedorModel.countProviders(modelFilters),
    ]);

    return {
        items,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

async function getProviderById(id) {
    validateId(id);
    const provider = await proveedorModel.getProviderById(id);
    if (!provider) throw createError('Proveedor no encontrado.', 404);
    return provider;
}

async function createProvider(input) {
    const fields = normalizeProviderFields(input, { forCreate: true });
    const duplicate = await proveedorModel.findProviderByRuc(fields.ruc);
    if (duplicate) {
        throw createError('Ya existe un proveedor con ese RUC.', 409);
    }

    let id;
    try {
        id = await proveedorModel.createProvider(fields);
    } catch (error) {
        handleDuplicateRuc(error);
    }

    const provider = await proveedorModel.getProviderById(id);
    if (!provider) {
        throw createError('No se pudo recuperar el proveedor creado.', 500);
    }
    return provider;
}

async function updateProvider(id, input) {
    validateId(id);
    const existing = await proveedorModel.getProviderById(id);
    if (!existing) throw createError('Proveedor no encontrado.', 404);

    const fields = normalizeProviderFields(input);
    if (fields.ruc !== undefined) {
        const duplicate = await proveedorModel.findProviderByRuc(fields.ruc, id);
        if (duplicate) {
            throw createError('Ya existe un proveedor con ese RUC.', 409);
        }
    }

    try {
        await proveedorModel.updateProvider(id, fields);
    } catch (error) {
        handleDuplicateRuc(error);
    }

    return getProviderById(id);
}

async function setProviderActive(id, active) {
    validateId(id);
    const existing = await proveedorModel.getProviderById(id);
    if (!existing) throw createError('Proveedor no encontrado.', 404);

    if (Number(existing.activo) !== active) {
        await proveedorModel.setProviderActive(id, active);
    }
    return getProviderById(id);
}

async function deactivateProvider(id) {
    return setProviderActive(id, 0);
}

async function reactivateProvider(id) {
    return setProviderActive(id, 1);
}

module.exports = {
    listProviders,
    getProviderById,
    createProvider,
    updateProvider,
    deactivateProvider,
    reactivateProvider,
};
