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

const port = Number(process.env.PORT || 3000);

app.listen(port, () => {
    console.log(`API disponible en el puerto ${port}`);
});
