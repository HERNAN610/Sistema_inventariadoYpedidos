const { isRequiredString } = require('../../common/rules');

function validateLogin(req, res, next) {
    const body = req.body;
    const errors = [];

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({
            success: false,
            message: 'El cuerpo de la solicitud debe ser un objeto JSON.',
            errors: [],
        });
    }

    if (!isRequiredString(body.username, 50)) {
        errors.push({
            field: 'username',
            message: 'Es obligatorio y debe tener como máximo 50 caracteres.',
        });
    }

    if (!isRequiredString(body.password, 72)
        || Buffer.byteLength(body.password, 'utf8') > 72) {
        errors.push({
            field: 'password',
            message: 'Es obligatoria y no debe exceder 72 bytes.',
        });
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Los datos enviados no son válidos.',
            errors,
        });
    }

    return next();
}

module.exports = {
    validateLogin,
};
