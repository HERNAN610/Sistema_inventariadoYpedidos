import { apiFetch } from '../../../services/api.js';
import { getCurrentUser } from '../../../services/auth.js';

const DEBOUNCE_MS = 300;

const DEFAULT_SORT_BY = 'created_at';
const DEFAULT_SORT_ORDER = 'DESC';
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;

const ALLOWED_LIMITS = [10, 20, 50, 100];
const ALLOWED_SORT_FIELDS = ['id', 'username', 'email', 'created_at', 'updated_at'];
const ALLOWED_SORT_ORDERS = ['ASC', 'DESC'];

// Mapeo nombre de rol -> ID de rol (FK `roles.id` en la base de datos).
const ROLE_OPTIONS = [
    { id: 1, name: 'ADMINISTRADOR' },
    { id: 2, name: 'SUPERVISOR' },
    { id: 3, name: 'ALMACENERO' },
    { id: 4, name: 'CAJERO' },
    { id: 5, name: 'AUDITOR' },
    { id: 6, name: 'ENCARGADO_COMPRAS' },
    { id: 7, name: 'GERENTE' },
    { id: 8, name: 'ASISTENTE' },
    { id: 9, name: 'RESPONSABLE_CAJA' },
    { id: 10, name: 'CONSULTOR' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PASSWORD_BYTES = 72;

let currentRequestId = 0;
let debounceTimer = null;
let successTimer = null;
let lastFocusedElement = null;

const state = {
    users: [],
    pagination: {
        page: DEFAULT_PAGE,
        limit: DEFAULT_LIMIT,
        totalRecords: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
    },
    filters: {
        search: '',
        role: '',
        active: '',
        dateFrom: '',
        dateTo: '',
        sortBy: DEFAULT_SORT_BY,
        sortOrder: DEFAULT_SORT_ORDER,
    },
    roles: [],
    permissions: [],
    editingUserId: null,
    statusUpdatingId: null,
    detailUserId: null,
    toastTimer: null,
};

export async function init(root) {
    if (!(root instanceof HTMLElement)) {
        throw new Error('El contenedor raíz no es un elemento HTML válido.');
    }

    cacheElements(root);
    await loadRoles();
    await loadCurrentUserPermissions();
    bindEvents();
    await loadUsers();

    return () => {
        if (debounceTimer) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
        }
        if (successTimer) {
            clearTimeout(successTimer);
            successTimer = null;
        }
        if (state.toastTimer) {
            clearTimeout(state.toastTimer);
            state.toastTimer = null;
        }
        document.removeEventListener('keydown', handleModalKeydown);
        document.removeEventListener('keydown', handleEditModalKeydown);
        document.removeEventListener('keydown', handleDetailModalKeydown);
    };
}

function cacheElements(root) {
    state.elements = {
        root,
        searchInput: root.querySelector('#searchInput'),
        filterRole: root.querySelector('#filterRole'),
        filterActive: root.querySelector('#filterActive'),
        filterDateFrom: root.querySelector('#filterDateFrom'),
        filterDateTo: root.querySelector('#filterDateTo'),
        clearFiltersBtn: root.querySelector('#clearFiltersBtn'),
        loadingState: root.querySelector('#loadingState'),
        errorState: root.querySelector('#errorState'),
        errorMessage: root.querySelector('#errorMessage'),
        retryBtn: root.querySelector('#retryBtn'),
        tableContainer: root.querySelector('#tableContainer'),
        usersTableBody: root.querySelector('#usersTableBody'),
        emptyState: root.querySelector('#emptyState'),
        emptyMessage: root.querySelector('#emptyMessage'),
        paginationNav: root.querySelector('#paginationNav'),
        paginationInfo: root.querySelector('#paginationInfo'),
        pageSize: root.querySelector('#pageSize'),
        prevPageBtn: root.querySelector('#prevPageBtn'),
        nextPageBtn: root.querySelector('#nextPageBtn'),
        pageIndicator: root.querySelector('#pageIndicator'),
        sortButtons: Array.from(root.querySelectorAll('.sort-btn')),
        createUserBtn: root.querySelector('#createUserBtn'),
        createUserModal: root.querySelector('#createUserModal'),
        createUserForm: root.querySelector('#createUserForm'),
        createUserFormError: root.querySelector('#createUserFormError'),
        createUserFormErrorText: root.querySelector('#createUserFormErrorText'),
        createUserSubmitBtn: root.querySelector('#createUserSubmitBtn'),
        createField: {
            username: root.querySelector('#createUsername'),
            email: root.querySelector('#createEmail'),
            password: root.querySelector('#createPassword'),
            roleId: root.querySelector('#createRole'),
        },
        createFieldError: {
            username: root.querySelector('#createUsernameError'),
            email: root.querySelector('#createEmailError'),
            password: root.querySelector('#createPasswordError'),
            roleId: root.querySelector('#createRoleError'),
        },
        modalCloseButtons: Array.from(root.querySelectorAll('[data-modal-close]')),
        actionsHeader: root.querySelector('#actionsHeader'),
        editUserModal: root.querySelector('#editUserModal'),
        editUserForm: root.querySelector('#editUserForm'),
        editUserFormError: root.querySelector('#editUserFormError'),
        editUserFormErrorText: root.querySelector('#editUserFormErrorText'),
        editUserSubmitBtn: root.querySelector('#editUserSubmitBtn'),
        editUserLoading: root.querySelector('#editUserLoading'),
        editUserFields: root.querySelector('#editUserFields'),
        editField: {
            username: root.querySelector('#editUsername'),
            email: root.querySelector('#editEmail'),
            roleId: root.querySelector('#editRole'),
        },
        editFieldError: {
            username: root.querySelector('#editUsernameError'),
            email: root.querySelector('#editEmailError'),
            roleId: root.querySelector('#editRoleError'),
        },
        editModalCloseButtons: Array.from(root.querySelectorAll('[data-edit-modal-close]')),
        toastRegion: root.querySelector('#toastRegion'),
        detailUserModal: root.querySelector('#detailUserModal'),
        detailUserFormError: root.querySelector('#detailUserFormError'),
        detailUserFormErrorText: root.querySelector('#detailUserFormErrorText'),
        detailUserLoading: root.querySelector('#detailUserLoading'),
        detailUserContent: root.querySelector('#detailUserContent'),
        detailModalCloseButtons: Array.from(root.querySelectorAll('[data-detail-modal-close]')),
    };
}

async function loadRoles() {
    try {
        const { getNavigationItemById } = await import('../../../assets/js/navigation.js');
        const usuariosItem = getNavigationItemById('usuarios');
        state.roles = [
            'ADMINISTRADOR', 'SUPERVISOR', 'ALMACENERO', 'CAJERO',
            'AUDITOR', 'ENCARGADO_COMPRAS', 'GERENTE', 'ASISTENTE',
            'RESPONSABLE_CAJA', 'CONSULTOR'
        ];
        populateRoleFilter();
    } catch (error) {
        console.warn('No se pudieron cargar roles desde navegación:', error);
        state.roles = [
            'ADMINISTRADOR', 'SUPERVISOR', 'ALMACENERO', 'CAJERO',
            'AUDITOR', 'ENCARGADO_COMPRAS', 'GERENTE', 'ASISTENTE',
            'RESPONSABLE_CAJA', 'CONSULTOR'
        ];
        populateRoleFilter();
    }

    populateRoleCreateSelect();
    populateRoleEditSelect();
}

/**
 * Consulta el usuario actual para conocer sus permisos.
 * El backend sigue siendo la autoridad: ocultar el botón es solo UX.
 */
async function loadCurrentUserPermissions() {
    try {
        const user = await getCurrentUser();
        state.permissions = Array.isArray(user.permissions) ? user.permissions : [];
    } catch (error) {
        console.warn('No se pudieron obtener los permisos del usuario actual:', error);
        state.permissions = [];
    }

    updateCreateUserVisibility();
    updateEditActionsVisibility();
    updateStatusActionsVisibility();
    updateDetailActionVisibility();
}

function updateCreateUserVisibility() {
    const btn = state.elements.createUserBtn;
    if (!btn) return;
    btn.hidden = !state.permissions.includes('usuarios.crear');
}

function updateEditActionsVisibility() {
    updateActionsHeaderVisibility();
}

/**
 * La columna de acciones debe mostrarse si el usuario puede ver detalles
 * (usuarios.listar), editar o cambiar el estado (activar/desactivar).
 */
function updateStatusActionsVisibility() {
    updateActionsHeaderVisibility();
}

function updateDetailActionVisibility() {
    updateActionsHeaderVisibility();
}

function updateActionsHeaderVisibility() {
    const header = state.elements.actionsHeader;
    const canView = state.permissions.includes('usuarios.listar');
    const canEdit = state.permissions.includes('usuarios.editar');
    const canStatus = state.permissions.includes('usuarios.desactivar');

    if (header) header.hidden = !(canView || canEdit || canStatus);
}

function populateRoleCreateSelect() {
    const select = state.elements?.createField?.roleId;
    if (!select) return;

    select.innerHTML = '<option value="">Selecciona un rol</option>';

    for (const role of ROLE_OPTIONS) {
        const option = document.createElement('option');
        option.value = String(role.id);
        option.textContent = role.name;
        select.appendChild(option);
    }
}

function populateRoleEditSelect() {
    const select = state.elements?.editField?.roleId;
    if (!select) return;

    select.innerHTML = '<option value="">Selecciona un rol</option>';

    for (const role of ROLE_OPTIONS) {
        const option = document.createElement('option');
        option.value = String(role.id);
        option.textContent = role.name;
        select.appendChild(option);
    }
}

function populateRoleFilter() {
    const select = state.elements.filterRole;
    if (!select) return;

    const currentValue = select.value;
    select.innerHTML = '<option value="">Todos los roles</option>';

    for (const role of state.roles) {
        const option = document.createElement('option');
        option.value = role;
        option.textContent = role;
        select.appendChild(option);
    }

    select.value = currentValue;
}

function bindEvents() {
    const { searchInput, filterRole, filterActive, filterDateFrom, filterDateTo,
            clearFiltersBtn, retryBtn, pageSize, prevPageBtn, nextPageBtn } = state.elements;

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                state.filters.search = searchInput.value.trim() || undefined;
                state.pagination.page = DEFAULT_PAGE;
                loadUsers();
            }, DEBOUNCE_MS);
        });
    }

    if (filterRole) {
        filterRole.addEventListener('change', () => {
            state.filters.role = filterRole.value || undefined;
            state.pagination.page = DEFAULT_PAGE;
            loadUsers();
        });
    }

    if (filterActive) {
        filterActive.addEventListener('change', () => {
            state.filters.active = filterActive.value || undefined;
            state.pagination.page = DEFAULT_PAGE;
            loadUsers();
        });
    }

    if (filterDateFrom) {
        filterDateFrom.addEventListener('change', () => {
            state.filters.dateFrom = filterDateFrom.value || undefined;
            state.pagination.page = DEFAULT_PAGE;
            loadUsers();
        });
    }

    if (filterDateTo) {
        filterDateTo.addEventListener('change', () => {
            state.filters.dateTo = filterDateTo.value || undefined;
            state.pagination.page = DEFAULT_PAGE;
            loadUsers();
        });
    }

    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', () => {
            resetFilters();
        });
    }

    if (retryBtn) {
        retryBtn.addEventListener('click', () => {
            loadUsers();
        });
    }

    if (pageSize) {
        pageSize.addEventListener('change', () => {
            const newLimit = parseInt(pageSize.value, 10);
            if (ALLOWED_LIMITS.includes(newLimit)) {
                state.pagination.limit = newLimit;
                state.pagination.page = DEFAULT_PAGE;
                loadUsers();
            }
        });
    }

    if (prevPageBtn) {
        prevPageBtn.addEventListener('click', () => {
            if (state.pagination.page > 1) {
                state.pagination.page--;
                loadUsers();
            }
        });
    }

    if (nextPageBtn) {
        nextPageBtn.addEventListener('click', () => {
            if (state.pagination.page < state.pagination.totalPages) {
                state.pagination.page++;
                loadUsers();
            }
        });
    }

    if (state.elements.sortButtons) {
        state.elements.sortButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const th = btn.closest('th');
                if (!th) return;
                const sortBy = th.dataset.sort;
                if (!sortBy || !ALLOWED_SORT_FIELDS.includes(sortBy)) return;

                if (state.filters.sortBy === sortBy) {
                    state.filters.sortOrder = state.filters.sortOrder === 'ASC' ? 'DESC' : 'ASC';
                } else {
                    state.filters.sortBy = sortBy;
                    state.filters.sortOrder = DEFAULT_SORT_ORDER;
                }
                updateSortIndicators(sortBy);
                loadUsers();
            });
        });
    }

    bindCreateUserEvents();
    bindEditUserEvents();
    bindStatusUserEvents();
    bindDetailUserEvents();
}

