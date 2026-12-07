import { getCurrentUser } from '../../services/auth.js';
import { clearSession, getSessionToken } from '../../services/session.js';
import { renderSidebarMenu, updateActiveSidebarLink, isModuleAvailable, getNavigationItemByPath, isItemAuthorized } from './navigation.js';


const routes = {
    login: {
        viewUrl: new URL('../../pages/login/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/login/login.css', import.meta.url),
        moduleUrl: new URL('../../pages/login/login.js', import.meta.url),
    },
    dashboard: {
        viewUrl: new URL('../../pages/dashboard/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/dashboard/dashboard.css', import.meta.url),
        moduleUrl: new URL('../../pages/dashboard/dashboard.js', import.meta.url),
        permission: 'dashboard.ver',
        available: true,
    },
    productos: {
        viewUrl: new URL('../../pages/productos/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/productos/productos.css', import.meta.url),
        moduleUrl: new URL('../../pages/productos/productos.js', import.meta.url),
        permission: 'productos.listar',
        available: true,
    },
        usuarios: {
        viewUrl: new URL('../../pages/administracion/usuarios/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/administracion/usuarios/usuarios.css', import.meta.url),
        moduleUrl: new URL('../../pages/administracion/usuarios/usuarios.js', import.meta.url),
        permission: 'usuarios.listar',
        available: true,
    },

    auditorias: {
        viewUrl: new URL('../../pages/administracion/auditorias/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/administracion/auditorias/auditorias.css', import.meta.url),
        moduleUrl: new URL('../../pages/administracion/auditorias/auditorias.js', import.meta.url),
        permission: 'auditorias.listar',
        available: true,
    },
    reportes: {
        viewUrl: new URL('../../pages/administracion/reportes/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/administracion/reportes/reportes.css', import.meta.url),
        moduleUrl: new URL('../../pages/administracion/reportes/reportes.js', import.meta.url),
        permission: 'reportes.ver',
        permissions: ['reportes.ver', 'reportes.compras.ver', 'reportes.caja.ver'],
        available: true,
    },
    roles: {
        viewUrl: new URL('../../pages/administracion/roles/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/administracion/roles/roles.css', import.meta.url),
        moduleUrl: new URL('../../pages/administracion/roles/roles.js', import.meta.url),
        permission: 'roles.listar',
        available: true,
    },
    ventas: {
        viewUrl: new URL('../../pages/ventas/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/ventas/ventas.css', import.meta.url),
        moduleUrl: new URL('../../pages/ventas/ventas.js', import.meta.url),
        permission: 'ventas.listar',
        available: true,
    },
    categorias: {
        viewUrl: new URL('../../pages/categorias/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/categorias/categorias.css', import.meta.url),
        moduleUrl: new URL('../../pages/categorias/categorias.js', import.meta.url),
        permission: 'categorias.listar',
        available: true,
    },
    proveedores: {
        viewUrl: new URL('../../pages/proveedores/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/proveedores/proveedores.css', import.meta.url),
        moduleUrl: new URL('../../pages/proveedores/proveedores.js', import.meta.url),
        permission: 'proveedores.listar',
        available: true,
    },

};


const notFoundUrl = new URL('../../pages/404.html', import.meta.url);
const provisionalTemplateUrl = new URL('../../pages/provisional/index.html', import.meta.url);
let appView;
let currentCleanup = null;
let currentStylesheet = null;
let navigationId = 0;
let initialized = false;

export async function initializeRouter() {
    if (initialized) return;

    appView = document.getElementById('app-view');
    if (!appView) {
        throw new Error('No se encontró el contenedor #app-view.');
    }

    initialized = true;
    window.addEventListener('hashchange', () => {
        void renderCurrentRoute();
    });
    window.addEventListener('wms:session-expired', () => {
        updateHeaderUser(null);
        const navigation = document.getElementById('moduleNavigation');
        if (navigation) {
            renderSidebarMenu(navigation, null);
        }
        if (getRoutePath() !== 'login') {
            window.location.hash = '#/login';
        }
    });

    if (!getRoutePath()) {
        window.location.hash = '#/login';
        return;
    }

    await renderCurrentRoute();
}

