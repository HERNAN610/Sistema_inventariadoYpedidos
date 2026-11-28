const routes = {
    dashboard: {
        viewUrl: new URL('../../pages/dashboard/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
    },
    productos: {
        viewUrl: new URL('../../pages/productos/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
    },
    categorias: {
        viewUrl: new URL('../../pages/categorias/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
    },
    proveedores: {
        viewUrl: new URL('../../pages/proveedores/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
    },
    inventario: {
        viewUrl: new URL('../../pages/inventario/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
    },
    pedidos: {
        viewUrl: new URL('../../pages/pedidos/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
    },
    usuarios: {
        viewUrl: new URL('../../pages/usuarios/index.html', import.meta.url),
        stylesheetUrl: null,
        moduleUrl: null,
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

    if (!getRoutePath()) {
        window.location.hash = '#/dashboard';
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
        updateActiveLink(route ? path : null);

        const viewUrl = route ? route.viewUrl : notFoundUrl;
        const response = await fetch(viewUrl);
        if (!response.ok) {
            throw new Error(`No se pudo cargar la vista (${response.status}).`);
        }

        const markup = await response.text();
        if (currentNavigationId !== navigationId) return;
        appView.innerHTML = markup;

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
    }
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