function bindDetailUserEvents() {
    const { usersTableBody, detailModalCloseButtons } = state.elements;

    if (usersTableBody) {
        usersTableBody.addEventListener('click', (event) => {
            const btn = event.target.closest('[data-detail-user-id]');
            if (!btn) return;
            const id = Number.parseInt(btn.dataset.detailUserId, 10);
            if (Number.isSafeInteger(id) && id > 0) {
                openDetailModal(id);
            }
        });
    }

    if (detailModalCloseButtons) {
        detailModalCloseButtons.forEach(el => {
            el.addEventListener('click', () => closeDetailModal());
        });
    }

    document.addEventListener('keydown', handleDetailModalKeydown);
}

function bindStatusUserEvents() {
    const { usersTableBody } = state.elements;
    if (!usersTableBody) return;

    usersTableBody.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-status-user-id]');
        if (!btn) return;

        const id = Number.parseInt(btn.dataset.statusUserId, 10);
        const currentlyActive = btn.dataset.statusActive === '1';
        const username = btn.dataset.statusUsername || '';

        if (!Number.isSafeInteger(id) || id < 1) return;

        openStatusConfirm(id, currentlyActive, username);
    });
}

function bindEditUserEvents() {
    const { usersTableBody, editUserForm, editModalCloseButtons, editField } = state.elements;

    if (usersTableBody) {
        usersTableBody.addEventListener('click', (event) => {
            const btn = event.target.closest('[data-edit-user-id]');
            if (!btn) return;
            const id = Number.parseInt(btn.dataset.editUserId, 10);
            if (Number.isSafeInteger(id) && id > 0) {
                openEditModal(id);
            }
        });
    }

    if (editUserForm) {
        editUserForm.addEventListener('submit', (event) => {
            event.preventDefault();
            submitEditUser();
        });
    }

    if (editModalCloseButtons) {
        editModalCloseButtons.forEach(el => {
            el.addEventListener('click', () => closeEditModal());
        });
    }

    document.addEventListener('keydown', handleEditModalKeydown);

    if (editField) {
        Object.entries(editField).forEach(([field, input]) => {
            if (!input) return;
            input.addEventListener('input', () => clearEditFieldError(field));
        });
    }
}

