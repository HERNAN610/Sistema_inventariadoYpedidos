import { apiFetch } from '../../../services/api.js';

let currentRequestId = 0;

const state = {
    roles: [],
    permissionsByRole: new Map(),
    selectedRoleId: null,
    isRefreshing: false,
};

export async function init(root) {
    if (!(root instanceof HTMLElement)) {
        throw new Error('El contenedor raíz no es un elemento HTML válido.');
    }

    cacheElements(root);
    bindEvents();
    await loadData();

    return () => {
        currentRequestId++;
        const { refreshBtn, retryBtn, rolesList } = state.elements;
        if (refreshBtn) refreshBtn.removeEventListener('click', handleRefresh);
        if (retryBtn) retryBtn.removeEventListener('click', handleRefresh);
        if (rolesList) rolesList.removeEventListener('click', handleRoleSelect);
    };
}

function cacheElements(root) {
    state.elements = {
        root,
        updated: root.querySelector('#rolesUpdated'),
        refreshBtn: root.querySelector('#refreshRolesBtn'),
        loadingState: root.querySelector('#rolesLoadingState'),
        errorState: root.querySelector('#rolesErrorState'),
        errorMessage: root.querySelector('#rolesErrorMessage'),
        retryBtn: root.querySelector('#rolesRetryBtn'),
        content: root.querySelector('#rolesContent'),
        rolesList: root.querySelector('#rolesList'),
        rolesListEmpty: root.querySelector('#rolesListEmpty'),
        detailEmpty: root.querySelector('#rolesDetailEmpty'),
        detailBody: root.querySelector('#rolesDetailBody'),
        selectedRole: root.querySelector('#rolesSelectedRole'),
        selectedCount: root.querySelector('#rolesSelectedCount'),
        permissionsList: root.querySelector('#rolesPermissionsList'),
        permissionsEmpty: root.querySelector('#rolesPermissionsEmpty'),
    };
}

function bindEvents() {
    const { refreshBtn, retryBtn, rolesList } = state.elements;
    if (refreshBtn) refreshBtn.addEventListener('click', handleRefresh);
    if (retryBtn) retryBtn.addEventListener('click', handleRefresh);
    if (rolesList) rolesList.addEventListener('click', handleRoleSelect);
}

function handleRefresh() {
    if (state.isRefreshing) return;
    loadData();
}

async function loadData() {
    const requestId = ++currentRequestId;

    state.isRefreshing = true;
    setRefreshBusy(true);
    showLoading(true);
    hideError();
    hideContent();

    try {
        // Ambas consultas son de solo lectura.
        const [rolesResponse, permissionsResponse] = await Promise.all([
            apiFetch('/roles'),
            apiFetch('/roles/permisos'),
        ]);

        if (requestId !== currentRequestId) return;

        if (!rolesResponse?.data?.roles || !permissionsResponse?.data?.byRole) {
            throw new Error('Respuesta inválida del servidor');
        }

        state.roles = rolesResponse.data.roles;
        state.permissionsByRole = new Map(
            permissionsResponse.data.byRole.map((entry) => [entry.role, entry.permissions])
        );

        state.selectedRoleId = state.roles.length > 0 ? state.roles[0].id : null;

        renderRoles();
        renderSelectedRole();
        renderUpdated();
        showContent();
        showLoading(false);
    } catch (error) {
        if (requestId !== currentRequestId) return;
        showLoading(false);
        handleError(error);
    } finally {
        if (requestId === currentRequestId) {
            state.isRefreshing = false;
            setRefreshBusy(false);
        }
    }
}

function handleRoleSelect(event) {
    const btn = event.target.closest('[data-role-id]');
    if (!btn) return;

    const roleId = Number.parseInt(btn.dataset.roleId, 10);
    if (!Number.isSafeInteger(roleId)) return;

    state.selectedRoleId = roleId;
    renderRoles();
    renderSelectedRole();
}

