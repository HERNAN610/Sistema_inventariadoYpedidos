const { PERMISSIONS } = require('../config/permissions');

function authorize(permission) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Se requiere autenticación.',
            });
        }

        if (!Object.prototype.hasOwnProperty.call(PERMISSIONS, permission)) {
            return next(new Error(`Permiso no configurado: ${permission}`));
        }

        const allowedRoles = PERMISSIONS[permission];
        if (!allowedRoles || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: 'No tiene permisos suficientes.',
            });
        }

        return next();
    };
}

module.exports = { authorize };
