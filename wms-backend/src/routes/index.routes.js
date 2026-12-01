const express = require('express');

const router = express.Router();
const moduleRoutes = [
    ['/auth', require('./auth.routes')],
    ['/products', require('./product.routes')],
    ['/categories', require('./category.routes')],
    ['/suppliers', require('./supplier.routes')],
    ['/stock', require('./stock.routes')],
    ['/orders', require('./order.routes')],
    ['/dashboard', require('./dashboard.routes')],
    ['/usuarios', require('./usuarios.routes')],
    ['/roles', require('./roles.routes')],
    ['/categorias', require('./categorias.routes')],
    ['/proveedores', require('./proveedores.routes')],
    ['/productos', require('./productos.routes')],
    ['/ingresos', require('./ingresos.routes')],
    ['/inventario', require('./inventario.routes')],
    ['/movimientos-almacen', require('./movimientosAlmacen.routes')],
    ['/ventas', require('./ventas.routes')],
    ['/cajas', require('./cajas.routes')],
    ['/turnos-caja', require('./turnosCaja.routes')],
    ['/metodos-pago', require('./metodosPago.routes')],
    ['/pagos-venta', require('./pagosVenta.routes')],
    ['/movimientos-caja', require('./movimientosCaja.routes')],
    ['/auditorias', require('./auditorias.routes')],
    ['/reportes', require('./reportes.routes')],
];

for (const [path, moduleRouter] of moduleRoutes) {
    router.use(path, moduleRouter);
}

module.exports = router;
