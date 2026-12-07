import { apiFetch } from '../../../services/api.js';

const DEBOUNCE_MS = 300;

const DEFAULT_SORT_BY = 'fecha_auditoria';
const DEFAULT_SORT_ORDER = 'DESC';
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;

const ALLOWED_LIMITS = [10, 20, 50, 100];
const ALLOWED_SORT_FIELDS = ['id', 'accion', 'tabla_afectada', 'estado', 'fecha_auditoria'];
const ALLOWED_SORT_ORDERS = ['ASC', 'DESC'];

let currentRequestId = 0;
let debounceTimer = null;
let lastFocusedElement = null;

const state = {
    audits: [],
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
        accion: '',
        tablaAfectada: '',
        estado: '',
        dateFrom: '',
        dateTo: '',
        sortBy: DEFAULT_SORT_BY,
        sortOrder: DEFAULT_SORT_ORDER,
    },
};

export async function init(root) {
    if (!(root instanceof HTMLElement)) {
        throw new Error('El contenedor raíz no es un elemento HTML válido.');
    }

    cacheElements(root);
    bindEvents();
    await loadAudits();

    return () => {
        currentRequestId++;
        if (debounceTimer) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
        }
        document.removeEventListener('keydown', handleDetailModalKeydown);
    };
}

function cacheElements(root) {
    state.elements = {
        root,
        updated: root.querySelector('#auditUpdated'),
        refreshBtn: root.querySelector('#refreshAuditBtn'),
        searchInput: root.querySelector('#auditSearchInput'),
        filterAccion: root.querySelector('#auditFilterAccion'),
        filterTabla: root.querySelector('#auditFilterTabla'),
        filterEstado: root.querySelector('#auditFilterEstado'),
        filterDateFrom: root.querySelector('#auditFilterDateFrom'),
        filterDateTo: root.querySelector('#auditFilterDateTo'),
        clearFiltersBtn: root.querySelector('#auditClearFiltersBtn'),
        loadingState: root.querySelector('#auditLoadingState'),
        errorState: root.querySelector('#auditErrorState'),
        errorMessage: root.querySelector('#auditErrorMessage'),
        retryBtn: root.querySelector('#auditRetryBtn'),
        tableContainer: root.querySelector('#auditTableContainer'),
        tableBody: root.querySelector('#auditTableBody'),
        emptyState: root.querySelector('#auditEmptyState'),
        emptyMessage: root.querySelector('#auditEmptyMessage'),
        paginationNav: root.querySelector('#auditPaginationNav'),
        paginationInfo: root.querySelector('#auditPaginationInfo'),
        pageSize: root.querySelector('#auditPageSize'),
        prevPageBtn: root.querySelector('#auditPrevPageBtn'),
        nextPageBtn: root.querySelector('#auditNextPageBtn'),
        pageIndicator: root.querySelector('#auditPageIndicator'),
        sortButtons: Array.from(root.querySelectorAll('.sort-btn')),
        detailModal: root.querySelector('#auditDetailModal'),
        detailSummary: root.querySelector('#auditDetailSummary'),
        detailPrevious: root.querySelector('#auditDetailPrevious'),
        detailNew: root.querySelector('#auditDetailNew'),
        detailCloseButtons: Array.from(root.querySelectorAll('[data-audit-detail-close]')),
    };
}

