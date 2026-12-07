require('dotenv').config();

const bcrypt = require('bcrypt');
const os = require('node:os');
const { StringDecoder } = require('node:string_decoder');
const pool = require('../src/config/db');
const auditService = require('../src/services/administracion/audit.service');

const EXPECTED_DATABASE = 'db_inventario_pedidos_bodega';
const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const BCRYPT_COST = 12;
const EXPECTED_ACCOUNTS = new Map([
    ['admin', 'ADMINISTRADOR'],
    ['supervisor01', 'SUPERVISOR'],
    ['almacen01', 'ALMACENERO'],
    ['cajero01', 'CAJERO'],
    ['auditor01', 'AUDITOR'],
    ['compras01', 'ENCARGADO_COMPRAS'],
    ['gerente01', 'GERENTE'],
    ['asistente01', 'ASISTENTE'],
    ['caja02', 'RESPONSABLE_CAJA'],
    ['consulta01', 'CONSULTOR'],
]);

const REQUIRED_COLUMNS = {
    usuarios: [
        'id',
        'username',
        'rol_id',
        'activo',
        'password_hash',
        'updated_at',
    ],
    auditorias: [
        'id',
        'usuario_id',
        'accion',
        'tabla_afectada',
        'registro_id',
        'descripcion',
        'datos_anteriores',
        'datos_nuevos',
        'ip_origen',
        'estado',
        'fecha_auditoria',
    ],
};

function assertLocalTarget() {
    const host = String(process.env.DB_HOST || 'localhost').toLowerCase();
    if (!ALLOWED_LOCAL_HOSTS.has(host)) {
        throw new Error('La configuración no apunta a un host local.');
    }
}

function isBcryptCost12Format(row) {
    return row.hashLength === 60
        && ['$2a$', '$2b$', '$2y$'].includes(row.hashPrefix)
        && row.hashCost === String(BCRYPT_COST);
}

async function inspectDatabase(executor = pool, lockAccounts = false) {
    assertLocalTarget();

    const [[databaseRow]] = await executor.query(
        'SELECT DATABASE() AS selectedDatabase',
    );
    if (databaseRow.selectedDatabase !== EXPECTED_DATABASE) {
        throw new Error('La base seleccionada no coincide con la base local esperada.');
    }

    const [tableRows] = await executor.execute(
        `SELECT TABLE_NAME AS tableName, ENGINE AS engine
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME IN ('usuarios', 'auditorias')`,
    );
    const engines = new Map(tableRows.map((row) => [row.tableName, row.engine]));
    if (engines.get('usuarios') !== 'InnoDB'
        || engines.get('auditorias') !== 'InnoDB') {
        throw new Error('Las tablas deben usar InnoDB para garantizar el rollback.');
    }

    const [columnRows] = await executor.execute(
        `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName,
                EXTRA AS extra, IS_NULLABLE AS nullable,
                COLUMN_DEFAULT AS defaultValue
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME IN ('usuarios', 'auditorias')`,
    );
    const columnsByTable = new Map([
        ['usuarios', new Set()],
        ['auditorias', new Set()],
    ]);
    for (const row of columnRows) {
        columnsByTable.get(row.tableName)?.add(row.columnName);
    }

    const missingColumns = [];
    for (const [tableName, requiredColumns] of Object.entries(REQUIRED_COLUMNS)) {
        for (const columnName of requiredColumns) {
            if (!columnsByTable.get(tableName)?.has(columnName)) {
                missingColumns.push(`${tableName}.${columnName}`);
            }
        }
    }
    if (missingColumns.length > 0) {
        throw new Error('El esquema no contiene todas las columnas requeridas.');
    }
    const auditId = columnRows.find((row) => (
        row.tableName === 'auditorias' && row.columnName === 'id'
    ));
    const auditTimestamp = columnRows.find((row) => (
        row.tableName === 'auditorias' && row.columnName === 'fecha_auditoria'
    ));
    const auditActor = columnRows.find((row) => (
        row.tableName === 'auditorias' && row.columnName === 'usuario_id'
    ));
    if (!auditId?.extra.includes('auto_increment')
        || auditTimestamp?.nullable !== 'NO'
        || auditTimestamp.defaultValue === null
        || auditActor?.nullable !== 'YES') {
        throw new Error('El esquema de auditoría no permite la inserción esperada.');
    }

    const usernames = [...EXPECTED_ACCOUNTS.keys()];
    const placeholders = usernames.map(() => '?').join(', ');
    const lockClause = lockAccounts ? ' FOR UPDATE' : '';
    const [rows] = await executor.execute(
        `SELECT u.id, u.username, u.rol_id AS roleId, u.activo AS active,
                r.nombre_rol AS roleName,
                CHAR_LENGTH(u.password_hash) AS hashLength,
                SUBSTRING(u.password_hash, 1, 4) AS hashPrefix,
                SUBSTRING(u.password_hash, 5, 2) AS hashCost
         FROM usuarios u
         LEFT JOIN roles r ON r.id = u.rol_id
         WHERE u.username IN (${placeholders})
         ORDER BY u.id${lockClause}`,
        usernames,
    );
    const [[countRow]] = await executor.query(
        'SELECT COUNT(*) AS userCount FROM usuarios',
    );

    const accounts = [...EXPECTED_ACCOUNTS].map(([username, expectedRole]) => {
        const row = rows.find((account) => account.username === username);
        if (!row) {
            return {
                username,
                expectedRole,
                found: false,
                roleMatches: false,
                active: false,
                bcryptCost12Format: false,
            };
        }

        return {
            id: row.id,
            username: row.username,
            roleId: row.roleId,
            expectedRole,
            actualRole: row.roleName,
            found: true,
            roleMatches: row.roleName === expectedRole,
            active: Boolean(row.active),
            bcryptCost12Format: isBcryptCost12Format(row),
        };
    });

    const ready = rows.length === EXPECTED_ACCOUNTS.size
        && accounts.length === EXPECTED_ACCOUNTS.size
        && accounts.every((account) => (
            account.found && account.roleMatches && account.active
        ));

    return {
        database: databaseRow.selectedDatabase,
        totalUsers: countRow.userCount,
        foundExpectedCount: rows.length,
        accounts,
        ready,
    };
}

