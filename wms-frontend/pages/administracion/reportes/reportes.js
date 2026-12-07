import { apiFetch } from '../../../services/api.js';
import { getCurrentUser } from '../../../services/auth.js';

let currentRequestId = 0;
let lastReportKey = null;

// Cada reporte: endpoint, permiso requerido y filtros visibles.
const REPORTS = {
    ventas: {
        label: 'Ventas',
        endpoint: '/reportes/ventas',
        permission: 'reportes.ver',
        filters: ['desde', 'hasta', 'usuario', 'estado'],
        empty: 'No hay ventas para los filtros seleccionados.',
    },
    productos: {
        label: 'Productos más vendidos',
        endpoint: '/reportes/productos-mas-vendidos',
        permission: 'reportes.ver',
        filters: ['desde', 'hasta', 'limit'],
        empty: 'No hay ventas de productos para los filtros seleccionados.',
    },
    stock: {
        label: 'Stock bajo',
        endpoint: '/reportes/inventario/stock-bajo',
        permission: 'reportes.ver',
        filters: ['categoria', 'limit'],
        empty: 'No hay productos con stock bajo.',
    },
    compras: {
        label: 'Compras',
        endpoint: '/reportes/compras',
        permission: 'reportes.compras.ver',
        filters: ['desde', 'hasta', 'proveedor'],
        empty: 'No hay compras para los filtros seleccionados.',
    },
    caja: {
        label: 'Movimientos de caja',
        endpoint: '/reportes/caja/movimientos',
        permission: 'reportes.caja.ver',
        filters: ['desde', 'hasta', 'tipo'],
        empty: 'No hay movimientos de caja para los filtros seleccionados.',
    },
};

const state = {
    reportKey: null,
    user: null,
    isRefreshing: false,
};

export async function init(root) {
    if (!(root instanceof HTMLElement)) {
        throw new Error('El contenedor raíz no es un elemento HTML válido.');
    }

    cacheElements(root);
    bindEvents();
    await loadUserAndPermissions();
    setupInitialReport();

    return () => {
        currentRequestId++;
        const { tabs, refreshBtn, retryBtn, clearFiltersBtn } = state.elements;
        if (tabs) tabs.forEach(tab => tab.removeEventListener('click', handleTabClick));
        if (refreshBtn) refreshBtn.removeEventListener('click', handleRefreshClick);
        if (retryBtn) retryBtn.removeEventListener('click', handleRefreshClick);
        if (clearFiltersBtn) clearFiltersBtn.removeEventListener('click', handleClearFilters);
    };
}

function cacheElements(root) {
    state.elements = {
        root,
        updated: root.querySelector('#reportesUpdated'),
        refreshBtn: root.querySelector('#reportesRefreshBtn'),
        tabs: Array.from(root.querySelectorAll('.reporte-tab')),
        noPermsState: root.querySelector('#reporteSinPermisos'),
        noPermsMessage: root.querySelector('#reporteSinPermisosMessage'),
        workArea: root.querySelector('#reportesWorkArea'),
        desde: root.querySelector('#repDesde'),
        hasta: root.querySelector('#repHasta'),
        usuarioId: root.querySelector('#repUsuarioId'),
        estado: root.querySelector('#repEstado'),
        limit: root.querySelector('#repLimit'),
        categoriaId: root.querySelector('#repCategoriaId'),
        proveedorId: root.querySelector('#repProveedorId'),
        tipo: root.querySelector('#repTipo'),
        fieldWrappers: {
            desde: root.querySelector('#fv-desde'),
            hasta: root.querySelector('#fv-hasta'),
            usuario: root.querySelector('#fv-usuario'),
            estado: root.querySelector('#fv-estado'),
            limit: root.querySelector('#fv-limit'),
            categoria: root.querySelector('#fv-categoria'),
            proveedor: root.querySelector('#fv-proveedor'),
            tipo: root.querySelector('#fv-tipo'),
        },
        clearFiltersBtn: root.querySelector('#repClearFiltersBtn'),
        loadingState: root.querySelector('#repLoadingState'),
        errorState: root.querySelector('#repErrorState'),
        errorMessage: root.querySelector('#repErrorMessage'),
        retryBtn: root.querySelector('#repRetryBtn'),
        summaryGrid: root.querySelector('#repSummaryGrid'),
        tableContainer: root.querySelector('#repTableContainer'),
        table: root.querySelector('#repTable'),
        emptyState: root.querySelector('#repEmptyState'),
        emptyMessage: root.querySelector('#repEmptyMessage'),
    };
}

