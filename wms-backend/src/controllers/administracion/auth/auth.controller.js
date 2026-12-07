const authService = require('../../../services/administracion/auth/auth.service');

async function login(req, res) {
    const data = await authService.login(req.body);

    return res.status(200).json({
        success: true,
        message: 'Inicio de sesión correcto.',
        data,
    });
}

function getCurrentUser(req, res) {
    const { id, username, role } = req.user;

    return res.status(200).json({
        success: true,
        message: 'Usuario autenticado.',
        data: {
            user: { id, username, role },
        },
    });
}

module.exports = {
    login,
    getCurrentUser,
};
