import { apiFetch } from '../../services/api.js';
import { getCurrentUser } from '../../services/auth.js';

let currentRequestId = 0;
let debounceTimer = null;
let lastFocusedElement = null;

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;

const ALLOWED_LIMITS = [10, 20, 50, 100];
const ALLOWED_SORT_ORDERS = ['ASC', 'DESC'];

const state = {
    sales: [],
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
        estado: '',
        dateFrom: '',
        dateTo: '',
        sortBy: 'fecha_venta',
        sortOrder: 'DESC',
    },
    permissions: [],
    detailSaleId: null,
};

export async function init(root) {
    if (!(root instanceof HTMLElement)) {
        throw new Error('El contenedor raíz no es un elemento HTML válido.');
    }

    cacheElements(root);
    loadPermissions();
    bindEvents();
    await loadSales();

    return () => {
        currentRequestId++;
        if (debounceTimer) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
        }
        const { refreshBtn, retryBtn, clearFiltersBtn, searchInput, filterEstado,
                filterDateFrom, filterDateTo, pageSize, prevPageBtn, nextPageBtn,
                tableBody, detailCloseButtons } = state.elements;

        if (refreshBtn) refreshBtn.removeEventListener('click', handleRefresh);
        if (retryBtn) retryBtn.removeEventListener('click', handleRefresh);
        if (clearFiltersBtn) clearFiltersBtn.removeEventListener('click', resetFilters);
        if (searchInput) searchInput.removeEventListener('input', handleSearchInput);
        if (filterEstado) filterEstado.removeEventListener('change', handleFilterChange);
        if (filterDateFrom) filterDateFrom.removeEventListener('change', handleFilterChange);
        if (filterDateTo) filterDateTo.removeEventListener('change', handleFilterChange);
        if (pageSize) pageSize.removeEventListener('change', handlePageSizeChange);
        if (prevPageBtn) prevPageBtn.removeEventListener('click', handlePrevPage);
        if (nextPageBtn) nextPageBtn.removeEventListener('click', handleNextPage);
        if (tableBody) tableBody.removeEventListener('click', handleTableClick);
        if (detailCloseButtons) detailCloseButtons.forEach(el => el.removeEventListener('click', closeDetailModal));
        document.removeEventListener('keydown', handleDetailModalKeydown);
    };
}

function cacheElements(root) {
    state.elements = {
        root,
        updated: root.querySelector('#ventasUpdated'),
        refreshBtn: root.querySelector('#refreshVentasBtn'),
        searchInput: root.querySelector('#ventasSearchInput'),
        filterEstado: root.querySelector('#ventasFilterEstado'),
        filterDateFrom: root.querySelector('#ventasFilterDateFrom'),
        filterDateTo: root.querySelector('#ventasFilterDateTo'),
        clearFiltersBtn: root.querySelector('#ventasClearFiltersBtn'),
        loadingState: root.querySelector('#ventasLoadingState'),
        errorState: root.querySelector('#ventasErrorState'),
        errorMessage: root.querySelector('#ventasErrorMessage'),
        retryBtn: root.querySelector('#ventasRetryBtn'),
        tableContainer: root.querySelector('#ventasTableContainer'),
        tableBody: root.querySelector('#ventasTableBody'),
        emptyState: root.querySelector('#ventasEmptyState'),
        emptyMessage: root.querySelector('#ventasEmptyMessage'),
        paginationNav: root.querySelector('#ventasPaginationNav'),
        paginationInfo: root.querySelector('#ventasPaginationInfo'),
        pageSize: root.querySelector('#ventasPageSize'),
        prevPageBtn: root.querySelector('#ventasPrevPageBtn'),
        nextPageBtn: root.querySelector('#ventasNextPageBtn'),
        pageIndicator: root.querySelector('#ventasPageIndicator'),
        detailModal: root.querySelector('#ventaDetailModal'),
        detailLoading: root.querySelector('#ventaDetailLoading'),
        detailError: root.querySelector('#ventaDetailError'),
        detailErrorText: root.querySelector('#ventaDetailErrorText'),
        detailContent: root.querySelector('#ventaDetailContent'),
        detailSummary: root.querySelector('#ventaDetailSummary'),
        detailItems: root.querySelector('#ventaDetailItems'),
        detailPayments: root.querySelector('#ventaDetailPayments'),
        detailCloseButtons: Array.from(root.querySelectorAll('[data-venta-detail-close]')),
    };
}

function loadPermissions() {
    getCurrentUser()
        .then((user) => {
            state.permissions = Array.isArray(user.permissions) ? user.permissions : [];
        })
        .catch(() => {
            state.permissions = [];
        });
}