function bindEvents() {
    const {
        searchInput, filterAccion, filterTabla, filterEstado, filterDateFrom, filterDateTo,
        clearFiltersBtn, retryBtn, refreshBtn, pageSize, prevPageBtn, nextPageBtn,
        tableBody, detailCloseButtons,
    } = state.elements;

    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => loadAudits());
    }

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                state.filters.search = searchInput.value.trim() || undefined;
                state.pagination.page = DEFAULT_PAGE;
                loadAudits();
            }, DEBOUNCE_MS);
        });
    }

    if (filterAccion) {
        filterAccion.addEventListener('input', () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                state.filters.accion = filterAccion.value.trim() || undefined;
                state.pagination.page = DEFAULT_PAGE;
                loadAudits();
            }, DEBOUNCE_MS);
        });
    }

    if (filterTabla) {
        filterTabla.addEventListener('input', () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                state.filters.tablaAfectada = filterTabla.value.trim() || undefined;
                state.pagination.page = DEFAULT_PAGE;
                loadAudits();
            }, DEBOUNCE_MS);
        });
    }

    if (filterEstado) {
        filterEstado.addEventListener('change', () => {
            state.filters.estado = filterEstado.value || undefined;
            state.pagination.page = DEFAULT_PAGE;
            loadAudits();
        });
    }

    if (filterDateFrom) {
        filterDateFrom.addEventListener('change', () => {
            state.filters.dateFrom = filterDateFrom.value || undefined;
            state.pagination.page = DEFAULT_PAGE;
            loadAudits();
        });
    }

    if (filterDateTo) {
        filterDateTo.addEventListener('change', () => {
            state.filters.dateTo = filterDateTo.value || undefined;
            state.pagination.page = DEFAULT_PAGE;
            loadAudits();
        });
    }

    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', resetFilters);
    }

    if (retryBtn) {
        retryBtn.addEventListener('click', () => loadAudits());
    }

    if (pageSize) {
        pageSize.addEventListener('change', () => {
            const newLimit = parseInt(pageSize.value, 10);
            if (ALLOWED_LIMITS.includes(newLimit)) {
                state.pagination.limit = newLimit;
                state.pagination.page = DEFAULT_PAGE;
                loadAudits();
            }
        });
    }

    if (prevPageBtn) {
        prevPageBtn.addEventListener('click', () => {
            if (state.pagination.page > 1) {
                state.pagination.page--;
                loadAudits();
            }
        });
    }

    if (nextPageBtn) {
        nextPageBtn.addEventListener('click', () => {
            if (state.pagination.page < state.pagination.totalPages) {
                state.pagination.page++;
                loadAudits();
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
                loadAudits();
            });
        });
    }

    if (tableBody) {
        tableBody.addEventListener('click', (event) => {
            const btn = event.target.closest('[data-detail-id]');
            if (!btn) return;
            const id = btn.dataset.detailId;
            const audit = state.audits.find(a => String(a.id) === String(id));
            if (audit) openDetailModal(audit);
        });
    }

    if (detailCloseButtons) {
        detailCloseButtons.forEach(el => el.addEventListener('click', () => closeDetailModal()));
    }

    document.addEventListener('keydown', handleDetailModalKeydown);
}

