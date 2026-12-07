import { apiFetch } from '../../services/api.js';
import { getCurrentUser } from '../../services/auth.js';

let currentRequestId = 0;
let refreshing = false;

const state = {
    user: null,
    summary: null,
    isRefreshing: false,
};

export async function init(root) {
    if (!(root instanceof HTMLElement)) {
        throw new Error('El contenedor raíz no es un elemento HTML válido.');
    }

    cacheElements(root);
    bindEvents();
    await loadDashboard();

    return () => {
        currentRequestId++;
        const { refreshBtn } = state.elements;
        if (refreshBtn) {
            refreshBtn.removeEventListener('click', handleRefreshClick);
        }
        const { retryBtn } = state.elements;
        if (retryBtn) {
            retryBtn.removeEventListener('click', handleRefreshClick);
        }
    };
}

function cacheElements(root) {
    state.elements = {
        root,
        greeting: root.querySelector('#dashboardGreeting'),
        updated: root.querySelector('#dashboardUpdated'),
        refreshBtn: root.querySelector('#refreshDashboardBtn'),
        retryBtn: root.querySelector('#dashboardRetryBtn'),
        loading: root.querySelector('#dashboardLoading'),
        error: root.querySelector('#dashboardError'),
        errorMessage: root.querySelector('#dashboardErrorMessage'),
        content: root.querySelector('#dashboardContent'),
        summaryGrid: root.querySelector('#summaryGrid'),
        salesByMonthChart: root.querySelector('#salesByMonthChart'),
        salesByMonthEmpty: root.querySelector('#salesByMonthEmpty'),
        topProductsBody: root.querySelector('#topProductsBody'),
        topProductsEmpty: root.querySelector('#topProductsEmpty'),
    };
}

function bindEvents() {
    const { refreshBtn, retryBtn } = state.elements;
    if (refreshBtn) {
        refreshBtn.addEventListener('click', handleRefreshClick);
    }
    if (retryBtn) {
        retryBtn.addEventListener('click', handleRefreshClick);
    }
}

function handleRefreshClick() {
    if (state.isRefreshing) return;
    loadDashboard();
}