function bindCreateUserEvents() {
    const { createUserBtn, createUserForm, modalCloseButtons } = state.elements;

    if (createUserBtn) {
        createUserBtn.addEventListener('click', () => openCreateModal());
    }

    if (createUserForm) {
        createUserForm.addEventListener('submit', (event) => {
            event.preventDefault();
            submitCreateUser();
        });
    }

    if (modalCloseButtons) {
        modalCloseButtons.forEach(el => {
            el.addEventListener('click', () => closeCreateModal());
        });
    }

    document.addEventListener('keydown', handleModalKeydown);

    const { createField } = state.elements;
    if (createField) {
        Object.entries(createField).forEach(([field, input]) => {
            if (!input) return;
            input.addEventListener('input', () => clearFieldError(field));
        });
    }
}

function openCreateModal() {
    const { createUserModal } = state.elements;
    if (!createUserModal) return;

    resetCreateForm();
    lastFocusedElement = document.activeElement;
    createUserModal.hidden = false;

    const firstField = state.elements.createField?.username;
    if (firstField) firstField.focus();
}

function closeCreateModal() {
    const { createUserModal } = state.elements;
    if (!createUserModal || createUserModal.hidden) return;

    createUserModal.hidden = true;
    resetCreateForm();

    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
    }
    lastFocusedElement = null;
}

function handleModalKeydown(event) {
    if (event.key !== 'Escape') return;

    const { createUserModal } = state.elements;
    if (createUserModal && !createUserModal.hidden) {
        closeCreateModal();
    }
}

function resetCreateForm() {
    const form = state.elements.createUserForm;
    if (form) form.reset();

    hideFormError();
    clearAllFieldErrors();
    setSubmitBusy(false);
}

function clearAllFieldErrors() {
    Object.keys(state.elements.createFieldError || {}).forEach(clearFieldError);
}

function clearFieldError(field) {
    const errorEl = state.elements.createFieldError?.[field];
    const input = state.elements.createField?.[field];

    if (errorEl) {
        errorEl.hidden = true;
        errorEl.textContent = '';
    }
    if (input && input.closest('.form-field')) {
        input.closest('.form-field').classList.remove('has-error');
    }
}

