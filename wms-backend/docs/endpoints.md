# Endpoints API

## Formato uniforme

Los contratos completos, códigos de estado y formatos están en
[`estandares-api.md`](./estandares-api.md). Los detalles internos de infraestructura
no se exponen.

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

### POST /api/auth/login

- `200`: autenticación correcta, devuelve token y usuario sin hash.
- `400`: campos ausentes o inválidos.
- `401`: usuario inexistente/inactivo o credenciales no válidas.
- `500`: configuración de autenticación incorrecta o error interno.

Request:

```json
{
  "username": "usuario",
  "password": "contraseña"
}
```

Los usuarios demo del SQL no tienen hashes bcrypt válidos y no se debe asumir una
contraseña de acceso.

### GET /api/auth/me

- Requiere `Authorization: Bearer <token>`.
- `200`: devuelve `data.user` con `id`, `username` y el rol vigente consultado por
  el middleware en MySQL, junto con `data.permissions` (arreglo ordenado de
  permisos asignados a ese rol según `src/config/permissions.js`).
- `401`: falta token, está malformado/inválido/expirado, o su usuario no existe
  o está inactivo.

Ejemplo de respuesta exitosa:

```json
{
  "success": true,
  "message": "Usuario autenticado.",
  "data": {
    "user": {
      "id": 1,
      "username": "admin",
      "role": "ADMINISTRADOR"
    },
    "permissions": [
      "auditorias.listar",
      "dashboard.ver"
    ]
  }
}
```

No acepta ni confía en un rol enviado por el cliente o almacenado en el JWT, y
no devuelve hashes, contraseñas ni el token.

## Módulos aún no implementados

No hay endpoints CRUD ni dashboard funcional. Las rutas implementadas se montan
en `src/routes/index.routes.js`; los módulos nuevos se incorporarán ahí solo al
estar implementados y coordinando con integración.

El módulo de movimientos de caja aún no tiene ruta ni controlador. Está
preparado el filtrado reutilizable por turnos de apertura del cajero en la capa
de servicio/modelo; no se expone un endpoint hasta implementar ese módulo.
