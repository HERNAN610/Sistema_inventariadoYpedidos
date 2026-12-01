# Endpoints API

## Salud

- `GET /api/health`
  - `200`: API activa y conexion MySQL disponible.
  - `503`: API activa, pero la conexion MySQL no esta disponible.

Las respuestas no incluyen credenciales ni detalles internos de la conexion.

## Modulos existentes

- `/api/auth`
- `/api/products`
- `/api/categories`
- `/api/suppliers`
- `/api/stock`
- `/api/orders`
- `/api/dashboard`

Los modulos futuros se registraran desde `src/routes/index.routes.js`.
