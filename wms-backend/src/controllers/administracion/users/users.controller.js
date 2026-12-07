const usersService = require('../../../services/administracion/users/users.service');

async function listUsers(req, res, next) {
    try {
        const filters = req.validatedQuery;
        const authenticatedUser = req.user;

        const result = await usersService.listUsers({ authenticatedUser, filters });

        return res.status(200).json({
            success: true,
            message: 'Usuarios listados correctamente.',
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

async function createUser(req, res, next) {
    try {
        const userData = req.validatedBody;
        const authenticatedUser = req.user;

        const user = await usersService.createUser({ authenticatedUser, userData });

        return res.status(201).json({
            success: true,
            message: 'Usuario creado correctamente.',
            data: user,
        });
    } catch (error) {
        return next(error);
    }
}

async function getUserById(req, res, next) {
    try {
        const { id } = req.validatedParams;
        const authenticatedUser = req.user;

        const user = await usersService.getUserById({ authenticatedUser, userId: id });

        return res.status(200).json({
            success: true,
            message: 'Usuario obtenido correctamente.',
            data: user,
        });
    } catch (error) {
        return next(error);
    }
}

async function updateUser(req, res, next) {
    try {
        const { id } = req.validatedParams;
        const userData = req.validatedBody;
        const authenticatedUser = req.user;

        const user = await usersService.updateUser({ authenticatedUser, userId: id, userData });

        return res.status(200).json({
            success: true,
            message: 'Usuario actualizado correctamente.',
            data: user,
        });
    } catch (error) {
        return next(error);
    }
}

async function setUserEstado(req, res, next) {
    try {
        const { id } = req.validatedParams;
        const { active } = req.validatedBody;
        const authenticatedUser = req.user;

        const user = await usersService.setUserEstado({ authenticatedUser, userId: id, active });

        return res.status(200).json({
            success: true,
            message: active === 1 ? 'Usuario activado correctamente.' : 'Usuario desactivado correctamente.',
            data: user,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listUsers,
    createUser,
    getUserById,
    updateUser,
    setUserEstado,
};