function renderRoles() {
    const { rolesList, rolesListEmpty } = state.elements;
    if (!rolesList) return;

    rolesList.innerHTML = '';

    if (state.roles.length === 0) {
        if (rolesListEmpty) rolesListEmpty.hidden = false;
        return;
    }
    if (rolesListEmpty) rolesListEmpty.hidden = true;

    const fragment = document.createDocumentFragment();

    for (const role of state.roles) {
        const li = document.createElement('li');

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'roles-list-btn';
        btn.dataset.roleId = String(role.id);
        btn.setAttribute('aria-selected', role.id === state.selectedRoleId ? 'true' : 'false');

        const name = document.createElement('span');
        name.className = 'roles-list-name';
        name.textContent = role.name || `Rol ${role.id}`;

        btn.appendChild(name);

        if (role.description) {
            const desc = document.createElement('span');
            desc.className = 'roles-list-desc';
            desc.textContent = role.description;
            btn.appendChild(desc);
        }

        li.appendChild(btn);
        fragment.appendChild(li);
    }

    rolesList.appendChild(fragment);
}

function renderSelectedRole() {
    const { detailEmpty, detailBody, selectedRole, selectedCount, permissionsList, permissionsEmpty } = state.elements;
    if (!detailBody) return;

    const role = state.roles.find((item) => item.id === state.selectedRoleId);

    if (!role) {
        if (detailEmpty) detailEmpty.hidden = false;
        detailBody.hidden = true;
        return;
    }

    if (detailEmpty) detailEmpty.hidden = true;
    detailBody.hidden = false;

    const permissions = state.permissionsByRole.get(role.name) || [];

    if (selectedRole) selectedRole.textContent = role.name || `Rol ${role.id}`;
    if (selectedCount) {
        selectedCount.textContent = `${permissions.length} permiso${permissions.length === 1 ? '' : 's'}`;
    }

    if (permissionsList) {
        permissionsList.innerHTML = '';

        if (permissions.length === 0) {
            if (permissionsEmpty) permissionsEmpty.hidden = false;
            return;
        }
        if (permissionsEmpty) permissionsEmpty.hidden = true;

        const fragment = document.createDocumentFragment();
        for (const permission of permissions) {
            const li = document.createElement('li');
            li.className = 'permission-item';
            li.textContent = permission;
            fragment.appendChild(li);
        }
        permissionsList.appendChild(fragment);
    }
}

// ============================================================
// Estados de la interfaz
// ============================================================

function showLoading(show) {
    const el = state.elements.loadingState;
    if (el) el.hidden = !show;
}

function hideContent() {
    const el = state.elements.content;
    if (el) el.hidden = true;
}

function showContent() {
    const el = state.elements.content;
    if (el) el.hidden = false;
}

function showError(message) {
    const errorState = state.elements.errorState;
    const errorMessage = state.elements.errorMessage;
    if (errorMessage) errorMessage.textContent = message || 'Error desconocido.';
    if (errorState) errorState.hidden = false;
    showLoading(false);
    hideContent();
}

function hideError() {
    const el = state.elements.errorState;
    if (el) el.hidden = true;
}

function setRefreshBusy(busy) {
    const btn = state.elements.refreshBtn;
    if (!btn) return;
    btn.disabled = busy;
    btn.textContent = busy ? 'Actualizando…' : 'Actualizar';
}

function renderUpdated() {
    const el = state.elements.updated;
    if (!el) return;
    el.textContent = `Actualizado: ${formatDateTime(new Date().toISOString())}`;
}

function handleError(error) {
    console.error('Error cargando roles y permisos:', error);

    let message = 'No se pudieron cargar los roles y permisos.';

    if (error.status === 401) {
        message = 'Tu sesión ha expirado. Serás redirigido al inicio de sesión.';
        setTimeout(() => { window.location.hash = '#/login'; }, 2000);
    } else if (error.status === 403) {
        message = 'No tienes permisos para consultar roles y permisos.';
    } else if (error.status === 429) {
        message = 'Demasiadas solicitudes. Intenta nuevamente en unos momentos.';
    } else if (error.status >= 500) {
        message = 'Error del servidor. Intenta nuevamente más tarde.';
    } else if (error.message) {
        message = error.message;
    }

    showError(message);
}

function formatDateTime(isoString) {
    if (!isoString) return '—';
    try {
        const date = new Date(isoString);
        if (isNaN(date.getTime())) return '—';
        return date.toLocaleString('es-PE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        });
    } catch {
        return '—';
    }
}