function userHasPermission(permission) {
    return state.permissions.includes(permission);
}

function bindEvents() {
    const { refreshBtn, retryBtn, clearFiltersBtn, searchInput, filterEstado,
            filterDateFrom, filterDateTo, pageSize, prevPageBtn, nextPageBtn,
            tableBody, detailCloseButtons } = state.elements;

    if (refreshBtn) refreshBtn.addEventListener('click', handleRefresh);
    if (retryBtn) retryBtn.addEventListener('click', handleRefresh);
    if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', resetFilters);
    if (searchInput) searchInput.addEventListener('input', handleSearchInput);
    if (filterEstado) filterEstado.addEventListener('change', handleFilterChange);
    if (filterDateFrom) filterDateFrom.addEventListener('change', handleFilterChange);
    if (filterDateTo) filterDateTo.addEventListener('change', handleFilterChange);
    if (pageSize) pageSize.addEventListener('change', handlePageSizeChange);
    if (prevPageBtn) prevPageBtn.addEventListener('click', handlePrevPage);
    if (nextPageBtn) nextPageBtn.addEventListener('click', handleNextPage);
    if (tableBody) tableBody.addEventListener('click', handleTableClick);
    if (detailCloseButtons) detailCloseButtons.forEach(el => el.addEventListener('click', closeDetailModal));
    document.addEventListener('keydown', handleDetailModalKeydown);
}

function handleRefresh() {
    loadSales();
}

function handleSearchInput() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        state.filters.search = state.elements.searchInput.value.trim() || undefined;
        state.pagination.page = DEFAULT_PAGE;
        loadSales();
    }, 300);
}

function handleFilterChange() {
    const { filterEstado, filterDateFrom, filterDateTo } = state.elements;
    state.filters.estado = filterEstado.value || undefined;
    state.filters.dateFrom = filterDateFrom.value || undefined;
    state.filters.dateTo = filterDateTo.value || undefined;
    state.pagination.page = DEFAULT_PAGE;
    loadSales();
}

function resetFilters() {
    state.filters.search = undefined;
    state.filters.estado = undefined;
    state.filters.dateFrom = undefined;
    state.filters.dateTo = undefined;
    state.pagination.page = DEFAULT_PAGE;

    const { searchInput, filterEstado, filterDateFrom, filterDateTo } = state.elements;
    if (searchInput) searchInput.value = '';
    if (filterEstado) filterEstado.value = '';
    if (filterDateFrom) filterDateFrom.value = '';
    if (filterDateTo) filterDateTo.value = '';

    if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
    }

    loadSales();
}

function handlePageSizeChange() {
    const newLimit = parseInt(state.elements.pageSize.value, 10);
    if (ALLOWED_LIMITS.includes(newLimit)) {
        state.pagination.limit = newLimit;
        state.pagination.page = DEFAULT_PAGE;
        loadSales();
    }
}

function handlePrevPage() {
    if (state.pagination.page > 1) {
        state.pagination.page--;
        loadSales();
    }
}

function handleNextPage() {
    if (state.pagination.page < state.pagination.totalPages) {
        state.pagination.page++;
        loadSales();
    }
}

function handleTableClick(event) {
    const detailBtn = event.target.closest('[data-sale-detail]');
    if (detailBtn) {
        const id = Number(detailBtn.dataset.saleDetail);
        if (Number.isSafeInteger(id)) openDetailModal(id);
        return;
    }

    const annulBtn = event.target.closest('[data-sale-annul]');
    if (annulBtn) {
        const id = Number(annulBtn.dataset.saleAnnul);
        if (Number.isSafeInteger(id)) annulSale(id);
    }
}

async function loadSales() {
    const requestId = ++currentRequestId;

    setRefreshBusy(true);
    showLoading(true);
    hideError();
    hideTable();
    hideEmpty();

    try {
        const params = buildQueryParams();
        const response = await apiFetch(`/ventas${params}`);

        if (requestId !== currentRequestId) return;

        if (!response || !response.data) {
            throw new Error('Respuesta inválida del servidor');
        }

        state.sales = response.data.sales || [];
        state.pagination = { ...state.pagination, ...response.data.pagination };
        state.filters = { ...state.filters, ...response.data.filters };

        if (requestId !== currentRequestId) return;

        renderSales();
        renderPagination();
        renderUpdated();

        if (state.sales.length === 0) {
            showEmpty(getEmptyMessage());
        } else {
            showTable();
        }

        showLoading(false);
    } catch (error) {
        if (requestId !== currentRequestId) return;
        showLoading(false);
        handleError(error);
    } finally {
        if (requestId === currentRequestId) {
            setRefreshBusy(false);
        }
    }
}

