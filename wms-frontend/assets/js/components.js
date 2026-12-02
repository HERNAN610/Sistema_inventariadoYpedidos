
import { logout } from '../../services/auth.js';

async function loadComponent(containerId, filePath) {
    const container = document.getElementById(containerId);

    if (!container) {
        throw new Error(`No se encontró el contenedor: ${containerId}`);
    }

    const response = await fetch(
        new URL(filePath, import.meta.url)
    );

    if (!response.ok) {
        throw new Error(`No se pudo cargar el componente: ${filePath}`);
    }

    container.innerHTML = await response.text();
}

export async function loadComponents() {
    await Promise.all([
        loadComponent(
            'sidebar-container',
            '../../components/sidebar.html'
        ),
        loadComponent(
            'header-container',
            '../../components/header.html'
        )
    ]);

    initializeSidebarToggle();
    initializeLogout();
}

function initializeSidebarToggle() {
    const sidebarToggle = document.getElementById('sidebarToggle');

    if (!sidebarToggle) return;

    sidebarToggle.addEventListener('click', () => {
        const collapsed = document.body.classList.toggle(
            'sidebar-collapsed'
        );

        sidebarToggle.setAttribute(
            'aria-expanded',
            String(!collapsed)
        );

        sidebarToggle.setAttribute(
            'aria-label',
            collapsed ? 'Mostrar menú lateral' : 'Ocultar menú lateral'
        );
    });
}

function initializeLogout() {
    const logoutButton = document.getElementById('logoutButton');
    if (!logoutButton) return;

    logoutButton.addEventListener('click', () => {
        logout();
        window.location.hash = '#/login';
    });
}