function setFieldError(field, message) {
    const errorEl = state.elements.createFieldError?.[field];
    const input = state.elements.createField?.[field];

    if (errorEl) {
        errorEl.textContent = message;
        errorEl.hidden = false;
    }
    if (input && input.closest('.form-field')) {
        input.closest('.form-field').classList.add('has-error');
    }
}

function setSubmitBusy(busy) {
    const btn = state.elements.createUserSubmitBtn;
    if (!btn) return;
    btn.disabled = busy;
    btn.textContent = busy ? 'Creando…' : 'Crear usuario';
}

function hideFormError() {
    const alert = state.elements.createUserFormError;
    if (alert) {
        alert.hidden = true;
        alert.classList.remove('form-alert-error', 'form-alert-success');
    }
    const text = state.elements.createUserFormErrorText;
    if (text) text.textContent = '';
}

function showFormError(message) {
    const alert = state.elements.createUserFormError;
    const text = state.elements.createUserFormErrorText;
    if (text) text.textContent = message;
    if (alert) {
        alert.classList.remove('form-alert-success');
        alert.classList.add('form-alert-error');
        alert.hidden = false;
    }
}

/**
 * Valida los campos del formulario en el cliente.
 * Devuelve un objeto con los valores normalizados o null si hay errores.
 */
function validateCreateForm() {
    const { createField } = state.elements;
    const username = createField.username?.value.trim() || '';
    const email = createField.email?.value.trim() || '';
    const password = createField.password?.value || '';
    const roleValue = createField.roleId?.value || '';

    let valid = true;
    clearAllFieldErrors();

    if (username.length === 0) {
        setFieldError('username', 'El usuario es obligatorio.');
        valid = false;
    } else if (username.length > 50) {
        setFieldError('username', 'Máximo 50 caracteres.');
        valid = false;
    }

    if (email.length === 0) {
        setFieldError('email', 'El email es obligatorio.');
        valid = false;
    } else if (email.length > 100) {
        setFieldError('email', 'Máximo 100 caracteres.');
        valid = false;
    } else if (!EMAIL_PATTERN.test(email)) {
        setFieldError('email', 'El email no tiene un formato válido.');
        valid = false;
    }

    if (password.length === 0) {
        setFieldError('password', 'La contraseña es obligatoria.');
        valid = false;
    } else if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
        setFieldError('password', 'La contraseña no debe exceder 72 bytes.');
        valid = false;
    }

    const roleId = Number.parseInt(roleValue, 10);
    if (!roleValue || !Number.isSafeInteger(roleId) || roleId < 1) {
        setFieldError('roleId', 'Selecciona un rol válido.');
        valid = false;
    }

    if (!valid) return null;

    return { username, email, password, roleId };
}

async function submitCreateUser() {
    hideFormError();

    const payload = validateCreateForm();
    if (!payload) {
        showFormError('Revisa los campos marcados.');
        return;
    }

    setSubmitBusy(true);

    try {
        await apiFetch('/usuarios', {
            method: 'POST',
            body: JSON.stringify({
                username: payload.username,
                email: payload.email,
                password: payload.password,
                roleId: payload.roleId,
            }),
        });

        closeCreateModal();
        showSuccessMessage('Usuario creado correctamente.');

        // Recarga conservando filtros y paginación actuales.
        await loadUsers();
    } catch (error) {
        handleCreateError(error);
    } finally {
        setSubmitBusy(false);
    }
}

function handleCreateError(error) {
    console.error('Error al crear usuario:', error);

    if (error.status === 400 && Array.isArray(error.errors) && error.errors.length) {
        let hasFieldError = false;
        for (const item of error.errors) {
            if (item && item.field && state.elements.createFieldError?.[item.field] !== undefined) {
                setFieldError(item.field, item.message || 'Valor inválido.');
                hasFieldError = true;
            }
        }
        showFormError(hasFieldError ? 'Revisa los campos marcados.' : (error.message || 'Datos inválidos.'));
        return;
    }

    if (error.status === 401) {
        showFormError('Tu sesión ha expirado. Vuelve a iniciar sesión.');
        return;
    }

    if (error.status === 403) {
        showFormError('No tienes permisos para crear usuarios.');
        return;
    }

    if (error.status === 429) {
        showFormError('Demasiadas solicitudes. Intenta nuevamente en unos momentos.');
        return;
    }

    if (error.status >= 500) {
        showFormError('Error del servidor. Intenta nuevamente más tarde.');
        return;
    }

    showFormError(error.message || 'No se pudo crear el usuario.');
}

function showSuccessMessage(message) {
    const alert = state.elements.createUserFormError;
    const text = state.elements.createUserFormErrorText;

    if (!alert || !text) return;

    text.textContent = message;
    alert.classList.remove('form-alert-error');
    alert.classList.add('form-alert-success');
    alert.hidden = false;

    if (successTimer) clearTimeout(successTimer);
    successTimer = setTimeout(() => {
        hideFormError();
    }, 4000);
}

// ============================================================
// Editar usuario
// ============================================================

async function openEditModal(userId) {
    const { editUserModal } = state.elements;
    if (!editUserModal) return;

    state.editingUserId = userId;
    resetEditForm();
    hideEditFormError();
    setEditLoading(true);
    lastFocusedElement = document.activeElement;
    editUserModal.hidden = false;

    try {
        const response = await apiFetch(`/usuarios/${userId}`);

        if (!response || !response.data) {
            throw new Error('Respuesta inválida del servidor');
        }

        // El id pudo cambiar si el usuario cerró el modal mientras cargaba.
        if (state.editingUserId !== userId) return;

        prefillEditForm(response.data);
        setEditLoading(false);

        const firstField = state.elements.editField?.username;
        if (firstField) firstField.focus();
    } catch (error) {
        if (state.editingUserId !== userId) return;
        setEditLoading(false);
        handleEditError(error);
    }
}

