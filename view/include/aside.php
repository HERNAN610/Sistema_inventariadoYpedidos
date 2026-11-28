<aside class="sidebar" aria-label="Navegación principal">
    <?php if ($userRole === 'admin'): ?>
        <p class="sidebar-title">Administración</p>
        <nav>
            <ul>
                <li><a href="#inicio">Inicio</a></li>
                <li><a href="#inventario">Inventario</a></li>
                <li><a href="#pedidos">Pedidos</a></li>
                <li><a href="#usuarios">Usuarios</a></li>
                <li><a href="#reportes">Reportes</a></li>
                <li><a href="#configuracion">Configuración</a></li>
            </ul>
        </nav>
    <?php endif; ?>
</aside>
