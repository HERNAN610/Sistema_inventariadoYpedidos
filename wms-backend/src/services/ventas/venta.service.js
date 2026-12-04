const pool = require('../../config/db');
const ventaModel = require('../../models/ventas/venta.model');
const {
    isMoneyAmount,
    isPositiveInteger,
    isPositiveQuantity,
} = require('../../validators/common/rules');

const MYSQL_INT_MAX = 2147483647;
const MAX_AMOUNT_CENTS = 9999999999n;

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function normalizeSaleInput({ authenticatedUser, detalles, metodoPagoId } = {}) {
    if (!authenticatedUser || !isPositiveInteger(authenticatedUser.id)
        || Number(authenticatedUser.id) > MYSQL_INT_MAX) {
        throw createError('Se requiere un usuario autenticado válido.', 401);
    }

    if (!isPositiveInteger(metodoPagoId) || Number(metodoPagoId) > MYSQL_INT_MAX) {
        throw createError('El método de pago no es válido.', 400);
    }

    if (!Array.isArray(detalles) || detalles.length === 0 || detalles.length > 100) {
        throw createError('La venta debe incluir entre 1 y 100 productos.', 400);
    }

    const normalizedDetails = detalles.map((detail) => {
        if (!detail || typeof detail !== 'object' || Array.isArray(detail)
            || !isPositiveInteger(detail.productoId)
            || Number(detail.productoId) > MYSQL_INT_MAX
            || !isPositiveQuantity(detail.cantidad)
            || Number(detail.cantidad) > MYSQL_INT_MAX) {
            throw createError('Los productos o cantidades de la venta no son válidos.', 400);
        }

        return {
            productoId: Number(detail.productoId),
            cantidad: Number(detail.cantidad),
        };
    });

    const productIds = normalizedDetails.map((detail) => detail.productoId);
    if (new Set(productIds).size !== productIds.length) {
        throw createError('No se puede repetir un producto en el detalle de venta.', 400);
    }

    return {
        usuarioId: Number(authenticatedUser.id),
        metodoPagoId: Number(metodoPagoId),
        detalles: normalizedDetails,
        productIds,
    };
}

function amountToCents(value) {
    const text = String(value);
    if (!isMoneyAmount(text)) {
        throw createError('El precio del producto no es válido en la base de datos.', 500);
    }

    const [units, fraction = ''] = text.split('.');
    return BigInt(units) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function formatCents(amount) {
    const units = amount / 100n;
    const fraction = String(amount % 100n).padStart(2, '0');
    return `${units}.${fraction}`;
}

async function listActivePaymentMethods() {
    return ventaModel.listActivePaymentMethods();
}

async function listSales() {
    const { sales, details, payments } = await ventaModel.listSales();
    const detailsBySale = new Map();
    const paymentMethodsBySale = new Map();

    for (const detail of details) {
        const saleId = Number(detail.ventaId);
        if (!detailsBySale.has(saleId)) detailsBySale.set(saleId, []);

        detailsBySale.get(saleId).push({
            productoId: Number(detail.productoId),
            nombre: detail.nombre,
            cantidad: Number(detail.cantidad),
        });
    }

    for (const payment of payments) {
        const saleId = Number(payment.ventaId);
        if (!paymentMethodsBySale.has(saleId)) paymentMethodsBySale.set(saleId, []);

        const methods = paymentMethodsBySale.get(saleId);
        if (!methods.includes(payment.metodoPago)) methods.push(payment.metodoPago);
    }

    return sales.map((sale) => {
        const saleId = Number(sale.id);
        const methods = paymentMethodsBySale.get(saleId) || [];

        return {
            id: saleId,
            fecha: sale.fecha,
            usuarioId: Number(sale.usuarioId),
            usuario: sale.usuario,
            total: sale.total,
            estado: sale.estado,
            productos: detailsBySale.get(saleId) || [],
            metodoPago: methods.length > 0 ? methods.join(', ') : null,
        };
    });
}

async function createSale(input) {
    const sale = normalizeSaleInput(input);

    return pool.withTransaction(async (connection) => {
        const paymentMethod = await ventaModel.findActivePaymentMethodById(
            sale.metodoPagoId,
            connection,
        );
        if (!paymentMethod) {
            throw createError('El método de pago no existe o está inactivo.', 400);
        }

        const products = await ventaModel.findActiveProductsByIds(
            sale.productIds,
            connection,
        );
        if (products.length !== sale.productIds.length) {
            throw createError('Uno o más productos no existen o están inactivos.', 400);
        }

        const productsById = new Map(
            products.map((product) => [Number(product.id), product]),
        );
        let totalCents = 0n;
        const details = sale.detalles.map((detail) => {
            const product = productsById.get(detail.productoId);
            const unitPriceCents = amountToCents(product.precio_unitario);
            const subtotalCents = unitPriceCents * BigInt(detail.cantidad);

            if (subtotalCents > MAX_AMOUNT_CENTS
                || totalCents + subtotalCents > MAX_AMOUNT_CENTS) {
                throw createError('El total excede el máximo permitido por la base de datos.', 400);
            }

            totalCents += subtotalCents;
            return {
                ...detail,
                precioUnitario: formatCents(unitPriceCents),
                subtotal: formatCents(subtotalCents),
            };
        });

        const total = formatCents(totalCents);
        const ventaId = await ventaModel.createSale({
            usuarioId: sale.usuarioId,
            total,
        }, connection);

        for (const detail of details) {
            await ventaModel.createSaleDetail({
                ventaId,
                ...detail,
            }, connection);
        }

        await ventaModel.createSalePayment({
            ventaId,
            metodoPagoId: sale.metodoPagoId,
            monto: total,
        }, connection);

        return {
            ventaId,
            total,
            estado: 'COMPLETADA',
        };
    });
}

module.exports = {
    listActivePaymentMethods,
    listSales,
    createSale,
};
