import { apiFetch } from '../../services/api.js';
import { getCurrentUser } from '../../services/auth.js';

const PAGE_LIMIT = 20;
const MAX_ADDRESS_BYTES = 65535;
const EMAIL_LOCAL_PART_PATTERN = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const EMAIL_DOMAIN_LABEL_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;

function isValidEmail(email) {
    if (typeof email !== 'string' || email.length > 100) return false;

    const separator = email.indexOf('@');
    if (separator <= 0 || separator !== email.lastIndexOf('@')) return false;

    const localPart = email.slice(0, separator);
    const domain = email.slice(separator + 1);
    if (localPart.length > 64 || !EMAIL_LOCAL_PART_PATTERN.test(localPart)
        || domain.length > 253
        || domain.startsWith('.')
        || domain.endsWith('.')
        || domain.startsWith('-')
        || domain.endsWith('-')
        || domain.includes('..')) {
        return false;
    }

    const labels = domain.split('.');
    return labels.length >= 2 && labels.every((label) => (
        label.length <= 63 && EMAIL_DOMAIN_LABEL_PATTERN.test(label)
    ));
}

function createCell(value) {
    const cell = document.createElement('td');
    cell.textContent = value === null || value === undefined || value === ''
        ? '—'
        : String(value);
    return cell;
}

function createActionButton(label, action, providerId) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'providers-button providers-button-secondary';
    button.textContent = label;
    button.dataset.action = action;
    button.dataset.providerId = String(providerId);
    return button;
}

function getErrorMessage(error, fallback) {
    if (error.status === 400) {
        return error.message || 'Revisa los datos ingresados e inténtalo nuevamente.';
    }
    if (error.status === 401) {
        return 'Tu sesión ya no es válida. Inicia sesión nuevamente.';
    }
    if (error.status === 403) {
        return 'No tienes autorización para realizar esta acción.';
    }
    if (error.status === 404) {
        return 'No se encontró el recurso solicitado. Actualiza la vista e inténtalo nuevamente.';
    }
    if (error.status === 409) {
        return 'Ya existe un proveedor con ese RUC.';
    }
    if (error.status >= 500) {
        return 'Ocurrió un error interno. Inténtalo nuevamente más tarde.';
    }
    return fallback;
}

