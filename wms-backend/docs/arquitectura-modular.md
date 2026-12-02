# Arquitectura modular del backend

## Organización

El backend conserva la arquitectura por capas y agrupa cada capa por área de
negocio. Las áreas son `almacen`, `ventas` y `administracion`. Los archivos
transversales permanecen en la raíz de su capa; no hay routers ni operaciones
de negocio ficticias en las carpetas nuevas.

```text
src/
├── config/
├── middlewares/
├── validators/
│   ├── common/
│   ├── almacen/
│   ├── ventas/
│   └── administracion/
├── routes/
│   ├── almacen/
│   ├── ventas/
│   └── administracion/
├── controllers/
│   ├── almacen/
│   ├── ventas/
│   └── administracion/
├── services/
│   ├── almacen/
│   ├── ventas/
│   └── administracion/
│       └── auth/
└── models/
    ├── almacen/
    ├── ventas/
    └── administracion/
        └── auth/
```

### Áreas

- **Almacén:** productos, categorías, proveedores, ingresos y sus detalles,
  inventario, kardex y movimientos de almacén.
- **Ventas y caja:** ventas y sus detalles, cajas, turnos, métodos y pagos,
  además de movimientos de caja.
- **Administración e integración:** usuarios, roles, autenticación,
  autorización, dashboard, auditorías y reportes.

## Responsabilidad de cada capa

- **Config:** configuración compartida, pool MySQL y catálogo central de
  permisos.
- **Middlewares:** preocupaciones HTTP transversales como autenticación,
  autorización, cargas de archivos y manejo de errores.
- **Validators:** validación de parámetros y entradas. Los validadores no
  consultan la base de datos ni implementan reglas de negocio. Las reglas
  reutilizables van en `validators/common/`.
- **Routes:** declara métodos, paths, validadores y middlewares; delega en el
  Controller. No contiene SQL ni reglas de negocio.
- **Controllers:** adapta la petición HTTP, llama al Service correspondiente y
  construye la respuesta HTTP.
- **Services:** contiene reglas de negocio y coordina operaciones y
  transacciones. No administra directamente objetos Request o Response.
- **Models:** contiene las consultas SQL manuales y parametrizadas. Usa el pool
  central o recibe un executor de transacción; no abre conexiones por módulo.

## Responsabilidad de cada módulo

Cada integrante trabaja dentro de su área y mantiene el mismo nombre de módulo
en las capas:

| Área | Routes | Controllers | Services | Models | Validators |
| --- | --- | --- | --- | --- | --- |
| Almacén | `routes/almacen/` | `controllers/almacen/` | `services/almacen/` | `models/almacen/` | `validators/almacen/` |
| Ventas y caja | `routes/ventas/` | `controllers/ventas/` | `services/ventas/` | `models/ventas/` | `validators/ventas/` |
| Administración | `routes/administracion/` | `controllers/administracion/` | `services/administracion/` | `models/administracion/` | `validators/administracion/` |

Use nombres claros por recurso, por ejemplo `producto.routes.js`,
`producto.controller.js`, `producto.service.js`, `producto.model.js` y
`producto.validator.js`. Cree archivos solo cuando se implemente comportamiento
real; no agregue endpoints vacíos ni CRUD ficticio.

El login es una operación transversal de Administración y sus componentes viven
en `routes/administracion/auth.routes.js`,
`controllers/administracion/auth/`, `services/administracion/auth/`,
`models/administracion/auth/` y `validators/administracion/auth/`.

## Flujo entre capas

La dependencia fluye en una dirección:

```text
Route → Controller → Service → Model → pool MySQL
```

La Route aplica validadores y middlewares. El Controller pasa al Service los
datos HTTP necesarios, sin incluir consultas. El Service decide la operación y
coordina transacciones si hace falta. El Model ejecuta SQL parametrizado,
recibiendo opcionalmente el executor de la transacción. Ninguna capa debe llamar
a la Route de otro módulo.

## Registro de routers

`src/routes/index.routes.js` es el punto central de integración. Solo se
registran routers que ya tengan endpoints implementados y probados. Cada
integrante exporta su Router desde su carpeta de área; la persona encargada de
integración importa y monta ese Router en el índice central. No registrar
routers desde `app.js`, y no hacer que los módulos importen entre sí sus rutas.

El router de salud existente permanece registrado desde el índice central.
Añadir un router de área es un cambio explícito de integración y debe coordinarse
con el responsable del índice.

## Archivos transversales

Estos recursos son compartidos; no deben duplicarse por módulo:

- `config/db.js`: pool MySQL único y manejo transaccional.
- `config/permissions.js`: permisos y roles centralizados.
- `middlewares/auth.middleware.js` y
  `middlewares/authorization.middleware.js`: autenticación y autorización.
- `middlewares/upload.middleware.js`: configuración común de Multer.
- `middlewares/error.middleware.js` y `middlewares/notFound.middleware.js`:
  respuestas de error.
- `controllers/health.controller.js`, `services/health.service.js` y
  `models/health.model.js`: endpoint transversal de salud.
