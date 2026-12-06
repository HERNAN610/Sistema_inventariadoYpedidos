import { getCurrentUser } from '../../services/auth.js';
import { clearSession, getSessionToken } from '../../services/session.js';


const routes = {
    login: {
        viewUrl: new URL('../../pages/login/index.html', import.meta.url),
        stylesheetUrl: new URL('../../pages/login/login.css', import.meta.url),
        moduleUrl: new URL('../../pages/login/login.js', import.meta.url),
    },
    dashboard: {
        viewUrl: new URL('../../pages/dashboard/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
        permission: 'dashboard.ver',
    },
    productos: {
        viewUrl: new URL('../../pages/productos/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
        permission: 'productos.listar',
    },
    categorias: {
        viewUrl: new URL('../../pages/categorias/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
        permission: 'categorias.listar',
    },
    proveedores: {
        viewUrl: new URL('../../pages/proveedores/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
        permission: 'proveedores.listar',
    },
    inventario: {
        viewUrl: new URL('../../pages/inventario/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
        permission: 'inventario.listar',
        available: false,
    },
    pedidos: {
        viewUrl: new URL('../../pages/pedidos/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
        available: false,
    },
    usuarios: {
        viewUrl: new URL('../../pages/usuarios/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
        permission: 'usuarios.listar',
        available: false,
    },
};


const notFoundUrl = new URL('../../pages/404.html', import.meta.url);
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
        renderSidebar(null);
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

function updateActiveLink(activePath) {
    document
        .querySelectorAll('#moduleNavigation .nav-link[href^="#/"]')
        .forEach((link) => {
            const isActive = getLinkPath(link) === activePath;
            link.classList.toggle('active', isActive);

            if (isActive) {
                link.setAttribute('aria-current', 'page');
            } else {
                link.removeAttribute('aria-current');
            }
        });
}

function getLinkPath(link) {
    return link.hash.slice(1).split('?')[0]
        .split('/')
        .filter(Boolean)
        .join('/')
        .toLowerCase();
}

function renderSidebar(user) {
    const navigation = document.getElementById('moduleNavigation');
    if (!navigation) return;

    if (!user) {
        navigation.querySelectorAll('.nav-item').forEach((item) => {
            item.hidden = true;
        });
        return;
    }

    const permissions = new Set(
        Array.isArray(user.permissions) ? user.permissions : [],
    );

    navigation.querySelectorAll('.nav-item').forEach((item) => {
        const requiredPermission = item.dataset.permission;
        const underConstruction = item.dataset.underConstruction === 'true';
        const hasPermission = !requiredPermission || permissions.has(requiredPermission);

        item.hidden = !hasPermission || underConstruction;
    });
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

        if (!isLoginPage) {
            if (!getSessionToken()) {
                updateHeaderUser(null);
                renderSidebar(null);
                window.location.hash = '#/login';
                return;
            }

            let user;
            try {
                user = await getCurrentUser();
                if (currentNavigationId !== navigationId) return;
                updateHeaderUser(user);
                renderSidebar(user);
            } catch (error) {
                if (currentNavigationId !== navigationId) return;
                if (error.status === 401) {
                    clearSession();
                    updateHeaderUser(null);
                    renderSidebar(null);
                    window.location.hash = '#/login';
                    return;
                }

                updateActiveLink(null);
                renderSidebar(null);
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

            if (route && route.permission && !user.permissions.includes(route.permission)) {
                updateActiveLink(null);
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
                updateActiveLink(null);
                appView.innerHTML = `
                    <section>
                        <h1>Módulo en construcción</h1>
                        <p>Esta funcionalidad todavía no está disponible.</p>
                    </section>
                `;
                appView.setAttribute('aria-busy', 'false');
                return;
            }
        } else {
            updateHeaderUser(null);
            renderSidebar(null);
        }

        updateActiveLink(route ? path : null);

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
        updateActiveLink(null);
        appView.innerHTML = '<p role="alert">No se pudo cargar esta vista.</p>';
        appView.setAttribute('aria-busy', 'false');
    }
}

function updateHeaderUser(user) {
    const headerUser = document.getElementById('headerUser');
    if (headerUser) headerUser.textContent = user ? user.username : '';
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