function getRoutePath() {
    const hashPath = window.location.hash.slice(1).split('?')[0];
    return hashPath.split('/').filter(Boolean).join('/').toLowerCase();
}

async function disposeCurrentPage() {
    const cleanup = currentCleanup;
    currentCleanup = null;

    try {
        if (cleanup) await cleanup();
    } finally {
        if (currentStylesheet) {
            currentStylesheet.remove();
            currentStylesheet = null;
        }
    }
}

async function renderCurrentRoute() {
    const currentNavigationId = ++navigationId;

    try {
        await disposeCurrentPage();
        if (currentNavigationId !== navigationId) return;

        const path = getRoutePath();
        const route = routes[path];
        const isLoginPage = path === 'login';
        document.body.classList.toggle('login-route', isLoginPage);
        appView.setAttribute('aria-busy', 'true');
        appView.innerHTML = '<p>Comprobando acceso…</p>';

        const navigation = document.getElementById('moduleNavigation');

        if (!isLoginPage) {
            if (!getSessionToken()) {
                updateHeaderUser(null);
                if (navigation) renderSidebarMenu(navigation, null);
                window.location.hash = '#/login';
                return;
            }

            let user;
            try {
                user = await getCurrentUser();
                if (currentNavigationId !== navigationId) return;
                updateHeaderUser(user);
                if (navigation) renderSidebarMenu(navigation, user, path);
            } catch (error) {
                if (currentNavigationId !== navigationId) return;
                if (error.status === 401) {
                    clearSession();
                    updateHeaderUser(null);
                    if (navigation) renderSidebarMenu(navigation, null);
                    window.location.hash = '#/login';
                    return;
                }

                if (navigation) updateActiveSidebarLink(navigation, null);
                if (navigation) renderSidebarMenu(navigation, null);
                appView.innerHTML = `
                    <section role="alert" aria-live="assertive">
                        <h1>No se pudo verificar tu sesión</h1>
                        <p>Comprueba la conexión e inténtalo de nuevo.</p>
                        <button id="retrySessionCheck" type="button">Reintentar</button>
                    </section>
                `;
                appView.querySelector('#retrySessionCheck')
                    .addEventListener('click', () => void renderCurrentRoute());
                appView.setAttribute('aria-busy', 'false');
                return;
            }

            // Catálogo de navegación: resuelve rutas que no están definidas explícitamente.
            const navItem = route ? null : getNavigationItemByPath(path);

            // Autorización unificada: admite `permissions` (cualquiera de) o `permission` (único).
            // Se toma la definición de la ruta explícita o, si no existe, la del catálogo.
            const authSource = route || navItem;
            const permSet = new Set(Array.isArray(user.permissions) ? user.permissions : []);

            // Validación de permisos uniforme (aplica también al acceso directo por URL).
            if (authSource && !isItemAuthorized(authSource, permSet)) {
                if (navigation) updateActiveSidebarLink(navigation, null);
                appView.innerHTML = `
                    <section role="alert">
                        <h1>Acceso denegado</h1>
                        <p>No tienes permisos para acceder a este módulo.</p>
                    </section>
                `;
                appView.setAttribute('aria-busy', 'false');
                return;
            }

            if (route && route.available === false) {
                if (navigation) updateActiveSidebarLink(navigation, null);
                appView.innerHTML = `
                    <section>
                        <h1>Módulo en construcción</h1>
                        <p>Esta funcionalidad todavía no está disponible.</p>
                    </section>
                `;
                appView.setAttribute('aria-busy', 'false');
                return;
            }

            // Módulo conocido del catálogo sin vista propia: página provisional reutilizable.
            if (navItem && navItem.available === false) {
                const templateResponse = await fetch(provisionalTemplateUrl);
                if (!templateResponse.ok) {
                    throw new Error(`No se pudo cargar la vista provisional (${templateResponse.status}).`);
                }
                const provisionalMarkup = await templateResponse.text();
                if (currentNavigationId !== navigationId) return;
                appView.innerHTML = provisionalMarkup;
                populateProvisionalView(appView, navItem);
                if (navigation) updateActiveSidebarLink(navigation, path);
                appView.setAttribute('aria-busy', 'false');
                return;
            }
        } else {
            updateHeaderUser(null);
            if (navigation) renderSidebarMenu(navigation, null);
        }

        if (navigation) updateActiveSidebarLink(navigation, route ? path : null);

        const viewUrl = route ? route.viewUrl : notFoundUrl;
        const response = await fetch(viewUrl);
        if (!response.ok) {
            throw new Error(`No se pudo cargar la vista (${response.status}).`);
        }

        const markup = await response.text();
        if (currentNavigationId !== navigationId) return;
        appView.innerHTML = markup;
        appView.setAttribute('aria-busy', 'false');

        if (!route) return;

        if (route.stylesheetUrl) {
            const stylesheet = await loadStylesheet(route.stylesheetUrl);
            if (currentNavigationId !== navigationId) {
                stylesheet.remove();
                return;
            }
            currentStylesheet = stylesheet;
        }

        if (route.moduleUrl) {
            const pageModule = await import(route.moduleUrl.href);
            if (typeof pageModule.init !== 'function') {
                throw new Error(`El módulo de ${path} debe exportar init().`);
            }

            let cleanup;
            try {
                cleanup = await pageModule.init(appView);
            } catch (error) {
                if (typeof pageModule.destroy === 'function') {
                    await pageModule.destroy();
                }
                throw error;
            }

            const dispose = typeof cleanup === 'function'
                ? cleanup
                : typeof pageModule.destroy === 'function'
                    ? () => pageModule.destroy()
                    : null;

            if (!dispose) {
                throw new Error(`El módulo de ${path} debe proporcionar una función de limpieza.`);
            }

            if (currentNavigationId !== navigationId) {
                await dispose();
                return;
            }

            currentCleanup = dispose;
        }
    } catch (error) {
        if (currentNavigationId !== navigationId) return;

        console.error('Error al cargar la vista:', error);
        if (currentStylesheet) {
            currentStylesheet.remove();
            currentStylesheet = null;
        }
        const navigation = document.getElementById('moduleNavigation');
        if (navigation) updateActiveSidebarLink(navigation, null);
        appView.innerHTML = '<p role="alert">No se pudo cargar esta vista.</p>';
        appView.setAttribute('aria-busy', 'false');
    }
}

