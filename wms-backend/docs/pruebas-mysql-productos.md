# Pruebas de integración MySQL: Productos

Estas pruebas son independientes de `npm test`. No ejecutar la importación ni
la suite con la base principal.

## Preparación manual

1. Con una cuenta administrativa distinta de `root` y de la cuenta del `.env`
   principal, provisionar lo siguiente. El marcador de contraseña es solo un
   placeholder: reemplazarlo por un secreto aleatorio fuera del repositorio.

   ```sql
   CREATE DATABASE wms_product_test
       CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
   CREATE USER 'wms_product_test_user'@'localhost'
       IDENTIFIED BY '<replace-with-a-random-test-password>';
   GRANT SELECT, INSERT, UPDATE, DELETE
       ON wms_product_test.* TO 'wms_product_test_user'@'localhost';
   ```

2. Seleccionar explícitamente `wms_product_test`, confirmar `SELECT DATABASE()`
   y cargar `tests/fixtures/producto-test-schema.sql` con una cuenta de
   preparación que pueda crear tablas. El fixture no contiene `CREATE DATABASE`,
   `USE` ni datos de `DB_Minimarket.sql`; está diseñado para un esquema vacío.

   Desde `cmd.exe`, por ejemplo:

   ```text
   mysql --host=127.0.0.1 --user=<schema-preparer> --password --database=wms_product_test < tests\fixtures\producto-test-schema.sql
   ```

   La cuenta de preparación se usa solo para instalar las tablas y fixtures; no
   se configura para ejecutar las pruebas.
3. Copiar `.env.test.example` a `.env.test` y completar solamente la contraseña
   asignada al usuario exclusivo de pruebas. No copiar ni modificar `.env`.
4. Antes de ejecutar la suite, confirmar con `SELECT DATABASE()` que la sesión
   devuelve exactamente `wms_product_test`.

La suite vuelve a comprobar el nombre de la base, la cuenta conectada y los
permisos antes de cada solicitud y antes de limpiar datos. Falla cerrada si el
esquema, usuario, host o grants no coinciden. El JWT de la suite es una clave
fija exclusiva para pruebas y no se utiliza para iniciar sesión.

## Ejecución

Desde `wms-backend`:

```powershell
npm run test:mysql
```

La suite crea productos con un prefijo aleatorio por test y elimina únicamente
esos productos y las auditorías asociadas al terminar cada caso. Conserva los
fixtures. `npm test` ejecuta la suite unitaria/mock, no esta suite MySQL.