function closeEditModal() {
    const { editUserModal } = state.elements;
    if (!editUserModal || editUserModal.hidden) return;

    editUserModal.hidden = true;
    state.editingUserId = null;
    resetEditForm();

    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
    }
    lastFocusedElement = null;
}

function handleEditModalKeydown(event) {
    if (event.key !== 'Escape') return;

    const { editUserModal } = state.elements;
    if (editUserModal && !editUserModal.hidden) {
        closeEditModal();
    }
}

function resetEditForm() {
    const form = state.elements.editUserForm;
    if (form) form.reset();

    hideEditFormError();
    clearAllEditFieldErrors();
    setEditSubmitBusy(false);
}

function setEditLoading(loading) {
    const loadingEl = state.elements.editUserLoading;
    const fieldsEl = state.elements.editUserFields;
    const submitBtn = state.elements.editUserSubmitBtn;

    if (loadingEl) loadingEl.hidden = !loading;
    if (fieldsEl) fieldsEl.hidden = loading;
    if (submitBtn) submitBtn.disabled = loading;
}

function prefillEditForm(user) {
    const { editField } = state.elements;
    if (editField.username) editField.username.value = user.username ?? '';
    if (editField.email) editField.email.value = user.email ?? '';
    if (editField.roleId) {
        const roleIdValue = user.roleId !== undefined ? String(user.roleId) : '';
        editField.roleId.value = roleIdValue;
    }
}

function clearAllEditFieldErrors() {
    Object.keys(state.elements.editFieldError || {}).forEach(clearEditFieldError);
}

function clearEditFieldError(field) {
    const errorEl = state.elements.editFieldError?.[field];
    const input = state.elements.editField?.[field];

    if (errorEl) {
        errorEl.hidden = true;
        errorEl.textContent = '';
    }
    if (input && input.closest('.form-field')) {
        input.closest('.form-field').classList.remove('has-error');
    }
}

function setEditFieldError(field, message) {
    const errorEl = state.elements.editFieldError?.[field];
    const input = state.elements.editField?.[field];

    if (errorEl) {
        errorEl.textContent = message;
        errorEl.hidden = false;
    }
    if (input && input.closest('.form-field')) {
        input.closest('.form-field').classList.add('has-error');
    }
}

function hideEditFormError() {
    const alert = state.elements.editUserFormError;
    if (alert) {
        alert.hidden = true;
        alert.classList.remove('form-alert-error', 'form-alert-success');
    }
    const text = state.elements.editUserFormErrorText;
    if (text) text.textContent = '';
}

function showEditFormError(message) {
    const alert = state.elements.editUserFormError;
    const text = state.elements.editUserFormErrorText;
    if (text) text.textContent = message;
    if (alert) {
        alert.classList.remove('form-alert-success');
        alert.classList.add('form-alert-error');
        alert.hidden = false;
    }
}

function showEditSuccessMessage(message) {
    const alert = state.elements.editUserFormError;
    const text = state.elements.editUserFormErrorText;

    if (!alert || !text) return;

    text.textContent = message;
    alert.classList.remove('form-alert-error');
    alert.classList.add('form-alert-success');
    alert.hidden = false;

    if (successTimer) clearTimeout(successTimer);
    successTimer = setTimeout(() => {
        hideEditFormError();
    }, 4000);
}

function setEditSubmitBusy(busy) {
    const btn = state.elements.editUserSubmitBtn;
    if (!btn) return;
    btn.disabled = busy;
    btn.textContent = busy ? 'Guardando…' : 'Guardar cambios';
}

/**
 * Valida los campos EDITABLES (username, email, roleId) en el cliente.
 * No incluye contraseña ni estado: el contrato PUT no los permite desde aquí.
 */
function validateEditForm() {
    const { editField } = state.elements;
    const username = editField.username?.value.trim() || '';
    const email = editField.email?.value.trim() || '';
    const roleValue = editField.roleId?.value || '';

    let valid = true;
    clearAllEditFieldErrors();

    if (username.length === 0) {
        setEditFieldError('username', 'El usuario es obligatorio.');
        valid = false;
    } else if (username.length > 50) {
        setEditFieldError('username', 'Máximo 50 caracteres.');
        valid = false;
    }

    if (email.length === 0) {
        setEditFieldError('email', 'El email es obligatorio.');
        valid = false;
    } else if (email.length > 100) {
        setEditFieldError('email', 'Máximo 100 caracteres.');
        valid = false;
    } else if (!EMAIL_PATTERN.test(email)) {
        setEditFieldError('email', 'El email no tiene un formato válido.');
        valid = false;
    }

    const roleId = Number.parseInt(roleValue, 10);
    if (!roleValue || !Number.isSafeInteger(roleId) || roleId < 1) {
        setEditFieldError('roleId', 'Selecciona un rol válido.');
        valid = false;
    }

    if (!valid) return null;

    return { username, email, roleId };
}

async function submitEditUser() {
    const userId = state.editingUserId;
    if (!Number.isSafeInteger(userId) || userId < 1) return;

    hideEditFormError();

    const payload = validateEditForm();
    if (!payload) {
        showEditFormError('Revisa los campos marcados.');
        return;
    }

    setEditSubmitBusy(true);

    try {
        await apiFetch(`/usuarios/${userId}`, {
            method: 'PUT',
            // Solo se envían los campos editables permitidos por el contrato PUT.
            // No se envía `password` ni `active`.
            body: JSON.stringify({
                username: payload.username,
                email: payload.email,
                roleId: payload.roleId,
            }),
        });

        closeEditModal();
        showSuccessMessage('Usuario actualizado correctamente.');

        // Recarga conservando filtros, ordenamiento y paginación actuales.
        await loadUsers();
    } catch (error) {
        handleEditError(error);
    } finally {
        setEditSubmitBusy(false);
    }
}

