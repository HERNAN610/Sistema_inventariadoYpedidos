const proveedorService = require('../../services/almacen/proveedor.service');

async function listProviders(req, res, next) {
    try {
        const data = await proveedorService.listProviders(req.providerQuery);
        return res.status(200).json({
            success: true,
            message: 'Proveedores obtenidos correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function getProviderById(req, res, next) {
    try {
        const data = await proveedorService.getProviderById(req.providerId);
        return res.status(200).json({
            success: true,
            message: 'Proveedor obtenido correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function createProvider(req, res, next) {
    try {
        const data = await proveedorService.createProvider(req.providerData);
        return res.status(201).json({
            success: true,
            message: 'Proveedor creado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function updateProvider(req, res, next) {
    try {
        const data = await proveedorService.updateProvider(
            req.providerId,
            req.providerData,
        );
        return res.status(200).json({
            success: true,
            message: 'Proveedor actualizado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function deactivateProvider(req, res, next) {
    try {
        const data = await proveedorService.deactivateProvider(req.providerId);
        return res.status(200).json({
            success: true,
            message: 'Proveedor desactivado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

async function reactivateProvider(req, res, next) {
    try {
        const data = await proveedorService.reactivateProvider(req.providerId);
        return res.status(200).json({
            success: true,
            message: 'Proveedor reactivado correctamente.',
            data,
        });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listProviders,
    getProviderById,
    createProvider,
    updateProvider,
    deactivateProvider,
    reactivateProvider,
};
