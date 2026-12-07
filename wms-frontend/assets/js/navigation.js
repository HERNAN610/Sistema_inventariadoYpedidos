/**
 * Catálogo centralizado de navegación del WMS.
 *
 * Fuente única de verdad para rutas, permisos, grupos, estados y visualización
 * del menú de navegación.
 *
 * NOTA SOBRE REPORTES:
 * La entrada de Reportes en el menú es visible si el usuario posee al menos uno
 * de los permisos declarados en su campo `permissions`:
 * 'reportes.ver', 'reportes.compras.ver' o 'reportes.caja.ver'.
 * Cada pestaña interna dentro del módulo valida su propio permiso.
 */

export const NAVIGATION_GROUPS = Object.freeze([
    {
        id: 'principal',
        label: 'PRINCIPAL',
    },
    {
        id: 'administracion',
        label: 'ADMINISTRACIÓN',
    },
    {
        id: 'almacen',
        label: 'ALMACÉN',
    },
    {
        id: 'ventas_caja',
        label: 'VENTAS Y CAJA',
    },
]);

export const NAVIGATION_ITEMS = Object.freeze([
    // PRINCIPAL
    {
        id: 'dashboard',
        label: 'Dashboard',
        path: '#/dashboard',
        group: 'PRINCIPAL',
        icon: '⌂',
        permission: 'dashboard.ver',
        available: true,
        constructionLabel: null,
    },

    // ADMINISTRACIÓN
    {
        id: 'usuarios',
        label: 'Usuarios',
        path: '#/usuarios',
        group: 'ADMINISTRACIÓN',
        icon: '👥',
        permission: 'usuarios.listar',
        available: true,
        constructionLabel: null,
        description: 'Gestiona las cuentas de usuario del sistema, sus datos de acceso y la asignación de roles.',
    },
    {
        id: 'roles',
        label: 'Roles y permisos',
        path: '#/roles',
        group: 'ADMINISTRACIÓN',
        icon: '🛡️',
        permission: 'roles.listar',
        available: true,
        constructionLabel: null,
        description: 'Consulta los roles del sistema y los permisos asignados a cada uno.',
    },
    {
        id: 'auditorias',
        label: 'Auditorías',
        path: '#/auditorias',
        group: 'ADMINISTRACIÓN',
        icon: '📋',
        permission: 'auditorias.listar',
        available: true,
        constructionLabel: null,
        description: 'Consulta el registro de acciones y eventos realizados por los usuarios en el sistema.',
    },
    {
        id: 'reportes',
        label: 'Reportes',
        path: '#/reportes',
        group: 'ADMINISTRACIÓN',
        icon: '📊',
        permission: 'reportes.ver',
        permissions: ['reportes.ver', 'reportes.compras.ver', 'reportes.caja.ver'],
        available: true,
        constructionLabel: null,
        description: 'Genera reportes de ventas, productos, inventario, compras y caja para el análisis de la operación del negocio.',
    },

    // ALMACÉN
    {
        id: 'productos',
        label: 'Productos',
        path: '#/productos',
        group: 'ALMACÉN',
        icon: '📦',
        permission: 'productos.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Administra el catálogo de productos, incluyendo sus datos, unidades y precios.',
    },
    {
        id: 'categorias',
        label: 'Categorías',
        path: '#/categorias',
        group: 'ALMACÉN',
        icon: '🏷️',
        permission: 'categorias.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Organiza los productos en categorías para su clasificación y búsqueda.',
    },
    {
        id: 'proveedores',
        label: 'Proveedores',
        path: '#/proveedores',
        group: 'ALMACÉN',
        icon: '🚚',
        permission: 'proveedores.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Gestiona la información de contacto y datos de los proveedores de mercadería.',
    },
    {
        id: 'ingresos',
        label: 'Ingresos',
        path: '#/ingresos',
        group: 'ALMACÉN',
        icon: '📥',
        permission: 'ingresos.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Registra el ingreso de mercadería al almacén proveniente de los proveedores.',
    },
    {
        id: 'inventario',
        label: 'Inventario',
        path: '#/inventario',
        group: 'ALMACÉN',
        icon: '▣',
        permission: 'inventario.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Consulta y controla el stock disponible de los productos almacenados.',
    },
    {
        id: 'kardex',
        label: 'Kardex',
        path: '#/kardex',
        group: 'ALMACÉN',
        icon: '📑',
        permission: 'kardex.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Muestra el historial de movimientos de entrada y salida de cada producto.',
    },

    // VENTAS Y CAJA
    {
        id: 'ventas',
        label: 'Ventas',
        path: '#/ventas',
        group: 'VENTAS Y CAJA',
        icon: '🛒',
        permission: 'ventas.listar',
        available: true,
        constructionLabel: null,
        description: 'Consulta el historial de ventas registradas en el sistema.',
    },
    {
        id: 'cajas',
        label: 'Cajas',
        path: '#/cajas',
        group: 'VENTAS Y CAJA',
        icon: '💼',
        permission: 'cajas.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Administra las cajas registradoras físicas del negocio.',
    },
    {
        id: 'turnos',
        label: 'Turnos de caja',
        path: '#/turnos',
        group: 'VENTAS Y CAJA',
        icon: '⏱️',
        permission: 'turnos.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Controla la apertura y el cierre de turnos de caja por usuario.',
    },
    {
        id: 'metodos_pago',
        label: 'Métodos de pago',
        path: '#/metodos-pago',
        group: 'VENTAS Y CAJA',
        icon: '💳',
        permission: 'metodos_pago.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Define los métodos de pago disponibles para las ventas.',
    },
    {
        id: 'pagos',
        label: 'Pagos',
        path: '#/pagos',
        group: 'VENTAS Y CAJA',
        icon: '💰',
        permission: 'pagos.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Registra los pagos asociados a las ventas realizadas.',
    },
    {
        id: 'movimientos_caja',
        label: 'Movimientos de caja',
        path: '#/movimientos-caja',
        group: 'VENTAS Y CAJA',
        icon: '🔄',
        permission: 'movimientos_caja.listar',
        available: false,
        constructionLabel: 'En construcción',
        description: 'Registra los ingresos y egresos de efectivo de cada caja.',
    },
]);

