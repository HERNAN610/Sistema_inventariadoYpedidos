import { apiFetch } from '../../services/api.js';

const PAGE_LIMIT = 20;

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

export async function init(root) {
    const form = root.querySelector('#productsFilters');
    const searchInput = root.querySelector('#productsSearch');
    const stateSelect = root.querySelector('#productsState');
    const clearButton = root.querySelector('#productsClear');
    const tableBody = root.querySelector('#productsTableBody');
    const feedback = root.querySelector('#productsFeedback');
    const paginationSummary = root.querySelector('#productsPaginationSummary');
    const previousButton = root.querySelector('#productsPrevious');
    const nextButton = root.querySelector('#productsNext');

    if (!form || !searchInput || !stateSelect || !clearButton || !tableBody
        || !feedback || !paginationSummary || !previousButton || !nextButton) {
        throw new Error('La vista de productos no contiene los controles requeridos.');
    }

    let page = 1;
    let totalPages = 0;
    let searchTimer = null;
    let requestId = 0;
    let activeRequest = null;
    let isDisposed = false;

    function setFeedback(message, isError = false) {
        feedback.textContent = message;
        feedback.hidden = !message;
        feedback.setAttribute('role', isError ? 'alert' : 'status');
    }

    function updatePagination(pagination) {
        totalPages = pagination.totalPages;
        paginationSummary.textContent = totalPages === 0
            ? `0 productos`
            : `Página ${pagination.page} de ${totalPages} · ${pagination.total} productos`;
        previousButton.disabled = pagination.page <= 1 || totalPages === 0;
        nextButton.disabled = pagination.page >= totalPages || totalPages === 0;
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
        tableBody.append(row);
    }

    async function loadProducts() {
        const currentRequestId = ++requestId;
        if (activeRequest) activeRequest.abort();
        activeRequest = new AbortController();
        const request = activeRequest;

        setFeedback('Cargando productos…');
        tableBody.replaceChildren();
        previousButton.disabled = true;
        nextButton.disabled = true;

        const params = new URLSearchParams({
            page: String(page),
            limit: String(PAGE_LIMIT),
        });
        const search = searchInput.value.trim();
        if (search) params.set('search', search);
        if (stateSelect.value) params.set('activo', stateSelect.value);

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
                || !Number.isSafeInteger(data.pagination.totalPages)) {
                throw new Error('El servidor devolvió una respuesta de productos no válida.');
            }

            for (const product of data.items) appendProductRow(product);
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

    function changeState() {
        page = 1;
        void loadProducts();
    }

    function clearFilters() {
        if (searchTimer) clearTimeout(searchTimer);
        searchInput.value = '';
        stateSelect.value = '';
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

    form.addEventListener('submit', submitSearch);
    searchInput.addEventListener('input', scheduleSearch);
    stateSelect.addEventListener('change', changeState);
    clearButton.addEventListener('click', clearFilters);
    previousButton.addEventListener('click', showPreviousPage);
    nextButton.addEventListener('click', showNextPage);

    void loadProducts();

    return () => {
        isDisposed = true;
        if (searchTimer) clearTimeout(searchTimer);
        if (activeRequest) activeRequest.abort();
        form.removeEventListener('submit', submitSearch);
        searchInput.removeEventListener('input', scheduleSearch);
        stateSelect.removeEventListener('change', changeState);
        clearButton.removeEventListener('click', clearFilters);
        previousButton.removeEventListener('click', showPreviousPage);
        nextButton.removeEventListener('click', showNextPage);
    };
}