function handleEditError(error) {
    console.error('Error al editar usuario:', error);

    if (error.status === 400 && Array.isArray(error.errors) && error.errors.length) {
        let hasFieldError = false;
        for (const item of error.errors) {
            if (item && item.field && state.elements.editFieldError?.[item.field] !== undefined) {
                setEditFieldError(item.field, item.message || 'Valor inválido.');
                hasFieldError = true;
            }
        }
        showEditFormError(hasFieldError ? 'Revisa los campos marcados.' : (error.message || 'Datos inválidos.'));
        return;
    }

    if (error.status === 401) {
        showEditFormError('Tu sesión ha expirado. Vuelve a iniciar sesión.');
        return;
    }

    if (error.status === 403) {
        showEditFormError('No tienes permisos para editar usuarios.');
        return;
    }

    if (error.status === 404) {
        showEditFormError('El usuario no existe o fue eliminado.');
        return;
    }

    if (error.status === 429) {
        showEditFormError('Demasiadas solicitudes. Intenta nuevamente en unos momentos.');
        return;
    }

    if (error.status >= 500) {
        showEditFormError('Error del servidor. Intenta nuevamente más tarde.');
        return;
    }

    showEditFormError(error.message || 'No se pudo actualizar el usuario.');
}

// ============================================================
// Activar / Desactivar usuario (PATCH /:id/estado)
// ============================================================

function openStatusConfirm(userId, currentlyActive, username) {
    if (state.statusUpdatingId !== null) return;

    const action = currentlyActive ? 'desactivar' : 'activar';
    const label = username ? `"${username}"` : `con ID ${userId}`;
    const question = `¿Deseas ${action} este usuario?\n\nUsuario: ${label}`;

    // Cancelar aborta la operación: no se ejecuta el PATCH.
    if (!window.confirm(question)) {
        return;
    }

    submitStatusChange(userId, !currentlyActive, username);
}

async function submitStatusChange(userId, nextActive, username) {
    if (state.statusUpdatingId !== null) return;

    state.statusUpdatingId = userId;
    setStatusButtonsBusy(true);

    try {
        // El contrato del backend espera `{ active }` con 0/1.
        // Se envía 1 para activar y 0 para desactivar.
        await apiFetch(`/usuarios/${userId}/estado`, {
            method: 'PATCH',
            body: JSON.stringify({ active: nextActive ? 1 : 0 }),
        });

        const label = username ? `"${username}"` : `con ID ${userId}`;
        showToast(
            nextActive
                ? `Usuario ${label} activado correctamente.`
                : `Usuario ${label} desactivado correctamente.`,
            'success'
        );

        // Recarga conservando filtros, ordenamiento y paginación actuales.
        await loadUsers();
    } catch (error) {
        handleStatusError(error);
    } finally {
        state.statusUpdatingId = null;
        setStatusButtonsBusy(false);
    }
}

function setStatusButtonsBusy(busy) {
    const buttons = state.elements.root?.querySelectorAll('[data-status-user-id]');
    if (!buttons) return;
    buttons.forEach(btn => {
        btn.disabled = busy;
    });
}

function handleStatusError(error) {
    console.error('Error al cambiar el estado del usuario:', error);

    let message = 'No se pudo cambiar el estado del usuario.';

    if (error.status === 400) {
        message = Array.isArray(error.errors) && error.errors.length
            ? `Datos inválidos: ${error.errors.map(e => e.message).join(', ')}`
            : 'Datos inválidos.';
    } else if (error.status === 401) {
        message = 'Tu sesión ha expirado. Vuelve a iniciar sesión.';
    } else if (error.status === 403) {
        message = 'No tienes permisos para cambiar el estado de usuarios.';
    } else if (error.status === 404) {
        message = 'El usuario no existe o fue eliminado.';
    } else if (error.status === 409) {
        message = error.message || 'La operación entra en conflicto con el estado actual.';
    } else if (error.status === 429) {
        message = 'Demasiadas solicitudes. Intenta nuevamente en unos momentos.';
    } else if (error.status >= 500) {
        message = 'Error del servidor. Intenta nuevamente más tarde.';
    } else if (error.message) {
        message = error.message;
    }

    showToast(message, 'error');
}