async function loadUserAndPermissions() {
    try {
        state.user = await getCurrentUser();
    } catch (error) {
        console.warn('No se pudieron obtener los permisos del usuario:', error);
        state.user = { permissions: [] };
    }
}

function userHasPermission(permission) {
    return Array.isArray(state.user?.permissions) && state.user.permissions.includes(permission);
}

function setupInitialReport() {
    const { tabs, noPermsState, noPermsMessage, workArea } = state.elements;

    // Mostrar en pestañas solo los reportes accesibles según permisos reales.
    let availableCount = 0;
    let firstAvailable = null;

    tabs.forEach(tab => {
        const config = REPORTS[tab.dataset.report];
        if (!config) return;
        const allowed = userHasPermission(config.permission);
        tab.hidden = !allowed;
        if (allowed) {
            availableCount++;
            if (!firstAvailable) firstAvailable = tab.dataset.report;
        }
    });

    if (availableCount === 0) {
        if (noPermsState) noPermsState.hidden = false;
        if (noPermsMessage) {
            noPermsMessage.textContent = 'No tienes permisos para consultar reportes.';
        }
        if (workArea) workArea.hidden = true;
        return;
    }

    if (noPermsState) noPermsState.hidden = true;
    if (workArea) workArea.hidden = false;

    selectReport(firstAvailable);
}

function bindEvents() {
    const { tabs, refreshBtn, retryBtn, clearFiltersBtn, desde, hasta, usuarioId, estado, limit, categoriaId, proveedorId, tipo } = state.elements;

    if (tabs) tabs.forEach(tab => tab.addEventListener('click', handleTabClick));
    if (refreshBtn) refreshBtn.addEventListener('click', handleRefreshClick);
    if (retryBtn) retryBtn.addEventListener('click', handleRefreshClick);
    if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', handleClearFilters);

    // Filtros: recargan al cambiar (fechas/estado/tipo/límite por cambio; textos al perder foco/enter).
    [desde, hasta, estado, limit, tipo].forEach(el => {
        if (el) el.addEventListener('change', () => reload());
    });
    [usuarioId, categoriaId, proveedorId].forEach(el => {
        if (el) {
            el.addEventListener('change', () => reload());
            el.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') { event.preventDefault(); reload(); }
            });
        }
    });
}

function handleTabClick(event) {
    const tab = event.currentTarget;
    if (tab.hidden) return;
    selectReport(tab.dataset.report);
}

function handleRefreshClick() {
    if (state.isRefreshing) return;
    reload();
}

function handleClearFilters() {
    const { desde, hasta, usuarioId, estado, limit, categoriaId, proveedorId, tipo } = state.elements;
    if (desde) desde.value = '';
    if (hasta) hasta.value = '';
    if (usuarioId) usuarioId.value = '';
    if (estado) estado.value = 'COMPLETADA';
    if (limit) limit.value = '10';
    if (categoriaId) categoriaId.value = '';
    if (proveedorId) proveedorId.value = '';
    if (tipo) tipo.value = 'TODOS';
    reload();
}

