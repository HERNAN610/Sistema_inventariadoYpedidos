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
Requiere Node.js 20 o superior y MySQL 8. Desde `wms-backend`:

```powershell
npm install
Copy-Item .env.example .env
npm run check
npm test
npm start
```

Complete `.env` con los datos de MySQL. Importa `DB_Minimarket.sql` antes de
usar datos reales. El archivo SQL no se modifica desde el código.

`GET /api/health` responde `200` con MySQL disponible y `503` si no lo está.
Las consultas SQL parametrizadas residen en Models. Las transacciones se coordinan
desde Services mediante el pool central o el helper `withTransaction`.

Para agregar un módulo:

1. Cree carpetas internas por área en routes, controllers, services y models.
2. Implemente el SQL parametrizado solo en el Model.
3. Coordine la lógica de negocio en el Service.
4. El Controller solo traduce HTTP a llamadas de Service.
5. Exportar el Router y registrarlo únicamente en `src/routes/index.routes.js`.
6. Proteja rutas con `requireAuth` y `authorize('permiso')`.

La arquitectura preparada distingue `401` para autenticación fallida y `403`
para usuarios autenticados sin permisos suficientes. La información del usuario
activo y su rol actual se consulta en MySQL; no se confía exclusivamente en el JWT.

## Frontend

Sirve `wms-frontend` desde un servidor web estático y abre `index.html`. El
cliente de `services/api.js` utiliza por defecto `http://localhost:3000/api`;
para cambiarlo, define `window.WMS_API_BASE_URL` antes de importar el cliente.
Configura `CORS_ORIGIN` en el backend para que coincida con el origen del
servidor estático.

El panel es solo una estructura visual: los módulos mostrados todavía no
cuentan con páginas ni operaciones implementadas.