function buildQueryParams() {
    const params = new URLSearchParams();

    if (state.filters.search) params.set('search', state.filters.search);
    if (state.filters.estado) params.set('estado', state.filters.estado);
    if (state.filters.dateFrom) params.set('dateFrom', state.filters.dateFrom);
    if (state.filters.dateTo) params.set('dateTo', state.filters.dateTo);
    if (state.filters.sortBy) params.set('sortBy', state.filters.sortBy);
    if (state.filters.sortOrder) params.set('sortOrder', state.filters.sortOrder);

    params.set('page', String(state.pagination.page));
    params.set('limit', String(state.pagination.limit));

    const queryString = params.toString();
    return queryString ? `?${queryString}` : '';
}

function renderSales() {
    const tbody = state.elements.tableBody;
    if (!tbody) return;

    tbody.innerHTML = '';
    if (state.sales.length === 0) return;

    const canAnnul = userHasPermission('ventas.anular');
    const fragment = document.createDocumentFragment();

    for (const sale of state.sales) {
        const tr = document.createElement('tr');

        let actionsHtml = `
            <button type="button" class="btn-action" data-sale-detail="${sale.id}">Ver detalle</button>`;

        if (canAnnul && sale.estado === 'COMPLETADA') {
            actionsHtml += `
                <button type="button" class="btn-action btn-annul" data-sale-annul="${sale.id}">Anular</button>`;
        }

        tr.innerHTML = `
            <td>${escapeHtml(String(sale.id))}</td>
            <td>${escapeHtml(formatDateTime(sale.fechaVenta))}</td>
            <td>${escapeHtml(sale.username || '—')}</td>
            <td class="num">${escapeHtml(formatCurrency(sale.total))}</td>
            <td><span class="status-badge ${sale.estado === 'ANULADA' ? 'failed' : 'success'}">${escapeHtml(sale.estado || '—')}</span></td>
            <td class="actions-cell">${actionsHtml}</td>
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

    if (pageSize) pageSize.value = String(limit);
    if (prevPageBtn) prevPageBtn.disabled = !hasPreviousPage;
    if (nextPageBtn) nextPageBtn.disabled = !hasNextPage;
    if (pageIndicator) pageIndicator.textContent = `Página ${page} de ${totalPages || 1}`;

    showPagination();
}

// ============================================================
// Detalle de venta
// ============================================================

async function openDetailModal(saleId) {
    const { detailModal } = state.elements;
    if (!detailModal) return;

    state.detailSaleId = saleId;
    lastFocusedElement = document.activeElement;
    detailModal.hidden = false;
    setDetailLoading(true);
    hideDetailError();

    try {
        const response = await apiFetch(`/ventas/${saleId}`);

        if (state.detailSaleId !== saleId) return;
        if (!response || !response.data) {
            throw new Error('Respuesta inválida del servidor');
        }

        renderDetail(response.data);
        setDetailLoading(false);
    } catch (error) {
        if (state.detailSaleId !== saleId) return;
        setDetailLoading(false);
        showDetailError(error);
    }
}

function closeDetailModal() {
    const { detailModal } = state.elements;
    if (!detailModal || detailModal.hidden) return;

    detailModal.hidden = true;
    state.detailSaleId = null;
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
    }
    lastFocusedElement = null;
}

function handleDetailModalKeydown(event) {
    if (event.key !== 'Escape') return;
    const { detailModal } = state.elements;
    if (detailModal && !detailModal.hidden) closeDetailModal();
}

function renderDetail(data) {
    const { detailSummary, detailItems, detailPayments, detailContent } = state.elements;
    const sale = data.sale || {};

    if (detailSummary) {
        detailSummary.innerHTML = '';
        const rows = [
            ['ID', String(sale.id ?? '—')],
            ['Vendedor', sale.username || '—'],
            ['Fecha', formatDateTime(sale.fechaVenta)],
            ['Estado', sale.estado || '—'],
            ['Total', formatCurrency(sale.total)],
            ['Observación', sale.observacion || '—'],
        ];
        for (const [label, value] of rows) {
            const dt = document.createElement('dt');
            dt.textContent = label;
            const dd = document.createElement('dd');
            dd.textContent = value;
            detailSummary.appendChild(dt);
            detailSummary.appendChild(dd);
        }
    }

    if (detailItems) {
        detailItems.innerHTML = '';
        for (const item of (data.details || [])) {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escapeHtml(item.producto || '—')}</td>
                <td class="num">${escapeHtml(formatNumber(item.cantidad))}</td>
                <td class="num">${escapeHtml(formatCurrency(item.precioUnitario))}</td>
                <td class="num">${escapeHtml(formatCurrency(item.subtotal))}</td>
            `;
            detailItems.appendChild(tr);
        }
    }

    if (detailPayments) {
        detailPayments.innerHTML = '';
        for (const payment of (data.payments || [])) {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escapeHtml(payment.metodo || '—')}</td>
                <td>${escapeHtml(payment.referencia || '—')}</td>
                <td class="num">${escapeHtml(formatCurrency(payment.monto))}</td>
            `;
            detailPayments.appendChild(tr);
        }
    }

    if (detailContent) detailContent.hidden = false;
}

function setDetailLoading(loading) {
    const { detailLoading, detailContent } = state.elements;
    if (detailLoading) detailLoading.hidden = !loading;
    if (detailContent && loading) detailContent.hidden = true;
}

function showDetailError(error) {
    const { detailError, detailErrorText } = state.elements;
    let message = 'No se pudo cargar el detalle de la venta.';
    if (error.status === 404) message = 'La venta no existe.';
    else if (error.status === 401) message = 'Tu sesión ha expirado.';
    else if (error.status === 403) message = 'No tienes permisos para ver esta venta.';
    else if (error.status >= 500) message = 'Error del servidor. Intenta más tarde.';
    else if (error.message) message = error.message;

    if (detailErrorText) detailErrorText.textContent = message;
    if (detailError) detailError.hidden = false;
}

function hideDetailError() {
    const el = state.elements.detailError;
    if (el) el.hidden = true;
}

// ============================================================
// Anulación de venta
// ============================================================

async function annulSale(saleId) {
    if (!userHasPermission('ventas.anular')) return;

    const sale = state.sales.find((s) => s.id === saleId);
    if (sale && sale.estado === 'ANULADA') {
        showToast('La venta ya está anulada.', 'error');
        return;
    }

    const label = sale ? `#${sale.id} (${formatCurrency(sale.total)})` : `#${saleId}`;
    if (!window.confirm(`¿Deseas anular la venta ${label}? Esta acción revierte el inventario.`)) {
        return;
    }

    try {
        await apiFetch(`/ventas/${saleId}/anular`, { method: 'PATCH' });
        showToast('Venta anulada correctamente.', 'success');
        await loadSales();
    } catch (error) {
        console.error('Error al anular venta:', error);
        let message = 'No se pudo anular la venta.';
        if (error.status === 401) message = 'Tu sesión ha expirado.';
        else if (error.status === 403) message = 'No tienes permisos para anular ventas.';
        else if (error.status === 404) message = 'La venta no existe.';
        else if (error.status === 409) message = error.message || 'La venta ya está anulada.';
        else if (error.status >= 500) message = 'Error del servidor. Intenta más tarde.';
        else if (error.message) message = error.message;
        showToast(message, 'error');
    }
}

