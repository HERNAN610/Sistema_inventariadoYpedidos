
import { apiFetch } from '../../services/api.js';

console.log('JavaScript del frontend cargado');

apiFetch('/health')
    .then(data => {
        console.log('Conexión con el backend:', data);
    })
    .catch(error => {
        console.error('Error de conexión:', error);
    });

const sidebarToggle = document.getElementById('sidebarToggle');

if (sidebarToggle) {
    sidebarToggle.addEventListener('click', () => {
        const collapsed = document.body.classList.toggle('sidebar-collapsed');

        sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
        sidebarToggle.setAttribute(
            'aria-label',
            collapsed ? 'Mostrar menú lateral' : 'Ocultar menú lateral'
        );
    });
}