function selectReport(key) {
    if (!REPORTS[key] || !userHasPermission(REPORTS[key].permission)) return;

    state.reportKey = key;
    lastReportKey = key;

    const { tabs, fieldWrappers } = state.elements;
    tabs.forEach(tab => {
        const selected = tab.dataset.report === key;
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
    });

    const visible = new Set(REPORTS[key].filters);
    Object.entries(fieldWrappers).forEach(([name, wrapper]) => {
        if (wrapper) wrapper.hidden = !visible.has(name);
    });

    loadReport();
}

function reload() {
    if (state.reportKey) loadReport();
}

async function loadReport() {
    const config = REPORTS[state.reportKey];
    if (!config) return;

    const requestId = ++currentRequestId;
    const reportKey = state.reportKey;

    state.isRefreshing = true;
    setRefreshBusy(true);
    showLoading(true);
    hideError();
    hideSummary();
    hideTable();
    hideEmpty();

    try {
        const params = buildQueryParams(config);
        const response = await apiFetch(`${config.endpoint}${params}`);

        if (requestId !== currentRequestId || reportKey !== state.reportKey) return;

        if (!response || !response.data) {
            throw new Error('Respuesta inválida del servidor');
        }

        renderReport(config, response.data);
        renderUpdated();
        showLoading(false);
    } catch (error) {
        if (requestId !== currentRequestId || reportKey !== state.reportKey) return;
        showLoading(false);
        handleError(error);
    } finally {
        if (requestId === currentRequestId) {
            state.isRefreshing = false;
            setRefreshBusy(false);
        }
    }
}

function buildQueryParams(config) {
    const params = new URLSearchParams();
    const { desde, hasta, usuarioId, estado, limit, categoriaId, proveedorId, tipo } = state.elements;
    const visible = new Set(config.filters);

    if (visible.has('desde') && desde && desde.value) params.set('desde', desde.value);
    if (visible.has('hasta') && hasta && hasta.value) params.set('hasta', hasta.value);
    if (visible.has('usuario') && usuarioId && usuarioId.value) params.set('usuarioId', usuarioId.value);
    if (visible.has('estado') && estado && estado.value) params.set('estado', estado.value);
    if (visible.has('limit') && limit && limit.value) params.set('limit', limit.value);
    if (visible.has('categoria') && categoriaId && categoriaId.value) params.set('categoriaId', categoriaId.value);
    if (visible.has('proveedor') && proveedorId && proveedorId.value) params.set('proveedorId', proveedorId.value);
    if (visible.has('tipo') && tipo && tipo.value) params.set('tipo', tipo.value);

    const queryString = params.toString();
    return queryString ? `?${queryString}` : '';
}

