# Estándares de API y componentes transversales

## Respuestas HTTP

Respuesta exitosa con contenido:

```json
{
  "success": true,
  "message": "Operación realizada correctamente.",
  "data": {}
}
```

Respuesta de error:

```json
{
  "success": false,
  "message": "No se pudo completar la operación.",
  "errors": []
}
```

Validaciones devuelven errores estructurados por campo en `errors`. Los errores
internos se registran en el servidor durante desarrollo y se responden con un
mensaje genérico; no se exponen SQL, stack traces, credenciales ni secretos.

| Código | Uso |
| --- | --- |
| 200 | Consulta, login o actualización correcta con respuesta |
| 201 | Recurso creado |
| 204 | Operación correcta sin contenido |
| 400 | Cuerpo, parámetro o formato incorrecto |
| 401 | Falta autenticación, token inválido/expirado o credenciales inválidas |
| 403 | Usuario autenticado sin permiso |
| 404 | Ruta o recurso no encontrado |
| 409 | Conflicto de estado o unicidad |
| 422 | Datos sintácticamente válidos pero semánticamente no aceptables, si aplica |
| 429 | Límite de solicitudes excedido |
| 500 | Error interno no esperado |
| 503 | Servicio temporalmente no disponible, como MySQL durante health check |

Las respuestas de salud conservan `status` y `database` por compatibilidad y
también devuelven `success`, `message`, `data` y `errors`.

## Autenticación

`POST /api/auth/login` recibe `username` (máximo 50 caracteres) y `password`
(máximo 72 bytes UTF-8). El endpoint busca el usuario por `username`, comprueba
`activo`, verifica `password_hash` usando `bcrypt.compare` y obtiene el rol
actual mediante la relación existente entre `usuarios` y `roles`.

La respuesta exitosa contiene `data.token` y `data.user` con `id`, `username` y
`role`. Nunca contiene el hash. Los errores de usuario inexistente, inactivo,
hash inválido o contraseña incorrecta usan el mismo `401`.

El token se firma con `JWT_SECRET`, expira según `JWT_EXPIRES_IN` (por defecto
`8h`) y lleva el ID como `sub`. El rol no se acepta del frontend ni se considera
autoridad en el token. `requireAuth` verifica firma y expiración y consulta el
usuario activo y su rol vigente en MySQL en cada solicitud protegida.

`GET /api/auth/me` aplica ese middleware y responde únicamente con los campos
`id`, `username` y `role` de `req.user`. El rol es el cargado desde MySQL; se
ignoran datos de rol o usuario incluidos en el token.

Los valores de ejemplo en `DB_Minimarket.sql` son marcadores de hash inválidos;
no hay contraseña demo. Para probar en una base local separada:

```powershell
node -e "require('bcrypt').hash('clave-local-de-prueba', 12).then(console.log)"
```

Actualiza manualmente `password_hash` de un usuario de esa base con el resultado.
No cambies el SQL oficial ni reutilices credenciales locales en producción.

Configura un secreto aleatorio para `JWT_SECRET`; el marcador de `.env.example`
no se puede usar para firmar tokens. Mantén `.env` fuera de Git.

## Matriz RBAC

`src/config/permissions.js` es la única fuente de roles y permisos. No hay
comodines. Cada middleware usa `authorize('recurso.operacion')`. Un permiso no
configurado es un error de configuración (500), no una concesión implícita.
Un rol autenticado no incluido recibe 403; sin `req.user` se responde 401.

Los roles son `ADMINISTRADOR`, `SUPERVISOR`, `ALMACENERO`, `CAJERO`, `AUDITOR`,
`ENCARGADO_COMPRAS`, `GERENTE`, `ASISTENTE`, `RESPONSABLE_CAJA` y `CONSULTOR`.
La matriz vigente:

