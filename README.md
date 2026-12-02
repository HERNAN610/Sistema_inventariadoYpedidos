# Sistema de inventario y pedidos

Sistema académico con API REST en Node.js/Express y frontend estático. El backend
usa una arquitectura modular por capas y MySQL sin ORM.

## Estructura

```text
Sistema_inventariadoYpedidos/
├── README.md
├── wms-backend/
│   ├── src/
│   │   ├── config/        # Base de datos y permisos
│   │   ├── controllers/   # Adaptación HTTP
│   │   ├── middlewares/   # Auth, autorización, archivos y errores
│   │   ├── models/        # SQL exclusivo
│   │   ├── routes/        # Declaración de endpoints
│   │   ├── services/      # Reglas de negocio
│   │   ├── validators/    # Validación y sanitización
│   │   └── app.js         # Configuración de Express
│   ├── scripts/           # Utilidades
│   ├── tests/             # Pruebas de integración HTTP
│   ├── docs/              # Documentación de API
│   ├── server.js          # Arranque y cierre del servidor
│   ├── .env.example
│   ├── .gitignore
│   └── package.json
└── wms-frontend/
    ├── index.html
    ├── public/
    ├── assets/
    │   ├── css/
    │   ├── img/
    │   └── js/
    ├── components/
    ├── layouts/
    ├── pages/             # Carpetas reservadas para cada módulo
    └── services/          # Cliente común para consumir la API
```

## Backend
Requiere Node.js 20 o superior y MySQL 8. Desde `wms-backend`, instala
dependencias y crea `.env` solo si aún no existe:

```powershell
npm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run check
npm test
npm start
```

Configura MySQL y el secreto de JWT en `.env`. Genera un secreto local, por
ejemplo, con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Importa `wms-backend/DB_Minimarket.sql` en tu entorno de desarrollo antes de
probar el login. Es el esquema oficial y no se modifica desde la aplicación.

`GET /api/health` responde `200` con MySQL disponible y `503` si no lo está.
El login se ofrece en `POST /api/auth/login`. Los usuarios incluidos en el SQL
tienen hashes marcadores no válidos: no hay contraseñas demo. Para una prueba
local, genera un hash:

```powershell
node -e "require('bcrypt').hash('tu-clave-local', 12).then(console.log)"
```

Actualiza `password_hash` solo en una base local de pruebas.

Las consultas SQL parametrizadas residen en Models. Las transacciones se
coordinan desde Services mediante el pool central. Auditoría y permisos se
documentan en `wms-backend/docs/estandares-api.md`.

Para agregar un módulo:

1. Cree carpetas internas por área en routes, controllers, services y models.
2. Implemente el SQL parametrizado solo en el Model.
3. Coordine la lógica de negocio en el Service.
4. El Controller solo traduce HTTP a llamadas de Service.
5. Exportar el Router y registrarlo únicamente en `src/routes/index.routes.js`.
6. Proteja rutas con `requireAuth` y `authorize('permiso')`.

La autenticación distingue `401` para credenciales/token inválidos y `403` para
usuarios autenticados sin permiso. El token identifica al usuario mediante
`sub`; el middleware obtiene su estado y rol vigente desde MySQL. Los routers
se integran en `src/routes/index.routes.js`, coordinando los cambios con el
responsable de integración.

Consulta:

- `wms-backend/docs/arquitectura-modular.md` para límites entre capas y áreas.
- `wms-backend/docs/estandares-api.md` para RBAC, respuestas, auditoría y transacciones.
- `wms-backend/docs/endpoints.md` para rutas implementadas.

## Frontend

Sirve `wms-frontend` desde un servidor web estático y abre `index.html`. El
cliente de `services/api.js` utiliza por defecto `http://localhost:3000/api`;
para cambiarlo, define `window.WMS_API_BASE_URL` antes de importar el cliente.
Configura `CORS_ORIGIN` en el backend para que coincida con el origen del
servidor estático.

El panel es solo una estructura visual: los módulos mostrados todavía no
cuentan con páginas ni operaciones implementadas.
