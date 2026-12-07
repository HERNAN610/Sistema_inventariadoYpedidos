import { apiFetch } from '../../services/api.js';
import { getCurrentUser } from '../../services/auth.js';

const PAGE_LIMIT = 20;
const CATEGORY_PAGE_LIMIT = 100;
const FOCUSABLE_SELECTOR = [
    'a[href]',
    'area[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(',');

function createCell(value, className = '') {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    cell.textContent = value === null || value === undefined || value === ''
        ? '—'
        : String(value);
    return cell;
}

function formatPrice(value) {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount.toFixed(2) : '—';
}

function createBadge(text, className) {
    const badge = document.createElement('span');
    badge.className = className;
    badge.textContent = text;
    return badge;
}

function createActionButton(label, action, product, secondary = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `products-button ${secondary
        ? 'products-button-secondary'
        : 'products-button-primary'}`;
    button.textContent = label;
    button.dataset.action = action;
    button.dataset.productId = String(product.id);
    button.setAttribute('aria-label', `${label} ${product.nombre}`);
    return button;
}

export async function init(root) {
    const elements = {
        filters: root.querySelector('#productsFilters'),
        search: root.querySelector('#productsSearch'),
        state: root.querySelector('#productsState'),
        categoryFilter: root.querySelector('#productsCategoryFilter'),
        categoryFilterField: root.querySelector('#productsCategoryFilterField'),
        clearFilters: root.querySelector('#productsClear'),
        createButton: root.querySelector('#createProductButton'),
        feedback: root.querySelector('#productsFeedback'),
        tableBody: root.querySelector('#productsTableBody'),
        actionsHeader: root.querySelector('#productsActionsHeader'),
        paginationSummary: root.querySelector('#productsPaginationSummary'),
        previousButton: root.querySelector('#productsPrevious'),
        nextButton: root.querySelector('#productsNext'),
        modal: root.querySelector('#productModal'),
        modalPanel: root.querySelector('.products-modal-panel'),
        modalTitle: root.querySelector('#productModalTitle'),
        form: root.querySelector('#productForm'),
        formError: root.querySelector('#productFormError'),
        sku: root.querySelector('#productSku'),
        barcode: root.querySelector('#productBarcode'),
        name: root.querySelector('#productName'),
        description: root.querySelector('#productDescription'),
        category: root.querySelector('#productCategory'),
        minimumStock: root.querySelector('#productMinimumStock'),
        price: root.querySelector('#productPrice'),
        saveButton: root.querySelector('#saveProductButton'),
    };

    if (Object.values(elements).some((element) => !element)) {
        throw new Error('La vista de productos no contiene los controles requeridos.');
    }

    const user = await getCurrentUser();
    const permissions = new Set(
        Array.isArray(user.permissions) ? user.permissions : [],
    );
    const canCreate = permissions.has('productos.crear');
    const canEdit = permissions.has('productos.editar');
    const canDeactivate = permissions.has('productos.anular');
    const canManage = canEdit || canDeactivate;
    const canListCategories = permissions.has('categorias.listar');
    elements.createButton.hidden = !canCreate;
    elements.actionsHeader.hidden = !canManage;
    elements.categoryFilterField.hidden = !canListCategories;

    let page = 1;
    let totalPages = 0;
    let searchTimer = null;
    let requestId = 0;
    let activeRequest = null;
    let categoryController = null;
    let isDisposed = false;
    let isSaving = false;
    let editingProductId = null;
    let previouslyFocusedElement = null;
    let categoryLoadError = '';
    const mutationControllers = new Set();
    const changingStatusIds = new Set();
    const products = new Map();
    let categories = [];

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
            ? '0 productos'
            : `Página ${pagination.page} de ${totalPages} · ${pagination.total} productos`;
        elements.previousButton.disabled = pagination.page <= 1 || totalPages === 0;
        elements.nextButton.disabled = pagination.page >= totalPages || totalPages === 0;
    }

    function appendProductRow(product) {
        const row = document.createElement('tr');
        row.append(
            createCell(product.codigo_sku),
            createCell(product.codigo_barras),
            createCell(product.nombre),
            createCell(product.categoria_nombre),
        );

        const stockCell = document.createElement('td');
        stockCell.className = 'products-stock';
        const currentStock = Number(product.stock_actual);
        const minimumStock = Number(product.stock_minimo);
        const isLowStock = Number.isFinite(currentStock)
            && Number.isFinite(minimumStock)
            && currentStock <= minimumStock;

        if (isLowStock) {
            stockCell.classList.add('products-stock-low');
            stockCell.setAttribute('aria-label', 'Stock actual igual o inferior al mínimo');
        }
        stockCell.append(
            document.createTextNode(
                `${product.stock_actual ?? '—'} / ${product.stock_minimo ?? '—'}`,
            ),
        );
        if (isLowStock) {
            stockCell.append(createBadge('Stock bajo', 'products-stock-warning'));
        }
        row.append(stockCell, createCell(formatPrice(product.precio_unitario)));

        const statusCell = document.createElement('td');
        const isActive = Number(product.activo) === 1;
        statusCell.append(createBadge(
            isActive ? 'Activo' : 'Inactivo',
            `products-badge ${isActive ? 'products-badge-active' : 'products-badge-inactive'}`,
        ));
        row.append(statusCell);

        if (canManage) {
            const actionsCell = document.createElement('td');
            const actions = document.createElement('div');
            actions.className = 'products-row-actions';
            if (canEdit) {
                actions.append(createActionButton('Editar', 'edit', product, true));
            }
            if (canDeactivate && isActive) {
                actions.append(createActionButton('Desactivar', 'deactivate', product, true));
            }
            actionsCell.append(actions);
            row.append(actionsCell);
        }
        elements.tableBody.append(row);
    }

    function renderCategoryOptions() {
        const filterOptions = [new Option('Todas', '')];
        for (const category of categories) {
            filterOptions.push(new Option(
                Number(category.activo) === 1
                    ? category.nombre
                    : `${category.nombre} (inactiva)`,
                String(category.id),
            ));
        }
        elements.categoryFilter.replaceChildren(...filterOptions);
    }

    async function loadCategories() {
        if (!canListCategories) return;
        categoryController = new AbortController();
        const request = categoryController;
        const loaded = [];
        let currentPage = 1;
        let totalCategoryPages = 1;

        try {
            do {
                const result = await apiFetch(
                    `/almacen/categorias?page=${currentPage}&limit=${CATEGORY_PAGE_LIMIT}`,
                    { signal: request.signal },
                );
                const data = result?.data;
                if (result?.success !== true
                    || !data
                    || !Array.isArray(data.items)
                    || !data.pagination
                    || !Number.isSafeInteger(data.pagination.totalPages)
                    || data.pagination.totalPages < 0
                    || !data.items.every((category) => (
                        category
                        && Number.isSafeInteger(category.id)
                        && category.id > 0
                        && typeof category.nombre === 'string'
                    ))) {
                    throw new Error('El servidor devolvió una respuesta de categorías no válida.');
                }
                loaded.push(...data.items);
                totalCategoryPages = data.pagination.totalPages;
                currentPage += 1;
            } while (currentPage <= totalCategoryPages);

            if (isDisposed) return;
            categories = loaded;
            renderCategoryOptions();
        } catch (error) {
            if (error.name === 'AbortError' || isDisposed) return;
            categoryLoadError = error.status
                ? error.message
                : 'No se pudieron cargar las categorías. Puedes guardar el producto sin categoría.';
            elements.categoryFilter.disabled = true;
        } finally {
            if (categoryController === request) categoryController = null;
        }
    }

    async function loadProducts() {
        const currentRequestId = ++requestId;
        if (activeRequest) activeRequest.abort();
        activeRequest = new AbortController();
        const request = activeRequest;

        setFeedback('Cargando productos…');
        elements.tableBody.replaceChildren();
        products.clear();
        elements.previousButton.disabled = true;
        elements.nextButton.disabled = true;

        const params = new URLSearchParams({
            page: String(page),
            limit: String(PAGE_LIMIT),
        });
        const search = elements.search.value.trim();
        if (search) params.set('search', search);
        if (elements.state.value) params.set('activo', elements.state.value);
        if (elements.categoryFilter.value) {
            params.set('categoriaId', elements.categoryFilter.value);
        }

        try {
            const result = await apiFetch(
                `/almacen/productos?${params.toString()}`,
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
                || !data.items.every((product) => (
                    product && Number.isSafeInteger(product.id) && product.id > 0
                ))) {
                throw new Error('El servidor devolvió una respuesta de productos no válida.');
            }

            for (const product of data.items) {
                products.set(product.id, product);
                appendProductRow(product);
            }
            updatePagination(data.pagination);
            setFeedback(data.items.length === 0
                ? 'No hay productos que coincidan con los filtros.'
                : '');
        } catch (error) {
            if (isDisposed || currentRequestId !== requestId
                || error.name === 'AbortError') return;

            updatePagination({ page, total: 0, totalPages: 0 });
            setFeedback(error.status
                ? error.message
                : 'No se pudieron cargar los productos. Comprueba la conexión e inténtalo de nuevo.',
            true);
        } finally {
            if (activeRequest === request) activeRequest = null;
        }
    }

    function openModal(product = null) {
        editingProductId = product ? product.id : null;
        previouslyFocusedElement = document.activeElement;
        elements.form.reset();
        setFormError(categoryLoadError);
        elements.modalTitle.textContent = product ? 'Editar producto' : 'Nuevo producto';

        const categoryOptions = [new Option('Sin categoría', '')];
        for (const category of categories) {
            if (Number(category.activo) === 1) {
                categoryOptions.push(new Option(category.nombre, String(category.id)));
            }
        }
        if (product?.categoria_id !== null && product?.categoria_id !== undefined
            && !categoryOptions.some((option) => option.value === String(product.categoria_id))) {
            categoryOptions.push(new Option(
                `${product.categoria_nombre || 'Categoría asignada'} (inactiva)`,
                String(product.categoria_id),
            ));
        }
        elements.category.replaceChildren(...categoryOptions);

        elements.sku.value = product ? product.codigo_sku : '';
        elements.barcode.value = product ? product.codigo_barras || '' : '';
        elements.name.value = product ? product.nombre : '';
        elements.description.value = product ? product.descripcion || '' : '';
        elements.category.value = product?.categoria_id == null
            ? ''
            : String(product.categoria_id);
        elements.minimumStock.value = product
            ? String(product.stock_minimo)
            : '5';
        elements.price.value = product ? String(product.precio_unitario) : '';
        elements.saveButton.textContent = product ? 'Guardar cambios' : 'Guardar';
        elements.modal.hidden = false;
        elements.sku.focus();
    }

    function closeModal() {
        if (elements.modal.hidden || isSaving) return;
        elements.modal.hidden = true;
        editingProductId = null;
        setFormError('');
        if (previouslyFocusedElement instanceof HTMLElement
            && previouslyFocusedElement.isConnected) {
            previouslyFocusedElement.focus();
        }
        previouslyFocusedElement = null;
    }

    function restoreFocusAfterSave() {
        if (previouslyFocusedElement instanceof HTMLElement
            && previouslyFocusedElement.isConnected) {
            previouslyFocusedElement.focus();
        } else if (!elements.createButton.hidden) {
            elements.createButton.focus();
        } else {
            elements.search.focus();
        }
        previouslyFocusedElement = null;
    }

    function setModalSaving(saving) {
        isSaving = saving;
        for (const button of elements.modal.querySelectorAll('[data-close-product-modal]')) {
            if (button instanceof HTMLButtonElement) button.disabled = saving;
        }
        elements.saveButton.disabled = saving;
    }

    async function saveProduct(event) {
        event.preventDefault();
        if (isSaving || !elements.form.reportValidity()) return;

        const name = elements.name.value.normalize('NFC').trim().replace(/\s+/g, ' ');
        if (!name || name.length > 150) {
            setFormError('El nombre es obligatorio y no puede superar 150 caracteres.');
            elements.name.focus();
            return;
        }

        const payload = {
            codigo_sku: elements.sku.value.trim(),
            codigo_barras: elements.barcode.value.trim() || null,
            nombre: name,
            descripcion: elements.description.value.trim() || null,
            categoria_id: elements.category.value
                ? Number(elements.category.value)
                : null,
            stock_minimo: Number(elements.minimumStock.value),
            precio_unitario: elements.price.value,
        };
        const isEditing = editingProductId !== null;
        const path = isEditing
            ? `/almacen/productos/${editingProductId}`
            : '/almacen/productos';
        const controller = new AbortController();
        mutationControllers.add(controller);
        setModalSaving(true);
        setFormError('');

        try {
            await apiFetch(path, {
                method: isEditing ? 'PUT' : 'POST',
                body: JSON.stringify(payload),
                signal: controller.signal,
            });
            if (isDisposed) return;
            elements.modal.hidden = true;
            editingProductId = null;
            await loadProducts();
            if (!isDisposed) restoreFocusAfterSave();
            if (!isDisposed) {
                setFeedback(isEditing
                    ? 'Producto actualizado correctamente.'
                    : 'Producto creado correctamente.');
            }
        } catch (error) {
            if (!isDisposed && error.name !== 'AbortError') {
                setFormError(error.status
                    ? error.message
                    : 'No se pudo guardar el producto. Comprueba la conexión e inténtalo de nuevo.');
            }
        } finally {
            mutationControllers.delete(controller);
            if (!isDisposed) setModalSaving(false);
        }
    }

    async function deactivateProduct(product) {
        if (changingStatusIds.has(product.id)
            || !window.confirm(`¿Deseas desactivar el producto "${product.nombre}"?`)) {
            return;
        }

        const controller = new AbortController();
        mutationControllers.add(controller);
        changingStatusIds.add(product.id);
        setFeedback(`Desactivando ${product.nombre}…`);
        try {
            await apiFetch(`/almacen/productos/${product.id}/desactivar`, {
                method: 'PATCH',
                signal: controller.signal,
            });
            if (isDisposed) return;
            await loadProducts();
            if (!isDisposed) setFeedback('Producto desactivado correctamente.');
        } catch (error) {
            if (!isDisposed && error.name !== 'AbortError') {
                setFeedback(error.status
                    ? error.message
                    : 'No se pudo desactivar el producto. Comprueba la conexión e inténtalo de nuevo.',
                true);
            }
        } finally {
            mutationControllers.delete(controller);
            changingStatusIds.delete(product.id);
        }
    }

    function handleTableAction(event) {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const product = products.get(Number(button.dataset.productId));
        if (!product) return;

        if (button.dataset.action === 'edit' && canEdit) {
            openModal(product);
        } else if (button.dataset.action === 'deactivate' && canDeactivate) {
            void deactivateProduct(product);
        }
    }

    function submitSearch(event) {
        event.preventDefault();
        if (searchTimer) clearTimeout(searchTimer);
        page = 1;
        void loadProducts();
    }

    function scheduleSearch() {
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            page = 1;
            void loadProducts();
        }, 250);
    }

    function changeFilter() {
        page = 1;
        void loadProducts();
    }

    function clearFilters() {
        if (searchTimer) clearTimeout(searchTimer);
        elements.search.value = '';
        elements.state.value = '';
        elements.categoryFilter.value = '';
        page = 1;
        void loadProducts();
    }

    function showPreviousPage() {
        if (page > 1) {
            page -= 1;
            void loadProducts();
        }
    }

    function showNextPage() {
        if (page < totalPages) {
            page += 1;
            void loadProducts();
        }
    }

    function handleCreateButtonClick() {
        if (canCreate) openModal();
    }

    function handleModalClick(event) {
        if (event.target.closest('[data-close-product-modal]')) closeModal();
    }

    function handleModalKeydown(event) {
        if (elements.modal.hidden) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            closeModal();
            return;
        }
        if (event.key !== 'Tab') return;

        const focusable = Array.from(
            elements.modal.querySelectorAll(FOCUSABLE_SELECTOR),
        ).filter((element) => (
            !element.hidden
            && element.getAttribute('aria-hidden') !== 'true'
            && element.getClientRects().length > 0
        ));
        if (focusable.length === 0) {
            event.preventDefault();
            elements.modalPanel.focus();
            return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first
            || !elements.modal.contains(document.activeElement))) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && (document.activeElement === last
            || !elements.modal.contains(document.activeElement))) {
            event.preventDefault();
            first.focus();
        }
    }

    elements.filters.addEventListener('submit', submitSearch);
    elements.search.addEventListener('input', scheduleSearch);
    elements.state.addEventListener('change', changeFilter);
    elements.categoryFilter.addEventListener('change', changeFilter);
    elements.clearFilters.addEventListener('click', clearFilters);
    elements.createButton.addEventListener('click', handleCreateButtonClick);
    elements.tableBody.addEventListener('click', handleTableAction);
    elements.previousButton.addEventListener('click', showPreviousPage);
    elements.nextButton.addEventListener('click', showNextPage);
    elements.form.addEventListener('submit', saveProduct);
    elements.modal.addEventListener('click', handleModalClick);
    document.addEventListener('keydown', handleModalKeydown);

    await loadCategories();
    if (!isDisposed) void loadProducts();

    return () => {
        isDisposed = true;
        if (searchTimer) clearTimeout(searchTimer);
        if (activeRequest) activeRequest.abort();
        if (categoryController) categoryController.abort();
        for (const controller of mutationControllers) controller.abort();
        elements.filters.removeEventListener('submit', submitSearch);
        elements.search.removeEventListener('input', scheduleSearch);
        elements.state.removeEventListener('change', changeFilter);
        elements.categoryFilter.removeEventListener('change', changeFilter);
        elements.clearFilters.removeEventListener('click', clearFilters);
        elements.createButton.removeEventListener('click', handleCreateButtonClick);
        elements.tableBody.removeEventListener('click', handleTableAction);
        elements.previousButton.removeEventListener('click', showPreviousPage);
        elements.nextButton.removeEventListener('click', showNextPage);
        elements.form.removeEventListener('submit', saveProduct);
        elements.modal.removeEventListener('click', handleModalClick);
        document.removeEventListener('keydown', handleModalKeydown);
    };
}