// ============================================================
// Estados de la interfaz
// ============================================================

function showLoading(show) {
    const el = state.elements.loadingState;
    if (el) el.hidden = !show;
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
    hidePagination();
    hideTable();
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

function showError(message) {
    const errorState = state.elements.errorState;
    const errorMessage = state.elements.errorMessage;
    if (errorMessage) errorMessage.textContent = message || 'Error desconocido.';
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
    console.error('Error cargando ventas:', error);

    let message = 'No se pudo cargar el listado de ventas.';
    if (error.status === 401) {
        message = 'Tu sesión ha expirado. Serás redirigido al inicio de sesión.';
        setTimeout(() => { window.location.hash = '#/login'; }, 2000);
    } else if (error.status === 403) {
        message = 'No tienes permisos para ver las ventas.';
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

function getEmptyMessage() {
    const hasFilters = state.filters.search || state.filters.estado || state.filters.dateFrom || state.filters.dateTo;
    return hasFilters
        ? 'No se encontraron ventas con los filtros aplicados.'
        : 'No hay ventas registradas.';
}

// ============================================================
// Utilidades
// ============================================================

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text === null || text === undefined ? '' : String(text);
    return div.innerHTML;
}

function formatNumber(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0';
    return new Intl.NumberFormat('es-PE').format(number);
}

function formatCurrency(value) {
    const number = Number(value);
    const safe = Number.isFinite(number) ? number : 0;
    return `S/ ${safe.toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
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

function showToast(message, variant = 'success') {
    let region = document.getElementById('ventasToastRegion');
    if (!region) {
        region = document.createElement('div');
        region.id = 'ventasToastRegion';
        region.className = 'ventas-toast-region';
        region.setAttribute('role', 'status');
        document.body.appendChild(region);
    }

    const toast = document.createElement('div');
    toast.className = `ventas-toast ${variant === 'error' ? 'is-error' : 'is-success'}`;
    toast.textContent = message;
    region.appendChild(toast);

    setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 4200);
}