async function loadDashboard() {
    const requestId = ++currentRequestId;

    state.isRefreshing = true;
    setRefreshBusy(true);
    showLoading(true);
    hideError();
    hideContent();

    try {
        // El usuario se obtiene una sola vez con el mecanismo existente.
        if (!state.user) {
            state.user = await getCurrentUser();
            if (requestId !== currentRequestId) return;
        }

        const response = await apiFetch('/dashboard');
        if (requestId !== currentRequestId) return;

        if (!response || !response.data) {
            throw new Error('Respuesta inválida del servidor');
        }

        state.summary = response.data;
        renderDashboard(response.data);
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

function renderDashboard(data) {
    renderGreeting();
    renderUpdated(data.generatedAt);
    renderSummaryCards(data);
    renderSalesByMonth(data.sales?.byMonth);
    renderTopProducts(data.topProducts);
}

function renderGreeting() {
    const { greeting } = state.elements;
    if (!greeting) return;

    if (state.user && state.user.username) {
        greeting.textContent = `Hola, ${state.user.username}. Resumen general del sistema.`;
    } else {
        greeting.textContent = 'Resumen general del sistema.';
    }
}

function renderUpdated(generatedAt) {
    const { updated } = state.elements;
    if (!updated) return;
    updated.textContent = generatedAt
        ? `Actualizado: ${formatDateTime(generatedAt)}`
        : '';
}

function renderSummaryCards(data) {
    const grid = state.elements.summaryGrid;
    if (!grid) return;

    const users = data.users || {};
    const products = data.products || {};
    const catalogs = data.catalogs || {};
    const cash = data.cash || {};
    const sales = data.sales || {};
    const today = sales.today || {};
    const month = sales.month || {};

    const cards = [
        { label: 'Usuarios', value: formatNumber(users.total), meta: `${formatNumber(users.active)} activos · ${formatNumber(users.inactive)} inactivos`, accent: 'accent' },
        { label: 'Productos activos', value: formatNumber(products.active), meta: null, accent: null },
        { label: 'Productos con stock bajo', value: formatNumber(products.lowStock), meta: 'Requieren reposición', accent: products.lowStock > 0 ? 'warning' : null },
        { label: 'Ventas de hoy', value: formatNumber(today.count), meta: formatCurrency(today.amount), accent: 'accent' },
        { label: 'Ventas del mes', value: formatNumber(month.count), meta: formatCurrency(month.amount), accent: 'accent' },
        { label: 'Categorías activas', value: formatNumber(catalogs.categoriesActive), meta: null, accent: null },
        { label: 'Proveedores activos', value: formatNumber(catalogs.suppliersActive), meta: null, accent: null },
        { label: 'Turnos de caja abiertos', value: formatNumber(cash.openShifts), meta: null, accent: cash.openShifts > 0 ? 'accent' : null },
    ];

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

        if (card.meta) {
            const meta = document.createElement('span');
            meta.className = 'summary-card-meta';
            meta.textContent = card.meta;
            article.appendChild(meta);
        }

        grid.appendChild(article);
    }
}

function renderSalesByMonth(byMonth) {
    const chart = state.elements.salesByMonthChart;
    const empty = state.elements.salesByMonthEmpty;
    if (!chart) return;

    const items = Array.isArray(byMonth) ? byMonth : [];
    chart.innerHTML = '';

    if (items.length === 0) {
        chart.hidden = true;
        if (empty) empty.hidden = false;
        return;
    }

    chart.hidden = false;
    if (empty) empty.hidden = true;

    const maxAmount = Math.max(...items.map((item) => Number(item.amount) || 0), 1);

    for (const item of items) {
        const amount = Number(item.amount) || 0;
        const heightPercent = Math.max((amount / maxAmount) * 100, amount > 0 ? 6 : 2);

        const wrapper = document.createElement('div');
        wrapper.className = 'bar-chart-item';

        const barWrap = document.createElement('div');
        barWrap.className = 'bar-chart-bar-wrap';

        const bar = document.createElement('div');
        bar.className = 'bar-chart-bar';
        bar.style.height = `${heightPercent}%`;
        bar.title = `${formatMonthLabel(item.month)}: ${formatCurrency(amount)} (${formatNumber(item.count)} ventas)`;
        barWrap.appendChild(bar);

        const amountLabel = document.createElement('span');
        amountLabel.className = 'bar-chart-amount';
        amountLabel.textContent = formatCurrency(amount);

        const monthLabel = document.createElement('span');
        monthLabel.className = 'bar-chart-label';
        monthLabel.textContent = formatMonthLabel(item.month);

        wrapper.appendChild(amountLabel);
        wrapper.appendChild(barWrap);
        wrapper.appendChild(monthLabel);

        chart.appendChild(wrapper);
    }
}

function renderTopProducts(topProducts) {
    const body = state.elements.topProductsBody;
    const empty = state.elements.topProductsEmpty;
    if (!body) return;

    const items = Array.isArray(topProducts) ? topProducts : [];
    body.innerHTML = '';

    if (items.length === 0) {
        if (empty) empty.hidden = false;
        return;
    }

    if (empty) empty.hidden = true;

    const fragment = document.createDocumentFragment();

    for (const product of items) {
        const tr = document.createElement('tr');

        const nameTd = document.createElement('td');
        nameTd.textContent = product.name || '—';

        const quantityTd = document.createElement('td');
        quantityTd.textContent = formatNumber(product.quantity);

        const amountTd = document.createElement('td');
        amountTd.textContent = formatCurrency(product.amount);

        tr.appendChild(nameTd);
        tr.appendChild(quantityTd);
        tr.appendChild(amountTd);
        fragment.appendChild(tr);
    }

    body.appendChild(fragment);
}

// ============================================================
// Estados de la interfaz
// ============================================================

function showLoading(show) {
    const { loading } = state.elements;
    if (loading) loading.hidden = !show;
}

function showContent() {
    const { content } = state.elements;
    if (content) content.hidden = false;
}

function hideContent() {
    const { content } = state.elements;
    if (content) content.hidden = true;
}

function showError(message) {
    const { error, errorMessage } = state.elements;
    if (errorMessage) errorMessage.textContent = message || 'Error desconocido.';
    if (error) error.hidden = false;
    hideContent();
}

function hideError() {
    const { error } = state.elements;
    if (error) error.hidden = true;
}

function setRefreshBusy(busy) {
    const { refreshBtn, retryBtn } = state.elements;
    if (refreshBtn) {
        refreshBtn.disabled = busy;
        refreshBtn.textContent = busy ? 'Actualizando…' : 'Actualizar';
    }
    if (retryBtn) retryBtn.disabled = busy;
}

function handleError(error) {
    console.error('Error cargando el panel:', error);

    let message = 'No se pudieron cargar los indicadores.';

    if (error.status === 401) {
        message = 'Tu sesión ha expirado. Serás redirigido al inicio de sesión.';
        setTimeout(() => {
            window.location.hash = '#/login';
        }, 2000);
    } else if (error.status === 403) {
        message = 'No tienes permisos para ver el panel.';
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
// Formateadores
// ============================================================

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
    if (!isoString) return '';
    try {
        const date = new Date(isoString);
        if (isNaN(date.getTime())) return '';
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
        return '';
    }
}

/**
 * Convierte 'YYYY-MM' en una etiqueta legible (ej. 'nov 2026').
 * @param {string} month
 * @returns {string}
 */
function formatMonthLabel(month) {
    if (typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) {
        return month || '—';
    }

    const [year, monthIndex] = month.split('-');
    const names = [
        'ene', 'feb', 'mar', 'abr', 'may', 'jun',
        'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
    ];
    const index = Number(monthIndex) - 1;

    return index >= 0 && index < 12
        ? `${names[index]} ${year}`
        : month;
}