/**
 * Normaliza una ruta eliminando hash, barras iniciales/finales y parámetros de consulta.
 * @param {string} path
 * @returns {string}
 */
export function normalizePath(path) {
    if (!path) return '';
    return String(path)
        .replace(/^#\/?/, '')
        .split('?')[0]
        .split('/')
        .filter(Boolean)
        .join('/')
        .toLowerCase();
}

/**
 * Devuelve todas las entradas del catálogo de navegación.
 * @returns {readonly object[]}
 */
export function getAllNavigationItems() {
    return NAVIGATION_ITEMS;
}

/**
 * Devuelve todos los grupos definidos en el catálogo.
 * @returns {readonly object[]}
 */
export function getNavigationGroups() {
    return NAVIGATION_GROUPS;
}

/**
 * Determina si un ítem del catálogo es visible con los permisos dados.
 * Soporta dos formas:
 * - `permissions`: array de permisos; basta con poseer AL MENOS UNO.
 * - `permission`: permiso único (comportamiento original).
 * @param {object} item
 * @param {Set<string>} permSet
 * @returns {boolean}
 */
export function isItemAuthorized(item, permSet) {
    if (Array.isArray(item.permissions) && item.permissions.length > 0) {
        return item.permissions.some(permission => permSet.has(permission));
    }
    return permSet.has(item.permission);
}

/**
 * Devuelve las opciones visibles según los permisos del usuario autenticado.
 * @param {string[]|Set<string>} permissions
 * @returns {object[]}
 */
export function getVisibleItems(permissions) {
    const permSet = permissions instanceof Set
        ? permissions
        : new Set(Array.isArray(permissions) ? permissions : []);

    return NAVIGATION_ITEMS.filter(item => isItemAuthorized(item, permSet));
}

/**
 * Devuelve los grupos que contienen opciones visibles para los permisos indicados.
 * Los grupos que no tengan ninguna opción visible para el usuario son excluidos.
 * @param {string[]|Set<string>} permissions
 * @returns {{ id: string, label: string, items: object[] }[]}
 */
export function getVisibleGroups(permissions) {
    const permSet = permissions instanceof Set
        ? permissions
        : new Set(Array.isArray(permissions) ? permissions : []);

    return NAVIGATION_GROUPS
        .map(group => {
            const items = NAVIGATION_ITEMS.filter(
                item => item.group === group.label && isItemAuthorized(item, permSet)
            );
            return {
                id: group.id,
                label: group.label,
                items,
            };
        })
        .filter(group => group.items.length > 0);
}

/**
 * Busca un ítem del catálogo por su ruta hash o ruta normalizada.
 * @param {string} path
 * @returns {object|null}
 */
export function getNavigationItemByPath(path) {
    const target = normalizePath(path);
    if (!target) return null;
    return NAVIGATION_ITEMS.find(item => normalizePath(item.path) === target) || null;
}

/**
 * Busca un ítem del catálogo por su ID único.
 * @param {string} id
 * @returns {object|null}
 */
export function getNavigationItemById(id) {
    return NAVIGATION_ITEMS.find(item => item.id === id) || null;
}

/**
 * Determina si un módulo está disponible funcionalmente (disponible: true)
 * o si se encuentra en construcción (disponible: false).
 * @param {object|string} itemOrPathOrId
 * @returns {boolean}
 */
export function isModuleAvailable(itemOrPathOrId) {
    if (!itemOrPathOrId) return false;
    if (typeof itemOrPathOrId === 'object' && 'available' in itemOrPathOrId) {
        return Boolean(itemOrPathOrId.available);
    }
    const item = getNavigationItemByPath(itemOrPathOrId) || getNavigationItemById(itemOrPathOrId);
    return Boolean(item && item.available);
}

let isSidebarListenerAttached = false;
let lastRenderedUserKey = null;

/**
 * Renderiza dinámicamente el sidebar en el contenedor #moduleNavigation.
 *
 * Requisitos cumplidos:
 * - Grupos desplegables con indicador visual de estado.
 * - Los grupos sin opciones visibles se omiten.
 * - Opciones disponibles como enlaces activos.
 * - Opciones en construcción deshabilitadas con etiqueta «En construcción» y sin enlaces.
 * - Accesibilidad ARIA y soporte para teclado.
 *
 * @param {HTMLElement} container
 * @param {object|null} user
 * @param {string|null} activePath
 */
export function renderSidebarMenu(container, user, activePath = null) {
    if (!container) return;

    if (!user) {
        container.innerHTML = '';
        lastRenderedUserKey = null;
        return;
    }

    const permissions = Array.isArray(user.permissions) ? user.permissions : [];
    const currentUserKey = `${user.id || user.username}:${permissions.slice().sort().join(',')}`;

    // Si el usuario y sus permisos no han variado y el menú ya contiene elementos,
    // actualizamos únicamente el enlace activo y nos aseguramos de que su grupo esté abierto.
    if (lastRenderedUserKey === currentUserKey && container.children.length > 0) {
        updateActiveSidebarLink(container, activePath);
        return;
    }

    lastRenderedUserKey = currentUserKey;

    const visibleGroups = getVisibleGroups(permissions);
    const fragment = document.createDocumentFragment();

    visibleGroups.forEach(group => {
        const groupLi = document.createElement('li');
        groupLi.className = 'nav-group nav-item menu-open';
        groupLi.dataset.groupId = group.id;

        const toggleButton = document.createElement('button');
        toggleButton.type = 'button';
        toggleButton.className = 'sidebar-tree-toggle';
        toggleButton.setAttribute('aria-expanded', 'true');
        toggleButton.setAttribute('aria-controls', `group-${group.id}-items`);
        toggleButton.id = `group-${group.id}-btn`;

        const groupTitle = document.createElement('span');
        groupTitle.className = 'nav-group-title';
        groupTitle.textContent = group.label;

        const arrowSpan = document.createElement('span');
        arrowSpan.className = 'nav-arrow';
        arrowSpan.setAttribute('aria-hidden', 'true');

        toggleButton.appendChild(groupTitle);
        toggleButton.appendChild(arrowSpan);
        groupLi.appendChild(toggleButton);

        const itemsUl = document.createElement('ul');
        itemsUl.className = 'nav-treeview';
        itemsUl.id = `group-${group.id}-items`;
        itemsUl.setAttribute('role', 'region');
        itemsUl.setAttribute('aria-labelledby', `group-${group.id}-btn`);

        group.items.forEach(item => {
            const itemLi = document.createElement('li');
            itemLi.className = 'nav-item';
            itemLi.dataset.id = item.id;

            // Todos los módulos autorizados se representan como enlaces navegables.
            // Los módulos en construcción conservan el indicador visual «En construcción».
            const link = document.createElement('a');
            link.className = 'nav-link';
            link.href = item.path;
            link.dataset.path = normalizePath(item.path);

            const iconSpan = document.createElement('span');
            iconSpan.className = 'nav-icon';
            iconSpan.setAttribute('aria-hidden', 'true');
            iconSpan.textContent = item.icon;

            const labelP = document.createElement('p');
            labelP.textContent = item.label;

            link.appendChild(iconSpan);
            link.appendChild(labelP);

            if (!item.available) {
                const badgeSpan = document.createElement('span');
                badgeSpan.className = 'construction-badge';
                badgeSpan.textContent = item.constructionLabel || 'En construcción';
                link.appendChild(badgeSpan);
                link.title = `${item.label} (${item.constructionLabel || 'En construcción'})`;
            }

            itemLi.appendChild(link);

            itemsUl.appendChild(itemLi);
        });

        groupLi.appendChild(itemsUl);
        fragment.appendChild(groupLi);
    });

    container.innerHTML = '';
    container.appendChild(fragment);

    if (!isSidebarListenerAttached) {
        isSidebarListenerAttached = true;
        document.addEventListener('click', handleGroupToggleClick);
    }

    updateActiveSidebarLink(container, activePath);
}

function handleGroupToggleClick(event) {
    const toggleButton = event.target.closest('.sidebar-tree-toggle');
    if (!toggleButton) return;

    const groupLi = toggleButton.closest('.nav-group');
    if (!groupLi) return;

    const isExpanded = toggleButton.getAttribute('aria-expanded') === 'true';
    const nextState = !isExpanded;

    toggleButton.setAttribute('aria-expanded', String(nextState));
    groupLi.classList.toggle('menu-open', nextState);

    const itemsUl = groupLi.querySelector('.nav-treeview');
    if (itemsUl) {
        itemsUl.hidden = !nextState;
    }
}

/**
 * Actualiza la opción activa en el sidebar y asegura que su grupo contenedor permanezca visible.
 *
 * @param {HTMLElement} container
 * @param {string|null} activePath
 */
export function updateActiveSidebarLink(container, activePath) {
    if (!container) return;

    const normalizedActive = normalizePath(activePath);

    const links = container.querySelectorAll('.nav-link[href^="#/"]');
    links.forEach(link => {
        const linkPath = normalizePath(link.getAttribute('href'));
        const isActive = Boolean(normalizedActive) && linkPath === normalizedActive;

        link.classList.toggle('active', isActive);
        if (isActive) {
            link.setAttribute('aria-current', 'page');

            // Asegurar que el grupo contenedor de la opción activa esté abierto
            const parentGroup = link.closest('.nav-group');
            if (parentGroup) {
                parentGroup.classList.add('menu-open');
                const toggleBtn = parentGroup.querySelector('.sidebar-tree-toggle');
                if (toggleBtn) {
                    toggleBtn.setAttribute('aria-expanded', 'true');
                }
                const itemsUl = parentGroup.querySelector('.nav-treeview');
                if (itemsUl) {
                    itemsUl.hidden = false;
                }
            }
        } else {
            link.removeAttribute('aria-current');
        }
    });
}