function renderReport(config, data) {
    switch (state.reportKey) {
        case 'ventas':
            renderSummary([
                { label: 'Ventas', value: formatNumber(data.summary?.count), accent: 'accent' },
                { label: 'Importe total', value: formatCurrency(data.summary?.amount), accent: 'accent' },
            ]);
            renderTable(
                ['Fecha', 'Usuario', 'Estado', 'Total'],
                (data.sales || []).map(row => [
                    { text: formatDateTime(row.fechaVenta) },
                    { text: row.username || '—' },
                    { html: statusBadge(row.estado) },
                    { text: formatCurrency(row.total), className: 'num' },
                ]),
                config.empty
            );
            break;

        case 'productos':
            renderTable(
                ['Producto', 'Cantidad vendida', 'Monto'],
                (data.topProducts || []).map(row => [
                    { text: row.name || '—' },
                    { text: formatNumber(row.quantity), className: 'num' },
                    { text: formatCurrency(row.amount), className: 'num' },
                ]),
                config.empty
            );
            break;

        case 'stock':
            renderTable(
                ['Producto', 'Stock actual', 'Stock mínimo', 'Categoría'],
                (data.products || []).map(row => [
                    { text: row.name || '—' },
                    { text: formatNumber(row.stockActual), className: 'num' },
                    { text: formatNumber(row.stockMinimo), className: 'num' },
                    { text: row.categoria || '—' },
                ]),
                config.empty
            );
            break;

        case 'compras':
            renderSummary([
                { label: 'Ingresos', value: formatNumber(data.summary?.count), accent: 'accent' },
                { label: 'Monto total', value: formatCurrency(data.summary?.amount), accent: 'accent' },
            ]);
            renderTable(
                ['Proveedor', 'Fecha', 'Documento', 'Estado', 'Monto'],
                (data.purchases || []).map(row => [
                    { text: row.proveedor || '—' },
                    { text: formatDateTime(row.fechaIngreso) },
                    { text: row.numeroDocumento || '—' },
                    { html: statusBadge(row.estado) },
                    { text: formatCurrency(row.amount), className: 'num' },
                ]),
                config.empty
            );
            break;

        case 'caja':
            renderSummary([
                { label: 'Movimientos', value: formatNumber(data.summary?.count) },
                { label: 'Ingresos', value: formatCurrency(data.summary?.ingresos), accent: 'income' },
                { label: 'Egresos', value: formatCurrency(data.summary?.egresos), accent: 'expense' },
            ]);
            renderTable(
                ['Fecha', 'Tipo', 'Concepto', 'Monto'],
                (data.movements || []).map(row => [
                    { text: formatDateTime(row.fechaMovimiento) },
                    { html: movementBadge(row.tipo) },
                    { text: row.concepto || '—' },
                    { text: formatCurrency(row.monto), className: 'num' },
                ]),
                config.empty
            );
            break;

        default:
            break;
    }
}

function renderSummary(cards) {
    const grid = state.elements.summaryGrid;
    if (!grid) return;

    grid.innerHTML = '';

    for (const card of cards) {
        const article = document.createElement('article');
        article.className = 'summary-card';

        const label = document.createElement('span');
        label.className = 'summary-card-label';
        label.textContent = card.label;

        const value = document.createElement('span');
        value.className = 'summary-card-value' + (card.accent ? ` ${card.accent}` : '');
        value.textContent = card.value;

        article.appendChild(label);
        article.appendChild(value);
        grid.appendChild(article);
    }

    grid.hidden = false;
}

function renderTable(headers, rows, emptyMessage) {
    const table = state.elements.table;
    if (!table) return;

    table.innerHTML = '';

    if (rows.length === 0) {
        showEmpty(emptyMessage);
        return;
    }

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const header of headers) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = header;
        headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const row of rows) {
        const tr = document.createElement('tr');
        for (const cell of row) {
            const td = document.createElement('td');
            if (cell.className) td.className = cell.className;
            if (cell.html !== undefined) {
                td.innerHTML = cell.html;
            } else {
                td.textContent = cell.text;
            }
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    }
    table.appendChild(tbody);

    showTable();
}

function statusBadge(estado) {
    const value = String(estado || '').toUpperCase();
    const cls = value === 'ANULADA' || value === 'FALLIDO' || value === 'ANULADO' ? 'failed' : 'success';
    return `<span class="status-badge ${cls}">${escapeHtml(value || '—')}</span>`;
}

function movementBadge(tipo) {
    const value = String(tipo || '').toUpperCase();
    const cls = value === 'EGRESO' ? 'failed' : 'success';
    return `<span class="status-badge ${cls}">${escapeHtml(value || '—')}</span>`;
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
    hideTable();
}

function hideEmpty() {
    const el = state.elements.emptyState;
    if (el) el.hidden = true;
}

function hideSummary() {
    const el = state.elements.summaryGrid;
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
    hideSummary();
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
    console.error('Error cargando el reporte:', error);

    let message = 'No se pudo cargar el reporte.';

    if (error.status === 401) {
        message = 'Tu sesión ha expirado. Serás redirigido al inicio de sesión.';
        setTimeout(() => { window.location.hash = '#/login'; }, 2000);
    } else if (error.status === 403) {
        message = 'No tienes permisos para consultar este reporte.';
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
