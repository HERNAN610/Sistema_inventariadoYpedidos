
import { loadComponents } from './components.js';
import { initializeRouter } from './router.js';

async function initializeApp() {
    try {
        await loadComponents();
        await initializeRouter();
    } catch {
        const appView = document.getElementById('app-view');
        if (appView) {
            appView.innerHTML = `
                <p role="alert">
                    No se pudo iniciar la aplicación. Recarga la página o inténtalo más tarde.
                </p>
            `;
        }
    }
}

initializeApp();
