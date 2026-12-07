require('dotenv').config();

const app = require('./src/app');

const requiredVariables = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_NAME'];
const missingVariables = requiredVariables.filter((name) => {
    const value = process.env[name];
    return value === undefined || String(value).trim() === '';
});

if (missingVariables.length > 0) {
    console.warn(`Configuracion incompleta. Faltan: ${missingVariables.join(', ')}`);
}

const configuredPort = Number(process.env.PORT || 3000);
const port = Number.isInteger(configuredPort) && configuredPort > 0
    ? configuredPort
    : 3000;

const server = app.listen(port, () => {
    console.log(`API disponible en el puerto ${port}`);
});

server.on('error', (error) => {
    console.error(`No se pudo iniciar el servidor: ${error.message}`);
    process.exitCode = 1;
});

function shutdown(signal) {
    console.log(`Recibida senal ${signal}. Cerrando servidor...`);
    server.close((error) => {
        if (error) {
            console.error(`Error al cerrar el servidor: ${error.message}`);
            process.exitCode = 1;
        }
        process.exit();
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
