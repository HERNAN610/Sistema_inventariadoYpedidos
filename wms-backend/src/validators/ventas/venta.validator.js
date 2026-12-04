const { isPositiveInteger } = require('../common/rules');

const MYSQL_INT_MAX = 2147483647;
const MAX_SALE_DETAILS = 100;

function isValidQuantity(value) {
    if (typeof value === 'string') {
        if (!/^\d+$/.test(value)) {
            return false;
        }
        value = Number(value);
    }

    return typeof value === 'number'
        && Number.isSafeInteger(value)
        && value > 0;
}

function validateCreateSale(req, res, next) {
    const body = req.body;
    const errors = [];

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({
            success: false,
            message: 'El cuerpo de la solicitud debe ser un objeto JSON.',
            errors: [],
        });
    }

    if (!isPositiveInteger(body.metodoPagoId)
        || Number(body.metodoPagoId) > MYSQL_INT_MAX) {
        errors.push({
            field: 'metodoPagoId',
            message: 'Debe ser un identificador entero positivo válido.',
        });
    }

    if (!Array.isArray(body.detalles)
        || body.detalles.length === 0
        || body.detalles.length > MAX_SALE_DETAILS) {
        errors.push({
            field: 'detalles',
            message: `Debe incluir entre 1 y ${MAX_SALE_DETAILS} productos.`,
        });
    } else {
        const productIds = new Set();
        body.detalles.forEach((detail, index) => {
            if (!detail || typeof detail !== 'object' || Array.isArray(detail)) {
                errors.push({
                    field: `detalles.${index}`,
                    message: 'Debe ser un objeto de producto.',
                });
                return;
            }

            if (!isPositiveInteger(detail.productoId)
                || Number(detail.productoId) > MYSQL_INT_MAX) {
                errors.push({
                    field: `detalles.${index}.productoId`,
                    message: 'Debe ser un identificador entero positivo válido.',
                });
            } else if (productIds.has(Number(detail.productoId))) {
                errors.push({
                    field: `detalles.${index}.productoId`,
                    message: 'No se puede repetir un producto en la venta.',
                });
            } else {
                productIds.add(Number(detail.productoId));
            }

            if (!isValidQuantity(detail.cantidad)
                || Number(detail.cantidad) > MYSQL_INT_MAX) {
                errors.push({
                    field: `detalles.${index}.cantidad`,
                    message: 'Debe ser una cantidad entera positiva válida.',
                });
            }
        });
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Los datos de la venta no son válidos.',
            errors,
        });
    }

    return next();
}

module.exports = {
    validateCreateSale,
};