- `routes/index.routes.js`: integración de rutas.
- `models/administracion/auth/auth.model.js`: consulta de usuario activo y rol
  actual para autenticación y búsqueda del usuario por nombre durante el login.
- `validators/common/`: validaciones reutilizables entre áreas.
- `validators/common/rules.js`: reglas reutilizables para IDs, texto, cantidades,
  importes, fechas, paginación y términos de búsqueda.

No duplique conexiones, middlewares, políticas de permisos ni consultas
transversales. Si una necesidad afecta a más de un módulo, coordine el cambio
en el archivo compartido con el resto del equipo.

## Login, permisos y auditoría

`POST /api/auth/login` valida el cuerpo, delega en el servicio de autenticación,
busca al usuario mediante el Model y verifica la contraseña con bcrypt. El JWT
lleva el ID en `sub`; no contiene un rol confiable. En cada solicitud protegida,
`auth.middleware.js` vuelve a cargar el usuario activo y su rol actual desde
MySQL. `authorization.middleware.js` consulta exclusivamente la matriz central
de `config/permissions.js`.

La auditoría reusable está en `models/administracion/audit.model.js` y
`services/administracion/audit.service.js`. Recibe opcionalmente el executor de
una transacción, para que una futura operación de Almacén o Ventas pueda insertar
su movimiento y su registro de auditoría coordinadamente. No se registra una
auditoría específica de CRUD hasta que exista la operación correspondiente.

La tabla `auditorias` permite `usuario_id`, `accion`, `tabla_afectada`,
`registro_id`, `descripcion`, `datos_anteriores`, `datos_nuevos`, `ip_origen`,
`estado` y fecha por defecto. El modelo solo escribe esos campos. El servicio
elimina propiedades sensibles (contraseñas, hashes, tokens, secretos y
credenciales) de las estructuras JSON de antes/después. Nunca se deben incluir
secretos en las descripciones.

La transacción compartida está disponible como `pool.withTransaction(async
connection => ...)` desde Services. Pasa `connection` a cada Model que forme
parte de la operación. La utilidad confirma al completar, revierte en caso de
error y libera siempre la conexión. Ver `docs/estandares-api.md` para ejemplos y
casos de uso previstos.

### Ámbito de movimientos de caja por cajero

El esquema relaciona `movimientos_caja.turno_caja_id` con
`turnos_caja.id`; el turno enlaza a `cajas.id` y a su usuario de apertura mediante
`usuario_apertura_id`. Cada movimiento también tiene un `usuario_id` propio.
El DDL no establece que el usuario que abre un turno sea necesariamente el
único operador, y no hay actualmente lógica de aplicación para asignar o cambiar
el operador durante el turno. Por ello, el helper reusable está en
`services/ventas/cash-movements.service.js` y
`models/ventas/cash-movements.model.js`. La consulta de CAJERO requiere que tanto
`turnos_caja.usuario_apertura_id` como `movimientos_caja.usuario_id` coincidan
con `req.user.id`; no limita por caja física. Esto evita exponer los movimientos
de otro operador incluso si registró movimientos en un turno abierto por ese
cajero. Como limitación conservadora, una transferencia de operador no está
representada por el esquema ni por el flujo actual: los movimientos del operador
entrante no se verán mediante esta consulta de cajero. No filtra por estado del
turno, así que conserva el historial cerrado del propio usuario; sin turnos
propios, retorna una lista vacía.

No existe actualmente una ruta/controlador de movimientos de caja, por lo que
este helper no está registrado como endpoint. Cuando se implemente la consulta,
el Controller debe pasar al Service la identidad de `req.user` separada de los
filtros (`turnoId`, `cajaId`, `desde`, `hasta`), y la Route debe aplicar
`requireAuth` y `authorize('movimientos_caja.listar')`. Para los otros roles
admitidos por la matriz actual, el Service conserva la consulta global, con los
filtros solicitados como restricciones adicionales.

Los filtros de fecha aceptan `YYYY-MM-DD` o timestamps UTC ISO con sufijo `Z`.
Las fechas se validan estrictamente y se comparan tras normalizarlas a UTC; el
pool configura tanto la zona horaria del driver como la sesión MySQL en UTC.
Todavía no se implementa paginación: este helper no tiene endpoint ni contrato
de respuesta. Cuando se defina ese contrato, se recomienda usar
`parsePagination()` (predeterminado: página 1, 20 elementos; máximo: 100) y
aplicar siempre el alcance de propiedad y los filtros antes de `LIMIT/OFFSET`;
el conteo total debe respetar exactamente el mismo alcance.

## Trabajo independiente

Antes de comenzar, acuerden qué integrante mantiene cada carpeta de área.
Mantengan los cambios de cada integrante dentro de las carpetas asignadas.
Cambios en `config/`, middlewares transversales, `routes/index.routes.js` y
archivos comunes requieren coordinación para evitar conflictos. No modifiquen
el SQL oficial ni las implementaciones de otra área sin acuerdo explícito.