| Permiso | Roles autorizados |
| --- | --- |
| `dashboard.ver` | Todos los roles |
| `usuarios.listar` | ADMINISTRADOR, SUPERVISOR, AUDITOR, GERENTE |
| `usuarios.crear` | ADMINISTRADOR |
| `usuarios.editar` | ADMINISTRADOR |
| `usuarios.desactivar` | ADMINISTRADOR |
| `usuarios.administrar` | ADMINISTRADOR |
| `roles.listar` | ADMINISTRADOR |
| `roles.administrar` | ADMINISTRADOR |
| `auditorias.listar` | ADMINISTRADOR, SUPERVISOR, AUDITOR, GERENTE |
| `reportes.ver` | ADMINISTRADOR, SUPERVISOR, AUDITOR, GERENTE, CONSULTOR |
| `reportes.compras.ver` | ADMINISTRADOR, SUPERVISOR, ENCARGADO_COMPRAS, GERENTE, CONSULTOR |
| `reportes.caja.ver` | ADMINISTRADOR, SUPERVISOR, RESPONSABLE_CAJA, GERENTE, CONSULTOR |
| `productos.listar` | ADMINISTRADOR, SUPERVISOR, ALMACENERO, CAJERO, AUDITOR, ENCARGADO_COMPRAS, GERENTE, ASISTENTE, CONSULTOR |
| `productos.crear` | ADMINISTRADOR, SUPERVISOR, ALMACENERO |
| `productos.editar` | ADMINISTRADOR, SUPERVISOR, ALMACENERO |
| `productos.anular` | ADMINISTRADOR, SUPERVISOR |
| `categorias.listar` | ADMINISTRADOR, SUPERVISOR, ALMACENERO, AUDITOR, ENCARGADO_COMPRAS, GERENTE, ASISTENTE, CONSULTOR |
| `categorias.crear` | ADMINISTRADOR, SUPERVISOR |
| `categorias.editar` | ADMINISTRADOR, SUPERVISOR |
| `categorias.anular` | ADMINISTRADOR, SUPERVISOR |
| `proveedores.listar` | ADMINISTRADOR, SUPERVISOR, ALMACENERO, AUDITOR, ENCARGADO_COMPRAS, GERENTE, CONSULTOR |
| `proveedores.crear` | ADMINISTRADOR, SUPERVISOR, ENCARGADO_COMPRAS |
| `proveedores.editar` | ADMINISTRADOR, SUPERVISOR, ENCARGADO_COMPRAS |
| `proveedores.anular` | ADMINISTRADOR, SUPERVISOR |
| `ingresos.listar` | ADMINISTRADOR, SUPERVISOR, ALMACENERO, AUDITOR, ENCARGADO_COMPRAS, GERENTE, CONSULTOR |
| `ingresos.crear` | ADMINISTRADOR, SUPERVISOR, ALMACENERO, ENCARGADO_COMPRAS |
| `ingresos.editar` | ADMINISTRADOR, SUPERVISOR, ENCARGADO_COMPRAS |
| `ingresos.anular` | ADMINISTRADOR, SUPERVISOR |
| `inventario.listar` | ADMINISTRADOR, SUPERVISOR, ALMACENERO, CAJERO, AUDITOR, ENCARGADO_COMPRAS, GERENTE, ASISTENTE, CONSULTOR |
| `inventario.ajustar` | ADMINISTRADOR, SUPERVISOR, ALMACENERO |
| `kardex.listar` | ADMINISTRADOR, SUPERVISOR, ALMACENERO, AUDITOR, ENCARGADO_COMPRAS, GERENTE, CONSULTOR |
| `ventas.listar` | ADMINISTRADOR, SUPERVISOR, CAJERO, AUDITOR, GERENTE, ASISTENTE, CONSULTOR |
| `ventas.crear` | ADMINISTRADOR, SUPERVISOR, CAJERO |
| `ventas.editar` | ADMINISTRADOR, SUPERVISOR |
| `ventas.anular` | ADMINISTRADOR, SUPERVISOR |
| `cajas.listar` | ADMINISTRADOR, SUPERVISOR, CAJERO, AUDITOR, GERENTE, RESPONSABLE_CAJA, CONSULTOR |
| `cajas.crear` | ADMINISTRADOR, SUPERVISOR, RESPONSABLE_CAJA |
| `cajas.editar` | ADMINISTRADOR, SUPERVISOR, RESPONSABLE_CAJA |
| `cajas.anular` | ADMINISTRADOR |
| `turnos.listar` | ADMINISTRADOR, SUPERVISOR, CAJERO, AUDITOR, GERENTE, RESPONSABLE_CAJA, CONSULTOR |
| `turnos.crear` | ADMINISTRADOR, SUPERVISOR, CAJERO, RESPONSABLE_CAJA |
| `turnos.editar` | ADMINISTRADOR, SUPERVISOR, RESPONSABLE_CAJA |
| `turnos.cerrar` | ADMINISTRADOR, SUPERVISOR, RESPONSABLE_CAJA |
| `metodos_pago.listar` | ADMINISTRADOR, SUPERVISOR, CAJERO, AUDITOR, GERENTE, ASISTENTE, RESPONSABLE_CAJA, CONSULTOR |
| `metodos_pago.administrar` | ADMINISTRADOR |
| `pagos.listar` | ADMINISTRADOR, SUPERVISOR, CAJERO, AUDITOR, GERENTE, ASISTENTE, RESPONSABLE_CAJA, CONSULTOR |
| `pagos.crear` | ADMINISTRADOR, SUPERVISOR, CAJERO |
| `pagos.editar` | ADMINISTRADOR, SUPERVISOR |
| `pagos.anular` | ADMINISTRADOR, SUPERVISOR |
| `movimientos_caja.listar` | ADMINISTRADOR, SUPERVISOR, CAJERO, AUDITOR, GERENTE, RESPONSABLE_CAJA, CONSULTOR |
| `movimientos_caja.crear` | ADMINISTRADOR, RESPONSABLE_CAJA |
| `movimientos_caja.editar` | ADMINISTRADOR, RESPONSABLE_CAJA |
| `movimientos_caja.anular` | ADMINISTRADOR, RESPONSABLE_CAJA |