function printDiagnostic(report) {
    console.log(`Diagnóstico de solo lectura — base: ${report.database}`);
    console.log(`Usuarios totales: ${report.totalUsers}`);
    console.log('Cuentas esperadas:');

    for (const account of report.accounts) {
        if (!account.found) {
            console.log(
                `- ${account.username}: NO ENCONTRADA (rol esperado: ${account.expectedRole})`,
            );
            continue;
        }

        const hashStatus = account.bcryptCost12Format
            ? 'formato bcrypt costo 12'
            : 'requiere restablecimiento';
        const roleStatus = account.roleMatches
            ? account.actualRole
            : `rol incorrecto: ${account.actualRole || 'sin rol'}`;
        const activeStatus = account.active ? 'activa' : 'inactiva';
        console.log(
            `- id=${account.id} ${account.username}: ${roleStatus}; ${activeStatus}; ${hashStatus}; incluida en la aplicación solicitada`,
        );
    }

    console.log(
        'Nota: un formato bcrypt válido no confirma cuál era la contraseña original.',
    );
    console.log(
        report.ready
            ? 'Resultado: cuentas y roles listos para una aplicación explícita.'
            : 'Resultado: bloqueado; hay cuentas ausentes, inactivas o con rol distinto.',
    );
    console.log(
        'La simulación no modifica usuarios ni genera registros de auditoría.',
    );
}

function readMasked(prompt) {
    return new Promise((resolve, reject) => {
        const input = process.stdin;
        const output = process.stdout;
        if (!input.isTTY || typeof input.setRawMode !== 'function') {
            reject(new Error('Se requiere una terminal interactiva para la entrada enmascarada.'));
            return;
        }

        const decoder = new StringDecoder('utf8');
        const wasRaw = Boolean(input.isRaw);
        let value = '';
        let finished = false;

        const cleanup = () => {
            if (finished) return;
            finished = true;
            input.removeListener('data', onData);
            input.removeListener('end', onEnd);
            input.setRawMode(wasRaw);
            output.write('\n');
        };

        const onEnd = () => {
            cleanup();
            reject(new Error('La entrada de la terminal terminó inesperadamente.'));
        };

        const onData = (chunk) => {
            for (const character of decoder.write(chunk)) {
                if (character === '\r' || character === '\n') {
                    cleanup();
                    resolve(value);
                    return;
                }
                if (character === '\u0003' || character === '\u0004') {
                    cleanup();
                    reject(new Error('Entrada cancelada por el operador.'));
                    return;
                }
                if (character === '\u0008' || character === '\u007f') {
                    const characters = Array.from(value);
                    if (characters.length > 0) {
                        characters.pop();
                        value = characters.join('');
                        output.write('\b \b');
                    }
                    continue;
                }
                if (character.codePointAt(0) >= 32) {
                    value += character;
                    output.write('*');
                }
            }
        };

        try {
            output.write(prompt);
            input.setRawMode(true);
            input.resume();
            input.on('data', onData);
            input.once('end', onEnd);
        } catch {
            cleanup();
            reject(new Error('No se pudo activar la entrada enmascarada.'));
        }
    });
}

