# Endpoints API

## Implementado y funcional

- `GET /api/health`
  - `200`: API activa y MySQL disponible.
  - `503`: API activa y MySQL no disponible.

La respuesta no incluye credenciales ni detalles internos de MySQL.

## Archivos de rutas existentes; pendientes de implementación

Los siguientes archivos existen, pero no deben considerarse endpoints funcionales hasta que estén registrados y implementados:

- `auth.routes.js`
- `category.routes.js`
- `dashboard.routes.js`
- `order.routes.js`
- `product.routes.js`
- `stock.routes.js`
- `supplier.routes.js`

## Futuros endpoints

Los módulos de usuarios, roles, categorías, proveedores, productos, ingresos,
inventario, almacén, ventas, cajas, pagos, auditorías y reportes se añadirán
cuando se implemente cada módulo.