La matriz aplica también a acciones desde cualquier caja: el permiso de `CAJERO`
para crear ventas no está ligado a una caja asignada.

## Validación de entradas

Las reglas comunes de `validators/common/rules.js` cubren identificadores
positivos, cadenas y longitudes, cantidades, números, importes con hasta dos
decimales, fechas ISO, paginación acotada y términos de búsqueda sin caracteres
de control. Las validaciones específicas permanecen en la carpeta del módulo.
Los validadores no consultan SQL ni cambian silenciosamente el significado de
los datos.

## Auditoría

El modelo `models/administracion/audit.model.js` usa exclusivamente las columnas
reales de `auditorias`: `usuario_id`, `accion`, `tabla_afectada`, `registro_id`,
`descripcion`, `datos_anteriores`, `datos_nuevos`, `ip_origen` y `estado`. La
fecha la asigna el default existente de la tabla. El servicio reutilizable
`services/administracion/audit.service.js` admite un executor para compartir una
transacción con futuras operaciones de almacén o caja.

Registra la identidad del actor, la acción, recurso y registro cuando existan.
En anulaciones, registra acción/estado y datos anteriores/nuevos según la
operación futura. El servicio elimina de estructuras JSON cualquier clave de
contraseña, hash, token, secreto o credencial. No pases secretos en descripciones.
Errores de auditoría se propagan para no reportar una operación como exitosa si
su registro requerido falló.

## Transacciones

`config/db.js` exporta un pool único y `pool.withTransaction(work)`. Los Services
coordinan la transacción y pasan la misma conexión a cada Model:

```js
return pool.withTransaction(async (connection) => {
    const ingresoId = await ingresoModel.create(data, connection);
    await detalleIngresoModel.createMany(ingresoId, items, connection);
    await auditService.recordAudit(auditData, connection);
    return ingresoId;
});
```

No agregues SQL al ejemplo de Service: el SQL debe vivir en el Model. Ante un
error, la conexión revierte y siempre se libera. Si también falla el rollback,
se propagan ambos errores para diagnóstico interno.

Los flujos futuros que deben coordinarse en una transacción incluyen:

- Ingreso y detalles de ingreso, existencias y movimiento de almacén.
- Venta y detalles, pagos y movimientos de caja/almacén.
- Registro de pagos y su movimiento de caja.
- Ajuste de existencias y kardex.
- Anulación de operaciones con su trazabilidad y auditoría.

No se implementa aún ninguno de esos flujos de negocio.

## Pruebas

Desde `wms-backend`, ejecuta `npm run check` y `npm test`. Las pruebas de login
y autorización simulan el modelo de usuario; las pruebas de auditoría y
transacciones usan executors falsos. Por tanto, esos casos no requieren la base
de datos real. La consulta real del endpoint de salud necesita MySQL y devuelve
503 si no está disponible.

No existen credenciales válidas para los hashes marcadores de la base oficial.
