# Endpoints API

## Formato uniforme

Las respuestas exitosas usan `success: true`, `message` y opcionalmente `data`.
Las respuestas de error usan `success: false` y `message`. Los detalles internos
de infraestructura no se exponen.

## Implementado

### GET /api/health

- `200`: API activa y MySQL disponible.
- `503`: API activa, pero MySQL no disponible.
- `404`: ruta inexistente.

Ejemplo de respuesta exitosa:

```json
{
  "success": true,
  "message": "API y MySQL disponibles.",
  "status": "ok",
  "database": "connected",
  "data": {
    "status": "ok",
    "database": "connected"
  }
}
```

## Contratos preparados, sin endpoints registrados

Los tres integrantes pueden incorporar nuevos routers desde
`src/routes/index.routes.js`. La integración centralizada no registra módulos
vacíos ni endpoints no implementados.

Servicios futuros:

- Almacén: productos, categorías, proveedores, ingresos, inventario y kardex.
- Ventas y caja: ventas, detalles, cajas, turnos, métodos y movimientos.
- Administración: usuarios, roles, auditorías, dashboard, reportes y autenticación.