function updateHeaderUser(user) {
    const headerUser = document.getElementById('headerUser');
    if (headerUser) headerUser.textContent = user ? user.username : '';
}

/**
 * Completa la plantilla provisional reutilizable con los datos del módulo del catálogo.
 * @param {HTMLElement} root
 * @param {object} item
 */
function populateProvisionalView(root, item) {
    const nameEl = root.querySelector('[data-module-name]');
    if (nameEl) nameEl.textContent = item.label;

    const descriptionEl = root.querySelector('[data-module-description]');
    if (descriptionEl) descriptionEl.textContent = item.description || '';

    const statusEl = root.querySelector('[data-module-status]');
    if (statusEl) statusEl.textContent = item.constructionLabel || 'En construcción';
}

function loadStylesheet(url) {
    return new Promise((resolve, reject) => {
        const stylesheet = document.createElement('link');
        stylesheet.rel = 'stylesheet';
        stylesheet.href = url.href;
        stylesheet.dataset.pageStylesheet = '';
        stylesheet.addEventListener('load', () => resolve(stylesheet), { once: true });
        stylesheet.addEventListener('error', () => {
            stylesheet.remove();
            reject(new Error(`No se pudo cargar el estilo: ${url.pathname}`));
        }, { once: true });
        document.head.append(stylesheet);
    });
}