async function loadAudits() {
    const requestId = ++currentRequestId;

    setRefreshBusy(true);
    showLoading(true);
    hideError();
    hideTable();
    hideEmpty();

    try {
        const params = buildQueryParams();
        const response = await apiFetch(`/auditorias${params}`);

        if (requestId !== currentRequestId) return;

        if (!response || !response.data) {
            throw new Error('Respuesta inválida del servidor');
        }

        state.audits = response.data.audits || [];
        state.pagination = { ...state.pagination, ...response.data.pagination };
        state.filters = { ...state.filters, ...response.data.filters };

        if (requestId !== currentRequestId) return;

        renderUpdated();
        renderAudits();
        renderPagination();

        if (state.audits.length === 0) {
            showEmpty(getEmptyMessage());
        } else {
            showTable();
        }

        showLoading(false);
    } catch (error) {
        if (requestId !== currentRequestId) return;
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
    if (state.filters.accion) params.set('accion', state.filters.accion);
    if (state.filters.tablaAfectada) params.set('tablaAfectada', state.filters.tablaAfectada);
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

function renderUpdated() {
    const el = state.elements.updated;
    if (!el) return;
    el.textContent = `Actualizado: ${formatDateTime(new Date().toISOString())}`;
}

function renderAudits() {
    const tbody = state.elements.tableBody;
    if (!tbody) return;

    tbody.innerHTML = '';
    if (state.audits.length === 0) return;

    const fragment = document.createDocumentFragment();

    for (const audit of state.audits) {
        const tr = document.createElement('tr');

        tr.innerHTML = `
            <td>${escapeHtml(formatDateTime(audit.fechaAuditoria))}</td>
            <td>${escapeHtml(audit.username || '—')}</td>
            <td>${escapeHtml(audit.accion || '—')}</td>
            <td>${escapeHtml(audit.tablaAfectada || '—')}</td>
            <td>${audit.registroId === null || audit.registroId === undefined ? '—' : escapeHtml(String(audit.registroId))}</td>
            <td><span class="status-badge ${audit.estado === 'FALLIDO' ? 'failed' : 'success'}">${escapeHtml(audit.estado || '—')}</span></td>
            <td>${escapeHtml(audit.descripcion || '—')}</td>
            <td class="actions-cell">
                <button type="button" class="btn-action" data-detail-id="${escapeHtml(String(audit.id))}">
                    Ver detalle
                </button>
            </td>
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

function resetFilters() {
    state.filters = {
        search: '',
        accion: '',
        tablaAfectada: '',
        estado: '',
        dateFrom: '',
        dateTo: '',
        sortBy: DEFAULT_SORT_BY,
        sortOrder: DEFAULT_SORT_ORDER,
    };
    state.pagination.page = DEFAULT_PAGE;

    const { searchInput, filterAccion, filterTabla, filterEstado, filterDateFrom, filterDateTo, pageSize } = state.elements;

    if (searchInput) searchInput.value = '';
    if (filterAccion) filterAccion.value = '';
    if (filterTabla) filterTabla.value = '';
    if (filterEstado) filterEstado.value = '';
    if (filterDateFrom) filterDateFrom.value = '';
    if (filterDateTo) filterDateTo.value = '';
    if (pageSize) pageSize.value = DEFAULT_LIMIT;

    updateSortIndicators(DEFAULT_SORT_BY);
    loadAudits();
}

function getEmptyMessage() {
    const hasFilters = state.filters.search || state.filters.accion || state.filters.tablaAfectada ||
        state.filters.estado || state.filters.dateFrom || state.filters.dateTo;
    return hasFilters
        ? 'No se encontraron auditorías con los filtros aplicados.'
        : 'No hay auditorías registradas.';
}

// ============================================================
// Modal de detalle (solo lectura)
// ============================================================

function openDetailModal(audit) {
    const modal = state.elements.detailModal;
    if (!modal) return;

    lastFocusedElement = document.activeElement;

    renderDetailSummary(audit);
    renderDetailJson(state.elements.detailPrevious, audit.datosAnteriores);
    renderDetailJson(state.elements.detailNew, audit.datosNuevos);

    modal.hidden = false;
}

function closeDetailModal() {
    const modal = state.elements.detailModal;
    if (!modal || modal.hidden) return;

    modal.hidden = true;
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
    }
    lastFocusedElement = null;
}

function handleDetailModalKeydown(event) {
    if (event.key !== 'Escape') return;
    const modal = state.elements.detailModal;
    if (modal && !modal.hidden) {
        closeDetailModal();
    }
}

function renderDetailSummary(audit) {
    const dl = state.elements.detailSummary;
    if (!dl) return;

    dl.innerHTML = '';

    const rows = [
        ['Fecha', formatDateTime(audit.fechaAuditoria)],
        ['Usuario', audit.username || '—'],
        ['Acción', audit.accion || '—'],
        ['Tabla afectada', audit.tablaAfectada || '—'],
        ['ID del registro', audit.registroId === null || audit.registroId === undefined ? '—' : String(audit.registroId)],
        ['Estado', audit.estado || '—'],
        ['IP de origen', audit.ipOrigen || '—'],
        ['Descripción', audit.descripcion || '—'],
    ];

    for (const [label, value] of rows) {
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value;
        dl.appendChild(dt);
        dl.appendChild(dd);
    }
}

function renderDetailJson(el, data) {
    if (!el) return;

    if (data === null || data === undefined) {
        el.textContent = 'Sin datos.';
        el.classList.add('is-empty');
        return;
    }

    el.classList.remove('is-empty');
    try {
        const normalised = typeof data === 'string' ? JSON.parse(data) : data;
        el.textContent = JSON.stringify(normalised, null, 2);
    } catch {
        el.textContent = String(data);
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

function handleError(error) {
    console.error('Error cargando auditorías:', error);

    let message = 'Error al cargar la lista de auditorías.';

    if (error.status === 401) {
        message = 'Tu sesión ha expirado. Serás redirigido al inicio de sesión.';
        setTimeout(() => { window.location.hash = '#/login'; }, 2000);
    } else if (error.status === 403) {
        message = 'No tienes permisos para ver las auditorías.';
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

// ============================================================
// Utilidades
// ============================================================

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text === null || text === undefined ? '' : String(text);
    return div.innerHTML;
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

