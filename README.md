# Sistema de inventario y pedidos

Base del sistema web para una bodega o minimarket. El proyecto separa una API
REST en Node.js/Express del frontend estático en HTML, CSS y JavaScript nativo.
Las funcionalidades de inventario, pedidos y administración se implementarán
por módulos; todavía no hay controladores ni operaciones de negocio.

## Estructura

```text
Sistema_inventariadoYpedidos/
├── README.md
├── wms-backend/
│   ├── src/
│   │   ├── config/        # Conexión compartida a MySQL
│   │   ├── controllers/   # Controladores de los módulos (pendientes)
│   │   ├── middlewares/   # Verificación JWT y errores
│   │   ├── routes/        # Rutas de API
│   │   └── index.js       # Configuración e inicio de Express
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

Requiere Node.js 20 o superior y MySQL. Desde `wms-backend`, instala las
dependencias declaradas y crea la configuración local:

```powershell
npm install
Copy-Item .env.example .env
npm start
```

Completa `.env` con la configuración de tu entorno antes de conectar la base de
datos. El endpoint inicial `GET /api/health` confirma que la API está activa y
reporta de forma controlada si existe conexión con MySQL.

Las tablas existentes y la base de datos `db_inventario_pedidos_bodega` no se
modificaron.
No se incluyen migraciones ni credenciales reales.

## Frontend

Sirve `wms-frontend` desde un servidor web estático y abre `index.html`. El
cliente de `services/api.js` utiliza por defecto `http://localhost:3000/api`;
para cambiarlo, define `window.WMS_API_BASE_URL` antes de importar el cliente.
Configura `CORS_ORIGIN` en el backend para que coincida con el origen del
servidor estático.

El panel es solo una estructura visual: los módulos mostrados todavía no
cuentan con páginas ni operaciones implementadas.
