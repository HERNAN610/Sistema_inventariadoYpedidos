const jwt = require('jsonwebtoken');
const authModel = require('../models/administracion/auth/auth.model');

async function requireAuth(req, res, next) {
    const authorization = req.get('authorization') || '';
    const match = authorization.match(/^Bearer\s+([^\s]+)$/i);

    if (!match) {
        return res.status(401).json({
            success: false,
            message: 'Se requiere autenticación.',
        });
    }

    const token = match[1];

    if (!process.env.JWT_SECRET) {
        return next(new Error('JWT_SECRET no está configurado.'));
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const userId = payload.sub || payload.id;

        if (!Number.isInteger(Number(userId))) {
            return res.status(401).json({
                success: false,
                message: 'El token no contiene un usuario válido.',
            });
        }

        const user = await authModel.findActiveUserById(Number(userId));
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'El usuario no existe o está inactivo.',
            });
        }

        req.user = {
            id: user.id,
            username: user.username,
            role: user.role,
        };
        return next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            return res.status(401).json({
                success: false,
                message: 'El token no es válido o expiró.',
            });
        }

        return next(error);
    }
}
module.exports = { requireAuth };
