const productoModel = require('../../models/almacen/producto.model');

async function listProducts(filters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const modelFilters = {
        ...(filters.search !== undefined ? { search: filters.search } : {}),
        ...(filters.categoriaId !== undefined
            ? { categoriaId: filters.categoriaId }
            : {}),
        ...(filters.activo !== undefined ? { activo: filters.activo } : {}),
    };

    const [items, total] = await Promise.all([
        productoModel.listProducts({
            ...modelFilters,
            page,
            limit,
        }),
        productoModel.countProducts(modelFilters),
    ]);

    return {
        items,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

module.exports = { listProducts };
