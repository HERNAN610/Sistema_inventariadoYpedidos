<?php

use App\Support\Csrf;
use App\Support\Roles;
use Src\Core\Session;

/*
 * Sidebar del layout `app`.
 *
 * SID-01: el rol se lee de la sesión (antes estaba hardcodeado a "admin").
 * SID-02: se usan los nombres reales de `Roles`, no claves inventadas.
 * SID-03: un único árbol de navegación (se retiró el bloque "DASHBOARD" duplicado).
 * SID-05: deny by default — sin `roles`, o con roles que no coinciden, no se muestra.
 * SID-06: "Cerrar sesión" es un POST con token (ya no apunta a `#`).
 * SID-07: el ítem activo se calcula contra `REQUEST_URI`.
 * FAT-04: solo se enlazan rutas que existen en `routes/*.php`.
 */

$sidebarDemoMode = isset($sidebarDemoMode) && $sidebarDemoMode === true;
$sidebarRolesTodos = class_exists(Roles::class) && defined(Roles::class . '::Todos')
    ? Roles::Todos
    : ['SIDEBAR_DEMO'];
if (!is_array($sidebarRolesTodos)) {
    $sidebarRolesTodos = [$sidebarRolesTodos];
}
$sidebarRolMesaPartes = class_exists(Roles::class) && defined(Roles::class . '::MESA_DE_PARTES')
    ? constant(Roles::class . '::MESA_DE_PARTES')
    : null;
$rolesUsuario = class_exists(Roles::class) && method_exists(Roles::class, 'delUsuarioActual')
    ? Roles::delUsuarioActual()
    : ($sidebarDemoMode ? $sidebarRolesTodos : []);
if (!is_array($rolesUsuario)) {
    $rolesUsuario = $rolesUsuario === null || $rolesUsuario === '' ? [] : [$rolesUsuario];
}

