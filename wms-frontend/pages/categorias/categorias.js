import { apiFetch } from '../../services/api.js';
import { getCurrentUser } from '../../services/auth.js';

const PAGE_LIMIT = 20;

function createCell(value) {
    const cell = document.createElement('td');
    cell.textContent = value === null || value === undefined || value === ''
        ? '—'
        : String(value);
    return cell;
}

function createActionButton(label, action, categoryId, secondary = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `categories-button ${secondary
        ? 'categories-button-secondary'
        : 'categories-button-primary'}`;
    button.textContent = label;
    button.dataset.action = action;
    button.dataset.categoryId = String(categoryId);
    return button;
}

export async function init(root) {
    const elements = {
        filters: root.querySelector('#categoriesFilters'),
        search: root.querySelector('#categoriesSearch'),
        state: root.querySelector('#categoriesState'),
        clearFilters: root.querySelector('#clearCategoriesFilters'),
        createButton: root.querySelector('#createCategoryButton'),
        feedback: root.querySelector('#categoriesFeedback'),
        tableBody: root.querySelector('#categoriesTableBody'),
        actionsHeader: root.querySelector('#categoryActionsHeader'),
        paginationSummary: root.querySelector('#categoriesPaginationSummary'),
        previousButton: root.querySelector('#previousCategoriesPage'),
        nextButton: root.querySelector('#nextCategoriesPage'),
        modal: root.querySelector('#categoryModal'),
        modalTitle: root.querySelector('#categoryModalTitle'),
        form: root.querySelector('#categoryForm'),
        formError: root.querySelector('#categoryFormError'),
        name: root.querySelector('#categoryName'),
        description: root.querySelector('#categoryDescription'),
        saveButton: root.querySelector('#saveCategoryButton'),
    };

    if (Object.values(elements).some((element) => !element)) {
        throw new Error('La vista de categorías no contiene los controles requeridos.');
    }

    const user = await getCurrentUser();
    const permissions = new Set(
        Array.isArray(user.permissions) ? user.permissions : [],
    );
    const canCreate = permissions.has('categorias.crear');
    const canEdit = permissions.has('categorias.editar');
    const canDeactivate = permissions.has('categorias.anular');
    const canManage = canEdit || canDeactivate;

    elements.createButton.hidden = !canCreate;
    elements.actionsHeader.hidden = !canManage;

    let page = 1;
    let totalPages = 0;
    let requestId = 0;
    let searchTimer = null;
    let listController = null;
    let isDisposed = false;
    let isSaving = false;
    let editingCategoryId = null;
    let previouslyFocusedElement = null;
    const mutationControllers = new Set();
    const changingStatusIds = new Set();
    const categories = new Map();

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
        totalPages = pagination.totalPages;
        elements.paginationSummary.textContent = totalPages === 0
            ? '0 categorías'
            : `Página ${pagination.page} de ${totalPages} · ${pagination.total} categorías`;
        elements.previousButton.disabled = pagination.page <= 1 || totalPages === 0;
        elements.nextButton.disabled = pagination.page >= totalPages || totalPages === 0;
    }

    function appendCategoryRow(category) {
        const row = document.createElement('tr');
        row.append(
            createCell(category.nombre),
            createCell(category.descripcion),
            createCell(category.cantidad_productos),
        );

        const statusCell = document.createElement('td');
        const isActive = Number(category.activo) === 1;
        const status = document.createElement('span');
        status.className = `category-status ${isActive
            ? 'category-status-active'
            : 'category-status-inactive'}`;
        status.textContent = isActive ? 'Activa' : 'Inactiva';
        statusCell.append(status);
        row.append(statusCell);

        if (canManage) {
            const actionsCell = document.createElement('td');
            const actions = document.createElement('div');
            actions.className = 'category-row-actions';

            if (canEdit) {
                const editButton = createActionButton(
                    'Editar',
                    'edit',
                    category.id,
                    true,
                );
                editButton.setAttribute('aria-label', `Editar ${category.nombre}`);
                actions.append(editButton);
            }

            if (canDeactivate) {
                const action = isActive ? 'deactivate' : 'reactivate';
                const label = isActive ? 'Desactivar' : 'Reactivar';
                const statusButton = createActionButton(
                    label,
                    action,
                    category.id,
                    true,
                );
                statusButton.setAttribute(
                    'aria-label',
                    `${label} ${category.nombre}`,
                );
                actions.append(statusButton);
            }

            actionsCell.append(actions);
            row.append(actionsCell);
        }

        elements.tableBody.append(row);
    }

    async function loadCategories() {
        const currentRequestId = ++requestId;
        if (listController) listController.abort();
        listController = new AbortController();
        const request = listController;

        setFeedback('Cargando categorías…');
        elements.tableBody.replaceChildren();
        categories.clear();
        elements.previousButton.disabled = true;
        elements.nextButton.disabled = true;

        const params = new URLSearchParams({
            page: String(page),
            limit: String(PAGE_LIMIT),
        });
        const search = elements.search.value.trim();
        if (search) params.set('search', search);
        if (elements.state.value) params.set('activo', elements.state.value);

        try {
            const result = await apiFetch(
                `/almacen/categorias?${params.toString()}`,
                { signal: request.signal },
            );
            if (isDisposed || currentRequestId !== requestId) return;

            const data = result?.data;
            if (result?.success !== true
                || !data
                || !Array.isArray(data.items)
                || !data.pagination
                || !Number.isSafeInteger(data.pagination.page)
                || !Number.isSafeInteger(data.pagination.limit)
                || !Number.isSafeInteger(data.pagination.total)
                || !Number.isSafeInteger(data.pagination.totalPages)
                || !data.items.every((category) => (
                    category && Number.isSafeInteger(category.id) && category.id > 0
                ))) {
                throw new Error('El servidor devolvió una respuesta de categorías no válida.');
            }

            for (const category of data.items) {
                categories.set(category.id, category);
                appendCategoryRow(category);
            }
            updatePagination(data.pagination);
            setFeedback(data.items.length === 0
                ? 'No hay categorías que coincidan con los filtros.'
                : '');
        } catch (error) {
            if (isDisposed || currentRequestId !== requestId
                || error.name === 'AbortError') return;

            updatePagination({ page, total: 0, totalPages: 0 });
            setFeedback(error.status
                ? error.message
                : 'No se pudieron cargar las categorías. Comprueba la conexión e inténtalo de nuevo.',
            true);
        } finally {
            if (listController === request) listController = null;
        }
    }

    function openModal(category = null) {
        editingCategoryId = category ? category.id : null;
        previouslyFocusedElement = document.activeElement;
        elements.form.reset();
        setFormError('');
        elements.modalTitle.textContent = category
            ? 'Editar categoría'
            : 'Nueva categoría';
        elements.name.value = category ? category.nombre : '';
        elements.description.value = category ? category.descripcion || '' : '';
        elements.saveButton.textContent = category ? 'Guardar cambios' : 'Guardar';
        elements.modal.hidden = false;
        elements.name.focus();
    }

    function handleCreateButtonClick() {
        if (canCreate) openModal();
    }

    function closeModal() {
        if (elements.modal.hidden) return;
        elements.modal.hidden = true;
        editingCategoryId = null;
        setFormError('');
        if (previouslyFocusedElement instanceof HTMLElement) {
            previouslyFocusedElement.focus();
        }
        previouslyFocusedElement = null;
    }

    async function saveCategory(event) {
        event.preventDefault();
        if (isSaving || !elements.form.reportValidity()) return;

        const nombre = elements.name.value.normalize('NFC').trim().replace(/\s+/g, ' ');
        if (nombre.length < 2 || nombre.length > 100) {
            setFormError('El nombre debe tener entre 2 y 100 caracteres después de quitar espacios innecesarios.');
            elements.name.focus();
            return;
        }

        const descripcion = elements.description.value.trim();
        const payload = {
            nombre,
            descripcion: descripcion || null,
        };
        const isEditing = editingCategoryId !== null;
        const path = isEditing
            ? `/almacen/categorias/${editingCategoryId}`
            : '/almacen/categorias';
        const controller = new AbortController();
        mutationControllers.add(controller);
        isSaving = true;
        elements.saveButton.disabled = true;
        setFormError('');

        try {
            await apiFetch(path, {
                method: isEditing ? 'PUT' : 'POST',
                body: JSON.stringify(payload),
                signal: controller.signal,
            });
            if (isDisposed) return;

            closeModal();
            await loadCategories();
            if (!isDisposed) {
                setFeedback(isEditing
                    ? 'Categoría actualizada correctamente.'
                    : 'Categoría creada correctamente.');
            }
        } catch (error) {
            if (!isDisposed && error.name !== 'AbortError') {
                setFormError(error.status
                    ? error.message
                    : 'No se pudo guardar la categoría. Comprueba la conexión e inténtalo de nuevo.');
            }
        } finally {
            mutationControllers.delete(controller);
            isSaving = false;
            if (!isDisposed) elements.saveButton.disabled = false;
        }
    }

    async function changeCategoryStatus(category, action) {
        if (changingStatusIds.has(category.id)) return;
        const isReactivating = action === 'reactivate';
        const verb = isReactivating ? 'reactivar' : 'desactivar';
        if (!window.confirm(`¿Deseas ${verb} la categoría "${category.nombre}"?`)) {
            return;
        }

        const controller = new AbortController();
        mutationControllers.add(controller);
        changingStatusIds.add(category.id);
        setFeedback(`${isReactivating ? 'Reactivando' : 'Desactivando'} ${category.nombre}…`);
        try {
            await apiFetch(
                `/almacen/categorias/${category.id}/${isReactivating ? 'reactivar' : 'anular'}`,
                { method: 'PATCH', signal: controller.signal },
            );
            if (isDisposed) return;
            await loadCategories();
            if (!isDisposed) {
                setFeedback(`Categoría ${isReactivating ? 'reactivada' : 'desactivada'} correctamente.`);
            }
        } catch (error) {
            if (!isDisposed && error.name !== 'AbortError') {
                setFeedback(error.status
                    ? error.message
                    : `No se pudo ${verb} la categoría. Comprueba la conexión e inténtalo de nuevo.`,
                true);
            }
        } finally {
            mutationControllers.delete(controller);
            changingStatusIds.delete(category.id);
        }
    }

    function handleTableAction(event) {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const category = categories.get(Number(button.dataset.categoryId));
        if (!category) return;

        if (button.dataset.action === 'edit' && canEdit) {
            openModal(category);
        } else if ((button.dataset.action === 'deactivate'
            || button.dataset.action === 'reactivate') && canDeactivate) {
            void changeCategoryStatus(category, button.dataset.action);
        }
    }

    function submitSearch(event) {
        event.preventDefault();
        if (searchTimer) clearTimeout(searchTimer);
        page = 1;
        void loadCategories();
    }

    function scheduleSearch() {
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            page = 1;
            void loadCategories();
        }, 250);
    }

    function changeState() {
        page = 1;
        void loadCategories();
    }

    function clearFilters() {
        if (searchTimer) clearTimeout(searchTimer);
        elements.search.value = '';
        elements.state.value = '';
        page = 1;
        void loadCategories();
    }

    function showPreviousPage() {
        if (page > 1) {
            page -= 1;
            void loadCategories();
        }
    }

    function showNextPage() {
        if (page < totalPages) {
            page += 1;
            void loadCategories();
        }
    }

    function handleModalKeydown(event) {
        if (event.key === 'Escape' && !elements.modal.hidden) closeModal();
    }

    function handleModalClose(event) {
        if (event.target.closest('[data-close-category-modal]')) closeModal();
    }

    elements.filters.addEventListener('submit', submitSearch);
    elements.search.addEventListener('input', scheduleSearch);
    elements.state.addEventListener('change', changeState);
    elements.clearFilters.addEventListener('click', clearFilters);
    elements.createButton.addEventListener('click', handleCreateButtonClick);
    elements.tableBody.addEventListener('click', handleTableAction);
    elements.previousButton.addEventListener('click', showPreviousPage);
    elements.nextButton.addEventListener('click', showNextPage);
    elements.form.addEventListener('submit', saveCategory);
    elements.modal.addEventListener('click', handleModalClose);
    document.addEventListener('keydown', handleModalKeydown);

    void loadCategories();

    return () => {
        isDisposed = true;
        if (searchTimer) clearTimeout(searchTimer);
        if (listController) listController.abort();
        for (const controller of mutationControllers) controller.abort();
        elements.filters.removeEventListener('submit', submitSearch);
        elements.search.removeEventListener('input', scheduleSearch);
        elements.state.removeEventListener('change', changeState);
        elements.clearFilters.removeEventListener('click', clearFilters);
        elements.createButton.removeEventListener('click', handleCreateButtonClick);
        elements.tableBody.removeEventListener('click', handleTableAction);
        elements.previousButton.removeEventListener('click', showPreviousPage);
        elements.nextButton.removeEventListener('click', showNextPage);
        elements.form.removeEventListener('submit', saveCategory);
        elements.modal.removeEventListener('click', handleModalClose);
        document.removeEventListener('keydown', handleModalKeydown);
    };
}