function showToast(message, variant = 'success') {
    const region = state.elements.toastRegion;
    if (!region) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${variant === 'error' ? 'error' : 'success'}`;
    toast.setAttribute('role', variant === 'error' ? 'alert' : 'status');
    toast.textContent = message;

    region.appendChild(toast);

    const remove = () => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    };

    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(remove, 4200);
}

// ============================================================
// Ver detalles de usuario (GET /:id, solo lectura)
// ============================================================

async function openDetailModal(userId) {
    const { detailUserModal } = state.elements;
    if (!detailUserModal) return;

    state.detailUserId = userId;
    resetDetailModal();
    lastFocusedElement = document.activeElement;
    detailUserModal.hidden = false;
    setDetailLoading(true);

    try {
        const response = await apiFetch(`/usuarios/${userId}`);

        if (!response || !response.data) {
            throw new Error('Respuesta inválida del servidor');
        }

        // El usuario pudo cerrar el modal mientras cargaba.
        if (state.detailUserId !== userId) return;

        renderDetailContent(response.data);
        setDetailLoading(false);
    } catch (error) {
        if (state.detailUserId !== userId) return;
        setDetailLoading(false);
        handleDetailError(error);
    }
}

function closeDetailModal() {
    const { detailUserModal } = state.elements;
    if (!detailUserModal || detailUserModal.hidden) return;

    detailUserModal.hidden = true;
    state.detailUserId = null;
    resetDetailModal();

    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
    }
    lastFocusedElement = null;
}

function handleDetailModalKeydown(event) {
    if (event.key !== 'Escape') return;

    const { detailUserModal } = state.elements;
    if (detailUserModal && !detailUserModal.hidden) {
        closeDetailModal();
    }
}

function resetDetailModal() {
    hideDetailError();

    const content = state.elements.detailUserContent;
    if (content) {
        content.innerHTML = '';
        content.hidden = true;
    }
    setDetailLoading(false);
}

function setDetailLoading(loading) {
    const loadingEl = state.elements.detailUserLoading;
    const contentEl = state.elements.detailUserContent;

    if (loadingEl) loadingEl.hidden = !loading;
    if (contentEl && loading) contentEl.hidden = true;
}

function hideDetailError() {
    const alert = state.elements.detailUserFormError;
    if (alert) alert.hidden = true;
    const text = state.elements.detailUserFormErrorText;
    if (text) text.textContent = '';
}

function showDetailError(message) {
    const alert = state.elements.detailUserFormError;
    const text = state.elements.detailUserFormErrorText;
    if (text) text.textContent = message;
    if (alert) alert.hidden = false;
}

/**
 * Construye la lista de solo lectura con los campos que el backend entrega.
 * Nunca muestra password ni password_hash.
 */
function renderDetailContent(user) {
    const content = state.elements.detailUserContent;
    if (!content) return;

    const rows = [
        ['ID', user.id],
        ['Nombre de usuario', user.username],
        ['Correo electrónico', user.email],
        ['Rol', user.role],
        ['Estado', user.active ? 'Activo' : 'Inactivo'],
        ['Fecha de creación', formatDateTime(user.createdAt)],
        ['Última actualización', user.updatedAt ? formatDateTime(user.updatedAt) : '—'],
    ];

    content.innerHTML = '';

    for (const [label, value] of rows) {
        const dt = document.createElement('dt');
        dt.textContent = label;

        const dd = document.createElement('dd');
        dd.textContent = value === undefined || value === null || value === '' ? '—' : String(value);

        content.appendChild(dt);
        content.appendChild(dd);
    }

    content.hidden = false;
}

function handleDetailError(error) {
    console.error('Error al obtener los detalles del usuario:', error);

    let message = 'No se pudieron cargar los detalles del usuario.';

    if (error.status === 400) {
        message = 'ID de usuario inválido.';
    } else if (error.status === 401) {
        message = 'Tu sesión ha expirado. Vuelve a iniciar sesión.';
    } else if (error.status === 403) {
        message = 'No tienes permisos para ver este usuario.';
    } else if (error.status === 404) {
        message = 'El usuario no existe o fue eliminado.';
    } else if (error.status === 429) {
        message = 'Demasiadas solicitudes. Intenta nuevamente en unos momentos.';
    } else if (error.status >= 500) {
        message = 'Error del servidor. Intenta nuevamente más tarde.';
    } else if (error.message) {
        message = error.message;
    }

    showDetailError(message);
}

function resetFilters() {
    state.filters = {
        search: '',
        role: '',
        active: '',
        dateFrom: '',
        dateTo: '',
        sortBy: DEFAULT_SORT_BY,
        sortOrder: DEFAULT_SORT_ORDER,
    };
    state.pagination.page = DEFAULT_PAGE;

    const { searchInput, filterRole, filterActive, filterDateFrom, filterDateTo, pageSize } = state.elements;

    if (searchInput) searchInput.value = '';
    if (filterRole) filterRole.value = '';
    if (filterActive) filterActive.value = '';
    if (filterDateFrom) filterDateFrom.value = '';
    if (filterDateTo) filterDateTo.value = '';
    if (pageSize) pageSize.value = DEFAULT_LIMIT;

    updateSortIndicators(DEFAULT_SORT_BY);
    loadUsers();
}

async function loadUsers() {
    const requestId = ++currentRequestId;

    showLoading(true);
    hideError();
    hideTable();
    hideEmpty();

    try {
        const params = buildQueryParams();
        const response = await apiFetch(`/usuarios${params}`);

        if (requestId !== currentRequestId) return;

        if (!response || !response.data) {
            throw new Error('Respuesta inválida del servidor');
        }

        state.users = response.data.users || [];
        state.pagination = { ...state.pagination, ...response.data.pagination };
        state.filters = { ...state.filters, ...response.data.filters };

        if (requestId !== currentRequestId) return;

        renderUsers();
        renderPagination();

        if (state.users.length === 0) {
            showEmpty(getEmptyMessage());
        } else {
            showTable();
        }

        showLoading(false);
    } catch (error) {
        if (requestId !== currentRequestId) return;
        handleError(error);
    }
}

function buildQueryParams() {
    const params = new URLSearchParams();

    if (state.filters.search) params.set('search', state.filters.search);
    if (state.filters.role) params.set('role', state.filters.role);
    if (state.filters.active !== undefined && state.filters.active !== '') params.set('active', state.filters.active);
    if (state.filters.dateFrom) params.set('dateFrom', state.filters.dateFrom);
    if (state.filters.dateTo) params.set('dateTo', state.filters.dateTo);
    if (state.filters.sortBy) params.set('sortBy', state.filters.sortBy);
    if (state.filters.sortOrder) params.set('sortOrder', state.filters.sortOrder);

    params.set('page', String(state.pagination.page));
    params.set('limit', String(state.pagination.limit));

    const queryString = params.toString();
    return queryString ? `?${queryString}` : '';
}


function renderUsers() {
    const tbody = state.elements.usersTableBody;
    if (!tbody) return;

    tbody.innerHTML = '';

    if (state.users.length === 0) {
        return;
    }

    const canView = state.permissions.includes('usuarios.listar');
    const canEdit = state.permissions.includes('usuarios.editar');
    const canStatus = state.permissions.includes('usuarios.desactivar');
    const fragment = document.createDocumentFragment();

    for (const user of state.users) {
        const tr = document.createElement('tr');

        const isActive = Boolean(user.active);
        const userLabel = user.username;
        let actionsHtml = '';

        if (canView) {
            actionsHtml += `
                    <button type="button" class="btn-action btn-detail" data-detail-user-id="${escapeHtml(String(user.id))}">
                        Ver detalles
                    </button>`;
        }

        if (canEdit) {
            actionsHtml += `
                    <button type="button" class="btn-action" data-edit-user-id="${escapeHtml(String(user.id))}">
                        Editar
                    </button>`;
        }

        if (canStatus) {
            const statusClass = isActive ? 'btn-status-deactivate' : 'btn-status-activate';
            const statusLabel = isActive ? 'Desactivar' : 'Activar';
            actionsHtml += `
                    <button type="button" class="btn-action ${statusClass}" data-status-user-id="${escapeHtml(String(user.id))}" data-status-active="${isActive ? '1' : '0'}" data-status-username="${escapeHtml(userLabel)}">
                        ${statusLabel}
                    </button>`;
        }

        const actionsCell = actionsHtml
            ? `<td class="actions-cell">${actionsHtml}</td>`
            : '';

        tr.innerHTML = `
            <td>${escapeHtml(String(user.id))}</td>
            <td>${escapeHtml(user.username)}</td>
            <td>${escapeHtml(user.email)}</td>
            <td>${escapeHtml(user.role)}</td>
            <td><span class="status-badge ${user.active ? 'active' : 'inactive'}">${user.active ? 'Activo' : 'Inactivo'}</span></td>
            <td>${formatDateTime(user.createdAt)}</td>
            <td>${user.updatedAt ? formatDateTime(user.updatedAt) : '—'}</td>
            ${actionsCell}
        `;

        fragment.appendChild(tr);
    }

    tbody.appendChild(fragment);
}

function renderPagination() {
    const { paginationInfo, pageSize, prevPageBtn, nextPageBtn, pageIndicator } = state.elements;

    const { page, limit, totalRecords, totalPages, hasNextPage, hasPreviousPage } = state.pagination;

    if (paginationInfo) {
        const start = totalRecords === 0 ? 0 : (page - 1) * limit + 1;
        const end = Math.min(page * limit, totalRecords);
        paginationInfo.textContent = `Mostrando ${start} a ${end} de ${totalRecords} registros`;
    }

    if (pageSize) {
        pageSize.value = String(limit);
    }

    if (prevPageBtn) {
        prevPageBtn.disabled = !hasPreviousPage;
    }

    if (nextPageBtn) {
        nextPageBtn.disabled = !hasNextPage;
    }

    if (pageIndicator) {
        pageIndicator.textContent = `Página ${page} de ${totalPages || 1}`;
    }

    showPagination();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDateTime(isoString) {
    if (!isoString) return '—';
    try {
        const date = new Date(isoString);
        if (isNaN(date.getTime())) return '—';
        return date.toLocaleString('es-ES', {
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

function getEmptyMessage() {
    const hasFilters = state.filters.search || state.filters.role || state.filters.active ||
                       state.filters.dateFrom || state.filters.dateTo;
    return hasFilters
        ? 'No se encontraron usuarios con los filtros aplicados.'
        : 'No hay usuarios registrados.';
}

function showLoading(show) {
    const el = state.elements.loadingState;
    if (el) el.hidden = !show;
}

function showError(message) {
    const errorState = state.elements.errorState;
    const errorMessage = state.elements.errorMessage;
    if (errorMessage) errorMessage.textContent = message || 'Error desconocido';
    if (errorState) errorState.hidden = false;
    showLoading(false);
    hideTable();
    hideEmpty();
    hidePagination();
}

function hideError() {
    const el = state.elements.errorState;
    if (el) el.hidden = true;
}

function showTable() {
    const el = state.elements.tableContainer;
    if (el) el.hidden = false;
}

function hideTable() {
    const el = state.elements.tableContainer;
    if (el) el.hidden = true;
}

function showEmpty(message) {
    const emptyState = state.elements.emptyState;
    const emptyMessage = state.elements.emptyMessage;
    if (emptyMessage) emptyMessage.textContent = message;
    if (emptyState) emptyState.hidden = false;
}

function hideEmpty() {
    const el = state.elements.emptyState;
    if (el) el.hidden = true;
}

function showPagination() {
    const el = state.elements.paginationNav;
    if (el) el.hidden = false;
}

function hidePagination() {
    const el = state.elements.paginationNav;
    if (el) el.hidden = true;
}

function handleError(error) {
    console.error('Error cargando usuarios:', error);

    let message = 'Error al cargar la lista de usuarios.';

    if (error.status === 401) {
        message = 'Tu sesión ha expirado. Serás redirigido al inicio de sesión.';
        setTimeout(() => {
            window.location.hash = '#/login';
        }, 2000);
    } else if (error.status === 403) {
        message = 'No tienes permisos para ver la lista de usuarios.';
    } else if (error.status === 400 && error.errors?.length) {
        message = `Error de validación: ${error.errors.map(e => e.message).join(', ')}`;
    } else if (error.status === 429) {
        message = 'Demasiadas solicitudes. Intenta nuevamente en unos momentos.';
    } else if (error.status >= 500) {
        message = 'Error del servidor. Intenta nuevamente más tarde.';
    } else if (error.message) {
        message = error.message;
    }

    showError(message);
}

function updateSortIndicators(activeSortBy) {
    state.elements.sortButtons.forEach(btn => {
        const th = btn.closest('th');
        if (!th) return;
        const sortBy = th.dataset.sort;
        const indicator = btn.querySelector('.sort-indicator');
        if (!indicator) return;

        btn.classList.remove('active');
        indicator.classList.remove('asc', 'desc');

        if (sortBy === activeSortBy) {
            btn.classList.add('active');
            indicator.classList.add(state.filters.sortOrder === 'ASC' ? 'asc' : 'desc');
        }
    });
}
