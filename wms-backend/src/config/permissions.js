
const ROLES = Object.freeze({
    ADMINISTRADOR: 'ADMINISTRADOR',
    SUPERVISOR: 'SUPERVISOR',
    ALMACENERO: 'ALMACENERO',
    CAJERO: 'CAJERO',
    AUDITOR: 'AUDITOR',
    ENCARGADO_COMPRAS: 'ENCARGADO_COMPRAS',
    GERENTE: 'GERENTE',
    ASISTENTE: 'ASISTENTE',
    RESPONSABLE_CAJA: 'RESPONSABLE_CAJA',
    CONSULTOR: 'CONSULTOR',
});

// Helper para mantener congeladas las listas de roles.
const roles = (...items) => Object.freeze(items);

const PERMISSIONS = Object.freeze({

    // =====================================================
    // ADMINISTRACIÓN
    // =====================================================

    'dashboard.ver': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.ENCARGADO_COMPRAS,
        ROLES.GERENTE,
        ROLES.ASISTENTE,
        ROLES.RESPONSABLE_CAJA,
        ROLES.CONSULTOR,
    ),

    'usuarios.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.AUDITOR,
        ROLES.GERENTE,
    ),

    'usuarios.crear': roles(ROLES.ADMINISTRADOR),
    'usuarios.editar': roles(ROLES.ADMINISTRADOR),
    'usuarios.desactivar': roles(ROLES.ADMINISTRADOR),
    'usuarios.administrar': roles(ROLES.ADMINISTRADOR),

    'roles.listar': roles(ROLES.ADMINISTRADOR),
    'roles.administrar': roles(ROLES.ADMINISTRADOR),

    'auditorias.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.AUDITOR,
        ROLES.GERENTE,
    ),

    'reportes.ver': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.AUDITOR,
        ROLES.GERENTE,
        ROLES.CONSULTOR,
    ),

    'reportes.compras.ver': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ENCARGADO_COMPRAS,
        ROLES.GERENTE,
        ROLES.CONSULTOR,
    ),

    'reportes.caja.ver': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.RESPONSABLE_CAJA,
        ROLES.GERENTE,
        ROLES.CONSULTOR,
    ),

    // =====================================================
    // ALMACÉN: PRODUCTOS
    // =====================================================

    'productos.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.ENCARGADO_COMPRAS,
        ROLES.GERENTE,
        ROLES.ASISTENTE,
        ROLES.CONSULTOR,
    ),

    'productos.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
    ),

    'productos.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
    ),

    'productos.anular': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    // =====================================================
    // ALMACÉN: CATEGORÍAS
    // =====================================================

    'categorias.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
        ROLES.AUDITOR,
        ROLES.ENCARGADO_COMPRAS,
        ROLES.GERENTE,
        ROLES.ASISTENTE,
        ROLES.CONSULTOR,
    ),

    'categorias.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    'categorias.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    'categorias.anular': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    // =====================================================
    // ALMACÉN: PROVEEDORES
    // =====================================================

    'proveedores.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
        ROLES.AUDITOR,
        ROLES.ENCARGADO_COMPRAS,
        ROLES.GERENTE,
        ROLES.CONSULTOR,
    ),

    'proveedores.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ENCARGADO_COMPRAS,
    ),

    'proveedores.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ENCARGADO_COMPRAS,
    ),

    'proveedores.anular': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    // =====================================================
    // ALMACÉN: INGRESOS DE MERCANCÍA
    // =====================================================

    'ingresos.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
        ROLES.AUDITOR,
        ROLES.ENCARGADO_COMPRAS,
        ROLES.GERENTE,
        ROLES.CONSULTOR,
    ),

    'ingresos.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
        ROLES.ENCARGADO_COMPRAS,
    ),

    'ingresos.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ENCARGADO_COMPRAS,
    ),

    'ingresos.anular': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    // =====================================================
    // ALMACÉN: INVENTARIO Y KARDEX
    // =====================================================

    'inventario.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.ENCARGADO_COMPRAS,
        ROLES.GERENTE,
        ROLES.ASISTENTE,
        ROLES.CONSULTOR,
    ),

    'inventario.ajustar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
    ),

    'kardex.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.ALMACENERO,
        ROLES.AUDITOR,
        ROLES.ENCARGADO_COMPRAS,
        ROLES.GERENTE,
        ROLES.CONSULTOR,
    ),

    // =====================================================
    // VENTAS
    // =====================================================

    'ventas.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.GERENTE,
        ROLES.ASISTENTE,
        ROLES.CONSULTOR,
    ),

    'ventas.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
    ),

    'ventas.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    'ventas.anular': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    // =====================================================
    // CAJAS
    // =====================================================

    'cajas.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.GERENTE,
        ROLES.RESPONSABLE_CAJA,
        ROLES.CONSULTOR,
    ),

    'cajas.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.RESPONSABLE_CAJA,
    ),

    'cajas.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.RESPONSABLE_CAJA,
    ),

    'cajas.anular': roles(ROLES.ADMINISTRADOR),

    // =====================================================
    // TURNOS DE CAJA
    // =====================================================

    'turnos.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.GERENTE,
        ROLES.RESPONSABLE_CAJA,
        ROLES.CONSULTOR,
    ),

    'turnos.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
        ROLES.RESPONSABLE_CAJA,
    ),

    'turnos.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.RESPONSABLE_CAJA,
    ),

    'turnos.cerrar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.RESPONSABLE_CAJA,
    ),

    // =====================================================
    // MÉTODOS DE PAGO
    // =====================================================

    'metodos_pago.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.GERENTE,
        ROLES.ASISTENTE,
        ROLES.RESPONSABLE_CAJA,
        ROLES.CONSULTOR,
    ),

    'metodos_pago.administrar': roles(ROLES.ADMINISTRADOR),

    // =====================================================
    // PAGOS DE VENTAS
    // =====================================================

    'pagos.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.GERENTE,
        ROLES.ASISTENTE,
        ROLES.RESPONSABLE_CAJA,
        ROLES.CONSULTOR,
    ),

    'pagos.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
    ),

    'pagos.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    'pagos.anular': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
    ),

    // =====================================================
    // MOVIMIENTOS DE CAJA
    // =====================================================

    'movimientos_caja.listar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.CAJERO,
        ROLES.AUDITOR,
        ROLES.GERENTE,
        ROLES.RESPONSABLE_CAJA,
        ROLES.CONSULTOR,
    ),

    'movimientos_caja.crear': roles(
        ROLES.ADMINISTRADOR,
        ROLES.RESPONSABLE_CAJA,
    ),

    'movimientos_caja.editar': roles(
        ROLES.ADMINISTRADOR,
        ROLES.RESPONSABLE_CAJA,
    ),

    'movimientos_caja.anular': roles(
        ROLES.ADMINISTRADOR,
        ROLES.RESPONSABLE_CAJA,
    ),
});

module.exports = {
    ROLES,
    PERMISSIONS,
};
