<header class="site-header">
    <button class="sidebar-toggle" id="sidebarToggle" type="button" aria-controls="navigation" aria-expanded="true" aria-label="Ocultar menú lateral">
        <span></span>
        <span></span>
        <span></span>
    </button>
    <a class="brand" href="index.php">Sistema de inventario</a>
    <div class="header-user">Sesión: Administrador</div>
</header>
<script>
const sidebarToggle = document.getElementById('sidebarToggle');
sidebarToggle.addEventListener('click', function () {
    const collapsed = document.body.classList.toggle('sidebar-collapsed');
    sidebarToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    sidebarToggle.setAttribute('aria-label', collapsed ? 'Mostrar menú lateral' : 'Ocultar menú lateral');
});
</script>