$rutaActual = (string) (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
$rutaActual = rtrim($rutaActual, '/') ?: '/';
$tokenCsrf = class_exists(Csrf::class) && method_exists(Csrf::class, 'token')
    ? Csrf::token()
    : null;

// TAREA E11-1 (parcial): el ítem principal cambia según el rol. Mesa de Partes
// atiende ventanilla; el resto de roles usa el envío de documentos.
$esMesaPartes = $sidebarRolMesaPartes !== null
    && in_array($sidebarRolMesaPartes, $rolesUsuario, true);

$itemEnvioDocumento = $esMesaPartes
    ? [
        'title' => 'Recepción en ventanilla',
        'icon' => 'bi bi-inbox-fill',
        'url' => '/mesa-partes/registrar',
        'roles' => $sidebarRolesTodos,
    ]
    : [
        'title' => 'Enviar documento',
        'icon' => 'bi bi-send-fill',
        'url' => '/enviar-documento',
        'roles' => $sidebarRolesTodos,
    ];

// Cada destino debe coincidir con una ruta registrada.
$navigation = [
    ['header' => 'PANEL'],
    [
        'title' => 'Inicio',
        'icon' => 'bi bi-speedometer2',
        'url' => '/dashboard',
        'roles' => $sidebarRolesTodos,
    ],

    ['header' => 'MESA DE PARTES'],
    $itemEnvioDocumento,
    [
        'title' => 'Bandeja de Mesa de Partes',
        'icon' => 'bi bi-tray-fill',
        'url' => '/mesa-partes/bandeja',
        'roles' => $sidebarRolesTodos,
    ],
    [
        'title' => 'Archivo central',
        'icon' => 'bi bi-archive-fill',
        'url' => '/archivo',
        'roles' => $sidebarRolesTodos,
    ],

    ['header' => 'GESTIÓN DE ÁREA'],
    [
        'title' => 'Bandeja de entrada',
        'icon' => 'bi bi-collection-fill',
        'url' => '/area/bandeja-entrada',
        'roles' => $sidebarRolesTodos,
    ],
    [
        'title' => 'Documentos derivados',
        'icon' => 'bi bi-arrow-right-square-fill',
        'url' => '/area/documentos-derivados',
        'roles' => $sidebarRolesTodos,
    ],
    [
        'title' => 'Subsanaciones',
        'icon' => 'bi bi-clipboard2-check-fill',
        'url' => '/area/subsanaciones',
        'roles' => $sidebarRolesTodos,
    ],

    ['header' => 'CONSULTAS'],
    [
        'title' => 'Buscar expediente',
        'icon' => 'bi bi-search',
        'url' => '/consulta',
        'roles' => $sidebarRolesTodos,
    ],
    [
        'title' => 'Trazabilidad',
        'icon' => 'bi bi-diagram-2',
        'url' => '/trazabilidad',
        'roles' => $sidebarRolesTodos,
    ],

    ['header' => 'REPORTES'],
    [
        'title' => 'Reportes documentarios',
        'icon' => 'bi bi-graph-up-arrow',
        'url' => '/reportes',
        'roles' => $sidebarRolesTodos,
    ],

    ['header' => 'ADMINISTRACIÓN'],
    [
        'title' => 'Gestión de usuarios',
        'icon' => 'bi bi-people-fill',
        'roles' => $sidebarRolesTodos,
        'children' => [
            [
                'title' => 'Usuarios',
                'icon' => 'bi bi-person-fill',
                'url' => '/usuarios',
                'roles' => $sidebarRolesTodos,
            ],
            [
                'title' => 'Registrar usuario',
                'icon' => 'bi bi-person-plus-fill',
                'url' => '/usuarios/crear',
                'roles' => $sidebarRolesTodos,
            ],
        ],
    ],
    [
        'title' => 'Gestión institucional',
        'icon' => 'bi bi-building-fill',
        'roles' => $sidebarRolesTodos,
        'children' => [
            [
                'title' => 'Áreas',
                'icon' => 'bi bi-diagram-3-fill',
                'url' => '/areas',
                'roles' => $sidebarRolesTodos,
            ],
            [
                'title' => 'Roles y permisos',
                'icon' => 'bi bi-shield-lock-fill',
                'url' => '/roles',
                'roles' => $sidebarRolesTodos,
            ],
            [
                'title' => 'Tipos de documento',
                'icon' => 'bi bi-file-earmark-text-fill',
                'url' => '/tipos-documento',
                'roles' => $sidebarRolesTodos,
            ],
        ],
    ],
    [
        'title' => 'Personas remitentes',
        'icon' => 'bi bi-person-vcard-fill',
        'roles' => $sidebarRolesTodos,
        'children' => [
            [
                'title' => 'Padrón de personas',
                'icon' => 'bi bi-people',
                'url' => '/personas',
                'roles' => $sidebarRolesTodos,
            ],
            [
                'title' => 'Registrar persona',
                'icon' => 'bi bi-person-add',
                'url' => '/personas/crear',
                'roles' => $sidebarRolesTodos,
            ],
        ],
    ],
    [
        'title' => 'Auditoría del sistema',
        'icon' => 'bi bi-shield-check',
        'url' => '/auditoria',
        'roles' => $sidebarRolesTodos,
    ],

    ['header' => 'SISTEMA'],
    [
        'title' => 'Mi perfil',
        'icon' => 'bi bi-person-circle',
        'url' => '/perfil',
        'roles' => $sidebarRolesTodos,
    ],
    [
        'title' => 'Cerrar sesión',
        'icon' => 'bi bi-box-arrow-right',
        'logout' => true,
        'roles' => $sidebarRolesTodos,
    ],
];

/**
 * SID-05: acceso denegado por defecto. `$item['roles']` es obligatorio.
 *
 * @param array<string, mixed> $item
 */
function sidebarPermitido(array $item, array $rolesUsuario): bool
{
    if (!isset($item['roles']) || $rolesUsuario === []) {
        return false;
    }

    if (class_exists(Roles::class) && method_exists(Roles::class, 'usuarioTiene')) {
        return Roles::usuarioTiene($item['roles']);
    }

    return count(array_intersect($item['roles'], $rolesUsuario)) > 0;
}

/**
 * SID-07: ¿el ítem corresponde a la URL actual? `/` solo coincide en exacta;
 * el resto también coincide con sus subrutas (`/usuarios/12/editar` activa `/usuarios`).
 *
 * @param array<string, mixed> $item
 */
function sidebarActivo(array $item, string $rutaActual): bool
{
    $url = (string) ($item['url'] ?? '');

    if ($url === '' || $url === '#') {
        return false;
    }

    $url = rtrim($url, '/') ?: '/';

    if ($url === '/') {
        return $rutaActual === '/';
    }

    return $rutaActual === $url || str_starts_with($rutaActual, $url . '/');
}

/**
 * @param array<string, mixed> $item
 */
function sidebarRender(array $item, array $rolesUsuario, string $rutaActual, ?string $tokenCsrf): string
{
    if (isset($item['header'])) {
        return '<li class="nav-header">' . htmlspecialchars($item['header'], ENT_QUOTES, 'UTF-8') . '</li>';
    }

    if (!sidebarPermitido($item, $rolesUsuario)) {
        return '';
    }

    // SID-05: un padre con submenú no debe mostrarse si ninguno de sus hijos
    // es permitido (si no, el CONSULTA vería «Padrón de personas» vacío).
    if (!empty($item['children'])) {
        $visibles = array_filter(
            $item['children'],
            static fn(array $h): bool => sidebarPermitido($h, $rolesUsuario)
        );
        if ($visibles === []) {
            return '';
        }
    }

    $icono = isset($item['icon'])
        ? '<i class="nav-icon ' . htmlspecialchars($item['icon'], ENT_QUOTES, 'UTF-8') . '"></i>'
        : '';
    $titulo = htmlspecialchars((string) ($item['title'] ?? ''), ENT_QUOTES, 'UTF-8');

    // SID-06: el cierre de sesión viaja en un formulario POST con token.
    if (!empty($item['logout'])) {
        if ($tokenCsrf === null) {
            return '
        <li class="nav-item">
            <button type="button" class="nav-link border-0 bg-transparent text-start w-100" disabled title="Disponible al integrar Csrf">'
                . $icono . '<p>' . $titulo . '</p></button>
        </li>';
        }

        return '
        <li class="nav-item">
            <form action="/logout" method="post" class="m-0">
                <input type="hidden" name="csrf_token" value="' . htmlspecialchars($tokenCsrf, ENT_QUOTES, 'UTF-8') . '">
                <button type="submit" class="nav-link border-0 bg-transparent text-start w-100">'
            . $icono . '<p>' . $titulo . '</p></button>
            </form>
        </li>';
    }

    $hijos = $item['children'] ?? [];

    if (is_array($hijos) && $hijos !== []) {
        $htmlHijos = '';
        $activo = false;

        foreach ($hijos as $hijo) {
            $htmlHijos .= sidebarRender($hijo, $rolesUsuario, $rutaActual, $tokenCsrf);

            if (sidebarPermitido($hijo, $rolesUsuario) && sidebarActivo($hijo, $rutaActual)) {
                $activo = true;
            }
        }

        // Un padre cuyos hijos quedaron todos filtrados no debe aparecer.
        if (trim($htmlHijos) === '') {
            return '';
        }

        $claseActiva = $activo ? ' active' : '';
        $claseAbierta = $activo ? ' menu-open' : '';
        $ariaExpandido = $activo ? 'true' : 'false';
        $submenuOculto = $activo ? '' : ' hidden';

        return '
        <li class="nav-item' . $claseAbierta . $claseActiva . '">
            <a href="#" class="nav-link' . $claseActiva . '" aria-expanded="' . $ariaExpandido . '">
                ' . $icono . '
                <p>' . $titulo . '<i class="nav-arrow bi bi-chevron-right"></i></p>
            </a>
            <ul class="nav nav-treeview"' . $submenuOculto . '>' . $htmlHijos . '</ul>
        </li>';
    }

    $activo = sidebarActivo($item, $rutaActual) ? ' active' : '';
    $url = htmlspecialchars((string) ($item['url'] ?? '#'), ENT_QUOTES, 'UTF-8');

    return '
        <li class="nav-item">
            <a href="' . $url . '" class="nav-link' . $activo . '">
                ' . $icono . '
                <p>' . $titulo . '</p>
            </a>
        </li>';
}

$htmlNavegacion = '';
// SID-01: los encabezados («ADMINISTRACIÓN») solo se imprimen si el grupo
// tiene al menos un ítem visible para el rol; evita secciones huérfanas.
$grupoPendiente = null; // string de header aguardando su primer ítem visible
$renderizarGrupo = static function (?string $header) use (&$htmlNavegacion): void {
    if ($header !== null) {
        $htmlNavegacion .= '<li class="nav-header">' . htmlspecialchars($header, ENT_QUOTES, 'UTF-8') . '</li>';
    }
};
foreach ($navigation as $item) {
    if (isset($item['header'])) {
        $grupoPendiente = (string) $item['header'];
        continue;
    }
    $html = sidebarRender($item, $rolesUsuario, $rutaActual, $tokenCsrf);
    if ($html !== '') {
        $renderizarGrupo($grupoPendiente);
        $grupoPendiente = null;
        $htmlNavegacion .= $html;
    }
}
?>

<aside class="app-sidebar bg-body-secondary shadow" data-bs-theme="dark">
  <div class="sidebar-brand">
    <a href="/dashboard" class="brand-link">
      
      <span class="brand-text fw-light">Mesa de Partes</span>
    </a>
  </div>

  <div class="sidebar-wrapper">
    <nav class="mt-2" aria-label="Main navigation">
      <ul class="nav sidebar-menu flex-column" data-lte-toggle="treeview" data-accordion="false" id="navigation">
        <?= $htmlNavegacion ?>
      </ul>
    </nav>
  </div>
</aside>
<script>
document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) {
        return;
    }

    const toggle = event.target.closest('.app-sidebar .nav-item > .nav-link[aria-expanded]');
    if (!toggle) {
        return;
    }

    event.preventDefault();
    const submenu = toggle.nextElementSibling;
    if (!submenu || !submenu.classList.contains('nav-treeview')) {
        return;
    }

    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    const parentItem = toggle.closest('.nav-item');
    if (!parentItem) {
        return;
    }

    const opening = !expanded;
    const transitionId = String(Number(submenu.dataset.transitionId || 0) + 1);
    submenu.dataset.transitionId = transitionId;

    if (opening) {
        submenu.hidden = false;
        submenu.style.maxHeight = '0px';
        submenu.offsetHeight;
        parentItem.classList.add('menu-open');
        submenu.style.maxHeight = submenu.scrollHeight + 'px';
    } else {
        submenu.style.maxHeight = submenu.scrollHeight + 'px';
        submenu.offsetHeight;
        parentItem.classList.remove('menu-open');
        submenu.style.maxHeight = '0px';
    }

    toggle.setAttribute('aria-expanded', opening ? 'true' : 'false');

    const finishTransition = function (event) {
        if (event && (event.target !== submenu || event.propertyName !== 'max-height')) {
            return;
        }
        if (submenu.dataset.transitionId !== transitionId) {
            return;
        }

        submenu.ontransitionend = null;
        submenu.style.maxHeight = '';
        if (!opening) {
            submenu.hidden = true;
        }
    };

    submenu.ontransitionend = finishTransition;
    const reduceMotion = window.matchMedia
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(finishTransition, reduceMotion ? 0 : 300);
});
</script>
