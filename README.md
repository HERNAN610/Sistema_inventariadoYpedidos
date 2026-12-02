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

Para revisar las diez cuentas de prueba y sus roles sin modificar la base,
ejecuta desde `wms-backend`:

```powershell
node scripts/restore-test-passwords.js
```

El restablecimiento manual requiere ejecutar después
`node scripts/restore-test-passwords.js --apply`, confirmar la operación y
escribir cada contraseña enmascarada. El script solo acepta la base local
esperada, actualiza `password_hash` y `updated_at`, y registra auditoría en la
misma transacción. No imprime ni guarda contraseñas o hashes. Los hashes no
permiten recuperar las contraseñas originales: el operador debe conocerlas.
No ejecutes `--apply` sin autorización y verificación previa.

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

El frontend es una SPA de HTML, CSS y JavaScript nativo con Hash Routing. Para
servirlo localmente, desde `wms-frontend` ejecuta:

```powershell
python -m http.server 5500
```

Abre `http://localhost:5500`. El cliente de `services/api.js` utiliza por
defecto `http://localhost:3000/api`; para cambiarlo, define
`window.WMS_API_BASE_URL` antes de cargar el módulo principal. Configura
`CORS_ORIGIN` en el backend con el origen exacto del servidor estático. Para el
servidor local en `http://127.0.0.1:5501`, añade ese origen a la lista
separada por comas. En modo distinto de `production`, el backend permite ese
origen local por defecto; en producción debe configurarse explícitamente.

### Inicio de sesión y sesión

La ruta pública es `#/login`; el resto de rutas del Hash Router requiere una
sesión verificada. El formulario envía solo `username` y `password` a
`POST /api/auth/login`. El backend devuelve el JWT en `data.token` y los datos
del usuario en `data.user`. El frontend guarda únicamente el token en
`sessionStorage` y consulta `GET /api/auth/me` para verificar la sesión y
obtener el usuario actual antes de mostrar vistas protegidas. La vigencia la
decide el backend; no se renueva ni se confía en un rol guardado por el
navegador.

El backend actual no emite cookies HttpOnly ni ofrece un endpoint de logout.
Por ello, “Cerrar sesión” elimina el token de la pestaña y no revoca un JWT que
ya haya sido emitido. `sessionStorage` reduce la persistencia frente a
`localStorage`, pero sigue siendo accesible a JavaScript y no protege contra
XSS. El servidor continúa siendo la autoridad de autenticación y permisos; las
guardas del frontend no sustituyen `requireAuth` ni RBAC.

El panel y las demás rutas actuales son vistas estructurales; todavía no
implementan operaciones de inventario, ventas ni administración.