async function collectPasswords() {
    const passwords = [];
    try {
        for (const username of EXPECTED_ACCOUNTS.keys()) {
            const password = await readMasked(`Contraseña para ${username}: `);
            if (Buffer.byteLength(password, 'utf8') < 1
                || Buffer.byteLength(password, 'utf8') > 72) {
                throw new Error('Cada contraseña debe ocupar entre 1 y 72 bytes UTF-8.');
            }
            passwords.push(password);
        }

        if (new Set(passwords).size !== EXPECTED_ACCOUNTS.size) {
            throw new Error('Las diez contraseñas deben ser distintas.');
        }
        return passwords;
    } catch (error) {
        passwords.fill('');
        throw error;
    }
}

async function applyPasswordReset(initialReport) {
    if (!initialReport.ready) {
        throw new Error('No se puede aplicar: la verificación de cuentas no pasó.');
    }

    const confirmation = await readMasked(
        `Escriba RESTABLECER 10 CUENTAS para ${initialReport.database}: `,
    );
    if (confirmation !== 'RESTABLECER 10 CUENTAS') {
        throw new Error('Confirmación no válida; no se aplicaron cambios.');
    }

    const passwords = await collectPasswords();
    const hashes = [];
    try {
        for (const password of passwords) {
            hashes.push(await bcrypt.hash(password, BCRYPT_COST));
        }

        const operator = os.userInfo().username
            .replace(/[\r\n]/g, ' ')
            .slice(0, 200);
        const accountResults = await pool.withTransaction(async (connection) => {
            const currentReport = await inspectDatabase(connection, true);
            if (!currentReport.ready) {
                throw new Error('Las cuentas cambiaron desde el diagnóstico inicial.');
            }

            const results = [];
            for (const [index, account] of currentReport.accounts.entries()) {
                const [updateResult] = await connection.execute(
                    `UPDATE usuarios
                     SET password_hash = ?, updated_at = UTC_TIMESTAMP()
                     WHERE id = ? AND username = ? AND rol_id = ?`,
                    [
                        hashes[index],
                        account.id,
                        account.username,
                        account.roleId,
                    ],
                );
                if (updateResult.affectedRows !== 1) {
                    throw new Error('No se pudo actualizar exactamente una cuenta esperada.');
                }

                await auditService.recordAudit({
                    usuarioId: null,
                    accion: 'RESTABLECER_PASSWORD',
                    tablaAfectada: 'usuarios',
                    registroId: account.id,
                    descripcion: `Restablecimiento manual de cuenta de prueba. Operador local: ${operator}.`,
                    datosAnteriores: null,
                    datosNuevos: null,
                    ipOrigen: '127.0.0.1',
                    estado: 'EXITOSO',
                }, connection);
                results.push({ id: account.id, username: account.username });
            }
            return results;
        });

        console.log('Transacción confirmada. Cuentas actualizadas:');
        for (const account of accountResults) {
            console.log(`- id=${account.id} ${account.username}: actualizado; auditoría registrada`);
        }
    } finally {
        passwords.fill('');
        hashes.fill('');
    }
}

async function main() {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length === 1 && args[0] !== '--apply')) {
        throw new Error('Uso: node scripts/restore-test-passwords.js [--apply]');
    }

    const report = await inspectDatabase();
    printDiagnostic(report);
    if (args[0] === '--apply') {
        await applyPasswordReset(report);
    }
}

if (require.main === module) {
    main()
        .catch((error) => {
            const message = error.message === 'Entrada cancelada por el operador.'
                ? 'Proceso cancelado; no se confirmó ninguna actualización.'
                : 'Proceso abortado. No se mostrarán detalles que puedan exponer datos sensibles.';
            console.error(message);
            if (error.code) {
                console.error(`Código de error: ${error.code}`);
            }
            process.exitCode = 1;
        })
        .finally(async () => {
            try {
                await pool.end();
            } catch {
                console.error('No se pudo cerrar el pool de conexiones.');
            }
        });
}
