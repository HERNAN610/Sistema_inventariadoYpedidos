const jwt = require('jsonwebtoken');

function requireAuth(req, res, next) {
    const authorization = req.get('authorization') || '';
    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Se requiere autenticación.' });
    }

    if (!process.env.JWT_SECRET) {
        return next(new Error('JWT_SECRET no está configurado.'));
    }

    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        return next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            return res.status(401).json({ error: 'El token no es válido o expiró.' });
        }

        return next(error);
    }
}

module.exports = { requireAuth };