export async function init(root) {
    const elements = {
        filters: root.querySelector('#providersFilters'),
        search: root.querySelector('#providersSearch'),
        clearSearch: root.querySelector('#clearProvidersSearch'),
        createButton: root.querySelector('#createProviderButton'),
        feedback: root.querySelector('#providersFeedback'),
        tableBody: root.querySelector('#providersTableBody'),
        actionsHeader: root.querySelector('#providerActionsHeader'),
        paginationSummary: root.querySelector('#providersPaginationSummary'),
        previousButton: root.querySelector('#previousProvidersPage'),
        nextButton: root.querySelector('#nextProvidersPage'),
        modal: root.querySelector('#providerModal'),
        modalTitle: root.querySelector('#providerModalTitle'),
        closeModalButton: root.querySelector('#closeProviderModal'),
        form: root.querySelector('#providerForm'),
        formError: root.querySelector('#providerFormError'),
        ruc: root.querySelector('#providerRuc'),
        businessName: root.querySelector('#providerBusinessName'),
        phone: root.querySelector('#providerPhone'),
        email: root.querySelector('#providerEmail'),
        address: root.querySelector('#providerAddress'),
        saveButton: root.querySelector('#saveProviderButton'),
        cancelButton: root.querySelector('#cancelProviderForm'),
    };

    if (Object.values(elements).some((element) => !element)) {
        throw new Error('La vista de proveedores no contiene los controles requeridos.');
    }

    const user = await getCurrentUser();
    const permissions = new Set(
        Array.isArray(user.permissions) ? user.permissions : [],
    );
    const canCreate = permissions.has('proveedores.crear');
    const canEdit = permissions.has('proveedores.editar');
    const canChangeStatus = permissions.has('proveedores.anular');

    elements.createButton.hidden = !canCreate;
    elements.actionsHeader.hidden = false;

    let page = 1;
    let totalPages = 0;
    let listRequestId = 0;
    let detailRequestId = 0;
    let searchTimer = null;
    let listController = null;
    let detailController = null;
    let isDisposed = false;
    let isSaving = false;
    let formMode = null;
    let editingProviderId = null;
    let previouslyFocusedElement = null;
    const mutationControllers = new Set();
    const busyProviderIds = new Set();
    const providers = new Map();

    function setFeedback(message, isError = false) {
        elements.feedback.textContent = message;
        elements.feedback.hidden = !message;
        elements.feedback.setAttribute('role', isError ? 'alert' : 'status');
    }

    function setFormError(message) {
        elements.formError.textContent = message;
        elements.formError.hidden = !message;
    }

    function updatePagination(pagination) {
        page = pagination.page;
        totalPages = pagination.totalPages;
        elements.paginationSummary.textContent = totalPages === 0
            ? '0 proveedores'
            : `Página ${pagination.page} de ${totalPages} · ${pagination.total} proveedores`;
        elements.previousButton.disabled = pagination.page <= 1 || totalPages === 0;
        elements.nextButton.disabled = pagination.page >= totalPages || totalPages === 0;
    }

    function appendProviderRow(provider) {
        const row = document.createElement('tr');
        row.append(
            createCell(provider.id),
            createCell(provider.ruc),
            createCell(provider.razon_social),
            createCell(provider.telefono),
            createCell(provider.email),
        );

        const statusCell = document.createElement('td');
        const isActive = Number(provider.activo) === 1;
        const status = document.createElement('span');
        status.className = `provider-status ${isActive
            ? 'provider-status-active'
            : 'provider-status-inactive'}`;
        status.textContent = isActive ? 'Activo' : 'Inactivo';
        statusCell.append(status);
        row.append(statusCell);

        const actionsCell = document.createElement('td');
        const actions = document.createElement('div');
        actions.className = 'provider-row-actions';
        actions.append(createActionButton('Ver', 'view', provider.id));

        if (canEdit) {
            actions.append(createActionButton('Editar', 'edit', provider.id));
        }
        if (canChangeStatus) {
            actions.append(createActionButton(
                isActive ? 'Desactivar' : 'Reactivar',
                isActive ? 'deactivate' : 'reactivate',
                provider.id,
            ));
        }
        for (const button of actions.querySelectorAll('button')) {
            button.setAttribute(
                'aria-label',
                `${button.textContent} proveedor ${provider.razon_social}`,
            );
            button.disabled = busyProviderIds.has(provider.id);
        }
        actionsCell.append(actions);
        row.append(actionsCell);
        elements.tableBody.append(row);
    }

    async function loadProviders() {
        const currentRequestId = ++listRequestId;
        if (listController) listController.abort();
        listController = new AbortController();
        const request = listController;

        setFeedback('Cargando proveedores…');
        elements.tableBody.replaceChildren();
        providers.clear();
        elements.previousButton.disabled = true;
        elements.nextButton.disabled = true;

        const params = new URLSearchParams({
            page: String(page),
            limit: String(PAGE_LIMIT),
        });
        const search = elements.search.value.trim();
        if (search) params.set('search', search);

        try {
            const result = await apiFetch(
                `/almacen/proveedores?${params.toString()}`,
                { signal: request.signal },
            );
            if (isDisposed || currentRequestId !== listRequestId) return false;

            const data = result?.data;
            if (result?.success !== true
                || !data
                || !Array.isArray(data.items)
                || !data.pagination
                || !Number.isSafeInteger(data.pagination.page)
                || !Number.isSafeInteger(data.pagination.limit)
                || !Number.isSafeInteger(data.pagination.total)
                || !Number.isSafeInteger(data.pagination.totalPages)
                || !data.items.every((provider) => (
                    provider
                    && Number.isSafeInteger(provider.id)
                    && provider.id > 0
                    && typeof provider.ruc === 'string'
                    && typeof provider.razon_social === 'string'
                ))) {
                throw new Error('El servidor devolvió una respuesta de proveedores no válida.');
            }

            for (const provider of data.items) {
                providers.set(provider.id, provider);
                appendProviderRow(provider);
            }
            updatePagination(data.pagination);
            setFeedback(data.items.length === 0
                ? 'No hay proveedores que coincidan con la búsqueda.'
                : '');
            return true;
        } catch (error) {
            if (isDisposed || currentRequestId !== listRequestId
                || error.name === 'AbortError') return false;

            updatePagination({ page, total: 0, totalPages: 0, limit: PAGE_LIMIT });
            setFeedback(
                getErrorMessage(error, 'No se pudieron cargar los proveedores. Comprueba la conexión e inténtalo de nuevo.'),
                true,
            );
            return false;
        } finally {
            if (listController === request) listController = null;
        }
    }

    function abortDetailRequest() {
        detailRequestId += 1;
        if (detailController) {
            detailController.abort();
            detailController = null;
        }
    }

    async function loadProviderDetail(providerId) {
        abortDetailRequest();
        const currentRequestId = detailRequestId;
        const controller = new AbortController();
        detailController = controller;
        mutationControllers.add(controller);

        try {
            const result = await apiFetch(
                `/almacen/proveedores/${providerId}`,
                { signal: controller.signal },
            );
            if (isDisposed || currentRequestId !== detailRequestId) return null;

            const provider = result?.data;
            if (result?.success !== true
                || !provider
                || provider.id !== providerId
                || typeof provider.ruc !== 'string'
                || typeof provider.razon_social !== 'string') {
                throw new Error('El servidor devolvió un detalle de proveedor no válido.');
            }
            return provider;
        } finally {
            mutationControllers.delete(controller);
            if (detailController === controller) detailController = null;
        }
    }

    function setFieldsReadOnly(readOnly) {
        for (const field of [
            elements.ruc,
            elements.businessName,
            elements.phone,
            elements.email,
            elements.address,
        ]) {
            field.readOnly = readOnly;
        }
    }

    function openModal(mode, provider = null) {
        abortDetailRequest();
        formMode = mode;
        editingProviderId = provider ? provider.id : null;
        previouslyFocusedElement = document.activeElement;
        elements.form.reset();
        setFormError('');
        elements.modalTitle.textContent = mode === 'create'
            ? 'Nuevo proveedor'
            : mode === 'edit'
                ? 'Editar proveedor'
                : 'Detalle del proveedor';
        elements.ruc.value = provider ? provider.ruc : '';
        elements.businessName.value = provider ? provider.razon_social : '';
        elements.phone.value = provider ? provider.telefono || '' : '';
        elements.email.value = provider ? provider.email || '' : '';
        elements.address.value = provider ? provider.direccion || '' : '';
        setFieldsReadOnly(mode === 'view');
        elements.saveButton.hidden = mode === 'view';
        elements.saveButton.textContent = mode === 'edit'
            ? 'Guardar cambios'
            : 'Guardar';
        elements.modal.hidden = false;
        if (mode === 'view') {
            elements.closeModalButton.focus();
        } else {
            elements.ruc.focus();
        }
    }

    function closeModal(force = false) {
        if (elements.modal.hidden || (isSaving && !force)) return;
        abortDetailRequest();
        elements.modal.hidden = true;
        formMode = null;
        editingProviderId = null;
        setFormError('');
        elements.form.reset();
        setFieldsReadOnly(false);
        elements.saveButton.hidden = false;
        if (previouslyFocusedElement instanceof HTMLElement) {
            previouslyFocusedElement.focus();
        }
        previouslyFocusedElement = null;
    }

    function validateForm() {
        const ruc = elements.ruc.value;
        if (!/^\d{11}$/.test(ruc)) {
            return { error: 'El RUC debe contener exactamente 11 dígitos numéricos.' };
        }

        const razonSocial = elements.businessName.value.trim();
        if (!razonSocial || razonSocial.length > 150) {
            return { error: 'La razón social es obligatoria y no puede superar 150 caracteres.' };
        }

        const telefono = elements.phone.value.trim();
        if (telefono.length > 20) {
            return { error: 'El teléfono no puede superar 20 caracteres.' };
        }

        const email = elements.email.value.trim();
        if (email.length > 100 || (email && !isValidEmail(email))) {
            return { error: 'Ingresa un correo válido de máximo 100 caracteres.' };
        }

        const rawAddress = elements.address.value;
        if (rawAddress.length > 0 && rawAddress.trim().length === 0) {
            return { error: 'La dirección no puede contener únicamente espacios.' };
        }
        const address = rawAddress.trim();
        if (new TextEncoder().encode(address).length > MAX_ADDRESS_BYTES) {
            return { error: 'La dirección no puede superar 65.535 bytes en UTF-8.' };
        }

        return {
            data: {
                ruc,
                razon_social: razonSocial,
                telefono: telefono || null,
                email: email || null,
                direccion: address || null,
            },
        };
    }

    function createMutationController() {
        const controller = new AbortController();
        mutationControllers.add(controller);
        return controller;
    }

    async function saveProvider(event) {
        event.preventDefault();
        if (isSaving || formMode === 'view'
            || !elements.form.reportValidity()) return;
        if ((formMode === 'create' && !canCreate)
            || (formMode === 'edit' && !canEdit)) {
            setFormError('No tienes autorización para realizar esta acción.');
            return;
        }

        const validation = validateForm();
        if (validation.error) {
            setFormError(validation.error);
            return;
        }

        const isEditing = formMode === 'edit';
        const requestPath = isEditing
            ? `/almacen/proveedores/${editingProviderId}`
            : '/almacen/proveedores';
        const controller = createMutationController();
        isSaving = true;
        elements.saveButton.disabled = true;
        elements.cancelButton.disabled = true;
        elements.closeModalButton.disabled = true;
        setFormError('');

        try {
            const result = await apiFetch(requestPath, {
                method: isEditing ? 'PUT' : 'POST',
                body: JSON.stringify(validation.data),
                signal: controller.signal,
            });
            if (isDisposed) return;
            if (result?.success !== true) {
                throw new Error('El servidor no confirmó la operación.');
            }

            closeModal(true);
            const refreshed = await loadProviders();
            if (!isDisposed) {
                setFeedback(
                    refreshed
                        ? (isEditing
                            ? 'Proveedor actualizado correctamente.'
                            : 'Proveedor creado correctamente.')
                        : 'La operación se completó, pero no se pudo actualizar el listado. Recarga la vista.',
                    !refreshed,
                );
            }
        } catch (error) {
            if (!isDisposed && error.name !== 'AbortError') {
                setFormError(getErrorMessage(
                    error,
                    'No se pudo guardar el proveedor. Comprueba la conexión e inténtalo de nuevo.',
                ));
            }
        } finally {
            mutationControllers.delete(controller);
            isSaving = false;
            if (!isDisposed) {
                elements.saveButton.disabled = false;
                elements.cancelButton.disabled = false;
                elements.closeModalButton.disabled = false;
            }
        }
    }

    async function changeProviderStatus(provider, action) {
        const isDeactivating = action === 'deactivate';
        if (!canChangeStatus) return;
        const verb = isDeactivating ? 'desactivar' : 'reactivar';
        if (!window.confirm(`¿Deseas ${verb} al proveedor "${provider.razon_social}"?`)) {
            return;
        }

        const controller = createMutationController();
        try {
            const result = await apiFetch(
                `/almacen/proveedores/${provider.id}/${isDeactivating ? 'desactivar' : 'reactivar'}`,
                { method: 'PATCH', signal: controller.signal },
            );
            if (isDisposed) return;
            if (result?.success !== true) {
                throw new Error('El servidor no confirmó la operación.');
            }

            const refreshed = await loadProviders();
            if (!isDisposed) {
                setFeedback(
                    refreshed
                        ? (isDeactivating
                            ? 'Proveedor desactivado correctamente.'
                            : 'Proveedor reactivado correctamente.')
                        : 'La operación se completó, pero no se pudo actualizar el listado. Recarga la vista.',
                    !refreshed,
                );
            }
        } catch (error) {
            if (!isDisposed && error.name !== 'AbortError') {
                setFeedback(
                    getErrorMessage(error, `No se pudo ${verb} el proveedor. Comprueba la conexión e inténtalo de nuevo.`),
                    true,
                );
            }
        } finally {
            mutationControllers.delete(controller);
        }
    }

    async function handleTableAction(event) {
        const button = event.target.closest('button[data-action]');
        if (!button || button.disabled) return;
        const providerId = Number(button.dataset.providerId);
        const provider = providers.get(providerId);
        if (!provider || busyProviderIds.has(providerId)) return;

        const action = button.dataset.action;
        if (action === 'edit' && !canEdit) return;
        if ((action === 'deactivate' || action === 'reactivate')
            && !canChangeStatus) return;

        busyProviderIds.add(providerId);
        button.disabled = true;
        try {
            if (action === 'view' || action === 'edit') {
                const detail = await loadProviderDetail(providerId);
                if (!detail || isDisposed) return;
                openModal(action, detail);
                return;
            }
            if (action === 'deactivate' || action === 'reactivate') {
                await changeProviderStatus(provider, action);
            }
        } catch (error) {
            if (!isDisposed && error.name !== 'AbortError') {
                setFeedback(
                    getErrorMessage(error, 'No se pudo consultar el proveedor. Comprueba la conexión e inténtalo de nuevo.'),
                    true,
                );
            }
        } finally {
            busyProviderIds.delete(providerId);
            if (button.isConnected) button.disabled = false;
            for (const actionButton of elements.tableBody.querySelectorAll(
                'button[data-provider-id]',
            )) {
                if (Number(actionButton.dataset.providerId) === providerId) {
                    actionButton.disabled = false;
                }
            }
        }
    }

    function invalidatePendingSearch() {
        listRequestId += 1;
        if (listController) {
            listController.abort();
            listController = null;
        }
    }

    function submitSearch(event) {
        event.preventDefault();
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = null;
        page = 1;
        void loadProviders();
    }

    function scheduleSearch() {
        if (searchTimer) clearTimeout(searchTimer);
        page = 1;
        invalidatePendingSearch();
        searchTimer = setTimeout(() => {
            searchTimer = null;
            void loadProviders();
        }, 250);
    }

    function clearSearch() {
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = null;
        elements.search.value = '';
        page = 1;
        void loadProviders();
    }

    function showPreviousPage() {
        if (page > 1) {
            page -= 1;
            void loadProviders();
        }
    }

    function showNextPage() {
        if (page < totalPages) {
            page += 1;
            void loadProviders();
        }
    }

    function handleCreateButtonClick() {
        if (canCreate) openModal('create');
    }

    function handleModalKeydown(event) {
        if (event.key === 'Escape' && !elements.modal.hidden) closeModal();
    }

    function handleModalClose(event) {
        if (event.target.closest('[data-close-provider-modal]')) closeModal();
    }

    elements.filters.addEventListener('submit', submitSearch);
    elements.search.addEventListener('input', scheduleSearch);
    elements.clearSearch.addEventListener('click', clearSearch);
    elements.createButton.addEventListener('click', handleCreateButtonClick);
    elements.tableBody.addEventListener('click', handleTableAction);
    elements.previousButton.addEventListener('click', showPreviousPage);
    elements.nextButton.addEventListener('click', showNextPage);
    elements.form.addEventListener('submit', saveProvider);
    elements.modal.addEventListener('click', handleModalClose);
    document.addEventListener('keydown', handleModalKeydown);

    void loadProviders();

    return () => {
        isDisposed = true;
        if (searchTimer) clearTimeout(searchTimer);
        if (listController) listController.abort();
        if (detailController) detailController.abort();
        for (const controller of mutationControllers) controller.abort();
        elements.filters.removeEventListener('submit', submitSearch);
        elements.search.removeEventListener('input', scheduleSearch);
        elements.clearSearch.removeEventListener('click', clearSearch);
        elements.createButton.removeEventListener('click', handleCreateButtonClick);
        elements.tableBody.removeEventListener('click', handleTableAction);
        elements.previousButton.removeEventListener('click', showPreviousPage);
        elements.nextButton.removeEventListener('click', showNextPage);
        elements.form.removeEventListener('submit', saveProvider);
        elements.modal.removeEventListener('click', handleModalClose);
        document.removeEventListener('keydown', handleModalKeydown);
    };
}
