
import { apiFetch } from '../../services/api.js';
import { loadComponents } from './components.js';
import { initializeRouter } from './router.js';

async function initializeApp() {
    console.log('Iniciando aplicación...');

    try {
        await loadComponents();
        await initializeRouter();

        console.log('Componentes cargados correctamente');
    } catch (error) {
        console.error('Error al cargar los componentes:', error);
    }

    try {
        const data = await apiFetch('/health');

        console.log('Conexión con el backend:', data);
    } catch (error) {
        console.error('Error de conexión con el backend:', error);
    }
}

initializeApp();
