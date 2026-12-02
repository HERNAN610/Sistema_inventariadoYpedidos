const { PERMISSIONS } = require('../config/permissions');

function authorize(permission) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Se requiere autenticación.',
                errors: [],
            });
        }

        if (!Object.prototype.hasOwnProperty.call(PERMISSIONS, permission)) {
            const error = new Error(`Permiso no configurado: ${permission}`);
            error.statusCode = 500;
            return next(error);
        }

        const allowedRoles = PERMISSIONS[permission];
        if (!Array.isArray(allowedRoles)) {
            const error = new Error(`Configuración inválida para el permiso: ${permission}`);
            error.statusCode = 500;
            return next(error);
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: 'No tiene permisos suficientes.',
                errors: [],
            });
        }

        return next();
    };
}

module.exports = { authorize };
