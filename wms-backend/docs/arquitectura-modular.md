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
  actual para autenticación.
- `validators/common/`: validaciones reutilizables entre áreas.

No duplique conexiones, middlewares, políticas de permisos ni consultas
transversales. Si una necesidad afecta a más de un módulo, coordine el cambio
en el archivo compartido con el resto del equipo.

## Trabajo independiente

Antes de comenzar, acuerden qué integrante mantiene cada carpeta de área.
Mantengan los cambios de cada integrante dentro de las carpetas asignadas.
Cambios en `config/`, middlewares transversales, `routes/index.routes.js` y
archivos comunes requieren coordinación para evitar conflictos. No modifiquen
el SQL oficial ni las implementaciones de otra área sin acuerdo explícito.
