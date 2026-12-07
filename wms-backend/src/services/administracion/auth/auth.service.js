const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const authModel = require('../../../models/administracion/auth/auth.model');

const BCRYPT_HASH_PATTERN = /^\$2[aby]\$(0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/;
const PLACEHOLDER_SECRET = 'REEMPLAZAR_POR_UN_SECRETO_ALEATORIO_DE_32_CARACTERES';

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function invalidCredentials() {
    return createError('Usuario o contraseña incorrectos.', 401);
}

async function login({ username, password }) {
    const user = await authModel.findByUsername(username);

    if (!user
        || Number(user.activo) !== 1
        || typeof user.password_hash !== 'string'
        || !BCRYPT_HASH_PATTERN.test(user.password_hash)) {
        throw invalidCredentials();
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
        throw invalidCredentials();
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret === PLACEHOLDER_SECRET || secret.length < 32) {
        throw createError('La autenticación no está configurada correctamente.', 500);
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '8h';
    const token = jwt.sign({}, secret, {
        subject: String(user.id),
        expiresIn,
    });

    return {
        token,
        user: {
            id: user.id,
            username: user.username,
            role: user.role,
        },
    };
}

module.exports = {
    login,
};
