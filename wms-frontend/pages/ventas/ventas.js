import { apiFetch } from '../../services/api.js';

const products = [
    { id: 1, name: 'Arroz extra 1 kg', category: 'Abarrotes', price: 4.50, stock: 95 },
    { id: 2, name: 'Azúcar rubia 1 kg', category: 'Abarrotes', price: 4.20, stock: 88 },
];

const currency = new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
});

const dateTimeFormatter = new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
});

function formatSaleDate(value) {
    if (!value) return 'No disponible';

    const dateValue = typeof value === 'string' ? value.replace(' ', 'T') : value;
    const date = new Date(dateValue);
    return Number.isNaN(date.getTime()) ? 'No disponible' : dateTimeFormatter.format(date);
}

function formatSaleTotal(value) {
    const total = Number(value);
    return Number.isFinite(total) ? currency.format(total) : 'No disponible';
}

function formatCashShiftAmount(value) {
    return value === null || value === undefined || value === ''
        ? 'No disponible'
        : formatSaleTotal(value);
}

export function init(root) {
    const productSearch = root.querySelector('#productSearch');
    const productList = root.querySelector('#productList');
    const productCount = root.querySelector('#productCount');
    const cartItems = root.querySelector('#cartItems');
    const cartItemCount = root.querySelector('#cartItemCount');
    const cartSubtotal = root.querySelector('#cartSubtotal');
    const cartTotal = root.querySelector('#cartTotal');
    const checkoutForm = root.querySelector('#checkoutForm');
    const paymentMethod = root.querySelector('#paymentMethod');
    const paymentMethodFeedback = root.querySelector('#paymentMethodFeedback');
    const confirmSale = root.querySelector('#confirmSale');
    const confirmSaleLabel = root.querySelector('#confirmSaleLabel');
    const saleFeedback = root.querySelector('#saleFeedback');
    const salesHistoryCount = root.querySelector('#salesHistoryCount');
    const salesHistoryStatus = root.querySelector('#salesHistoryStatus');
    const salesHistoryList = root.querySelector('#salesHistoryList');
    const cashRegisterCount = root.querySelector('#cashRegisterCount');
    const cashRegisterStatus = root.querySelector('#cashRegisterStatus');
    const cashRegisterList = root.querySelector('#cashRegisterList');
    const cashShiftCount = root.querySelector('#cashShiftCount');
    const cashShiftStatus = root.querySelector('#cashShiftStatus');
    const cashShiftList = root.querySelector('#cashShiftList');
    const cashMovementCount = root.querySelector('#cashMovementCount');
    const cashMovementStatus = root.querySelector('#cashMovementStatus');
    const cashMovementList = root.querySelector('#cashMovementList');
    const cart = new Map();
    const activePaymentMethodIds = new Set();
    let paymentMethodsLoaded = false;
    let isSubmitting = false;
    let isDisposed = false;

    function showFeedback(message, isError = false) {
        saleFeedback.textContent = message;
        saleFeedback.setAttribute('role', isError ? 'alert' : 'status');
        saleFeedback.setAttribute('aria-live', isError ? 'assertive' : 'polite');
        saleFeedback.style.color = isError ? '#b42318' : '';
    }

    function setHistoryStatus(message, state) {
        salesHistoryStatus.textContent = message;
        salesHistoryStatus.className = `sales-history-status${state ? ` is-${state}` : ''}`;
    }

    function setPaymentMethodStatus(message, isError = false) {
        paymentMethodFeedback.textContent = message;
        paymentMethodFeedback.className = `sales-payment-feedback${isError ? ' is-error' : ''}`;
    }

    function setPaymentMethodPlaceholder(message) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = message;
        paymentMethod.replaceChildren(option);
    }

    function hasValidPaymentMethod() {
        const paymentMethodId = Number(paymentMethod.value);
        return paymentMethodsLoaded
            && Number.isSafeInteger(paymentMethodId)
            && activePaymentMethodIds.has(paymentMethodId);
    }

    async function loadPaymentMethods() {
        paymentMethod.disabled = true;
        activePaymentMethodIds.clear();
        paymentMethodsLoaded = false;
        setPaymentMethodPlaceholder('Cargando métodos...');
        setPaymentMethodStatus('Cargando métodos de pago...');

        try {
            const result = await apiFetch('/ventas/metodos-pago');
            if (result?.success !== true || !Array.isArray(result.data)) {
                throw new Error('El servidor devolvió una respuesta no válida.');
            }
            if (isDisposed) return;

            if (result.data.length === 0) {
                setPaymentMethodPlaceholder('No hay métodos disponibles');
                setPaymentMethodStatus('No hay métodos de pago activos disponibles.', true);
                return;
            }

            const methods = result.data.map((method) => {
                if (!method || !Number.isSafeInteger(Number(method.id))
                    || Number(method.id) <= 0
                    || typeof method.nombre !== 'string'
                    || !method.nombre.trim()) {
                    throw new Error('La lista de métodos de pago no es válida.');
                }

                return {
                    id: Number(method.id),
                    nombre: method.nombre.trim(),
                };
            });

            if (new Set(methods.map((method) => method.id)).size !== methods.length) {
                throw new Error('La lista de métodos de pago contiene identificadores repetidos.');
            }

            const options = methods.map((method) => {
                const option = document.createElement('option');
                option.value = String(method.id);
                option.textContent = method.nombre;
                return option;
            });
            paymentMethod.replaceChildren(...options);
            methods.forEach((method) => activePaymentMethodIds.add(method.id));
            paymentMethodsLoaded = true;
            paymentMethod.disabled = false;
            setPaymentMethodStatus('');
            renderCart();
        } catch (error) {
            if (isDisposed) return;

            paymentMethod.disabled = true;
            activePaymentMethodIds.clear();
            paymentMethodsLoaded = false;
            setPaymentMethodPlaceholder('Métodos no disponibles');
            const detail = error instanceof Error && error.message
                ? ` ${error.message}`
                : '';
            setPaymentMethodStatus(
                `No se pudieron cargar los métodos de pago.${detail}`,
                true,
            );
            renderCart();
        }
    }

    function setCashRegisterStatus(message, state) {
        cashRegisterStatus.textContent = message;
        cashRegisterStatus.className =
            `sales-cash-register-status${state ? ` is-${state}` : ''}`;
    }

    function createCashRegisterCard(registerData) {
        const register = registerData && typeof registerData === 'object'
            ? registerData
            : {};
        const card = document.createElement('article');
        card.className = 'sales-cash-register-card';

        const heading = document.createElement('h3');
        heading.textContent = `Caja ${register.numeroCaja ?? '—'}`;
        card.append(heading);

        const details = document.createElement('dl');
        details.className = 'sales-cash-register-details';
        for (const [label, value] of [
            ['Nombre', register.nombre],
            ['Ubicación', register.ubicacion],
            ['Estado', register.estado],
        ]) {
            const field = document.createElement('div');
            field.className = 'sales-cash-register-field';

            const term = document.createElement('dt');
            term.textContent = label;
            const description = document.createElement('dd');
            description.textContent = value === null || value === undefined || value === ''
                ? 'No disponible'
                : String(value);

            field.append(term, description);
            details.append(field);
        }

        card.append(details);
        return card;
    }

    function renderCashRegisters(registers) {
        cashRegisterList.replaceChildren();
        cashRegisterCount.textContent = `${registers.length} ${
            registers.length === 1 ? 'caja' : 'cajas'
        }`;

        if (registers.length === 0) {
            setCashRegisterStatus('No hay cajas registradas.', 'empty');
            return;
        }

        const list = document.createDocumentFragment();
        registers.forEach((register) => list.append(createCashRegisterCard(register)));
        cashRegisterList.append(list);
        setCashRegisterStatus('', 'loaded');
    }

    async function loadCashRegisters() {
        setCashRegisterStatus('Cargando cajas...', 'loading');

        try {
            const result = await apiFetch('/ventas/cajas');
            if (result?.success !== true || !Array.isArray(result.data)) {
                throw new Error('El servidor devolvió una respuesta no válida.');
            }
            if (isDisposed) return;

            renderCashRegisters(result.data);
        } catch (error) {
            if (isDisposed) return;
            cashRegisterList.replaceChildren();
            cashRegisterCount.textContent = '';
            const detail = error instanceof Error && error.message
                ? ` ${error.message}`
                : '';
            setCashRegisterStatus(`No se pudieron cargar las cajas.${detail}`, 'error');
        }
    }

    function setCashShiftStatus(message, state) {
        cashShiftStatus.textContent = message;
        cashShiftStatus.className =
            `sales-cash-shift-status${state ? ` is-${state}` : ''}`;
    }

    function createCashShiftCard(shiftData) {
        const shift = shiftData && typeof shiftData === 'object'
            ? shiftData
            : {};
        const card = document.createElement('article');
        card.className = 'sales-cash-shift-card';

        const heading = document.createElement('h3');
        const boxNumber = shift.cajaNumero === null || shift.cajaNumero === undefined
            ? ''
            : `Caja ${shift.cajaNumero}`;
        const boxName = typeof shift.cajaNombre === 'string' ? shift.cajaNombre.trim() : '';
        heading.textContent = [boxNumber, boxName].filter(Boolean).join(' · ')
            || (shift.cajaId ? `Caja #${shift.cajaId}` : 'Caja no disponible');
        card.append(heading);

        const details = document.createElement('dl');
        details.className = 'sales-cash-shift-details';
        for (const [label, value] of [
            [
                'Usuario de apertura',
                shift.usuarioApertura
                    || (shift.usuarioAperturaId ? `ID ${shift.usuarioAperturaId}` : null),
            ],
            ['Fecha de apertura', formatSaleDate(shift.fechaApertura)],
            [
                'Usuario de cierre',
                shift.usuarioCierre
                    || (shift.usuarioCierreId ? `ID ${shift.usuarioCierreId}` : null),
            ],
            ['Fecha de cierre', formatSaleDate(shift.fechaCierre)],
            ['Monto inicial', formatCashShiftAmount(shift.montoInicial)],
            ['Monto final', formatCashShiftAmount(shift.montoFinal)],
            ['Estado', shift.estado],
            ['Observación', shift.observacion],
        ]) {
            const field = document.createElement('div');
            field.className = 'sales-cash-shift-field';

            const term = document.createElement('dt');
            term.textContent = label;
            const description = document.createElement('dd');
            description.textContent = value === null || value === undefined || value === ''
                ? 'No disponible'
                : String(value);

            field.append(term, description);
            details.append(field);
        }

        card.append(details);
        return card;
    }

    function renderCashShifts(shifts) {
        cashShiftList.replaceChildren();
        cashShiftCount.textContent = `${shifts.length} ${
            shifts.length === 1 ? 'turno' : 'turnos'
        }`;

        if (shifts.length === 0) {
            setCashShiftStatus('No hay turnos de caja registrados.', 'empty');
            return;
        }

        const list = document.createDocumentFragment();
        shifts.forEach((shift) => list.append(createCashShiftCard(shift)));
        cashShiftList.append(list);
        setCashShiftStatus('', 'loaded');
    }

    async function loadCashShifts() {
        setCashShiftStatus('Cargando turnos...', 'loading');

        try {
            const result = await apiFetch('/ventas/turnos');
            if (result?.success !== true || !Array.isArray(result.data)) {
                throw new Error('El servidor devolvió una respuesta no válida.');
            }
            if (isDisposed) return;

            renderCashShifts(result.data);
        } catch (error) {
            if (isDisposed) return;
            cashShiftList.replaceChildren();
            cashShiftCount.textContent = '';
            const detail = error instanceof Error && error.message
                ? ` ${error.message}`
                : '';
            setCashShiftStatus(`No se pudieron cargar los turnos.${detail}`, 'error');
        }
    }

    function setCashMovementStatus(message, state) {
        cashMovementStatus.textContent = message;
        cashMovementStatus.className =
            `sales-cash-movement-status${state ? ` is-${state}` : ''}`;
    }

    function createCashMovementCard(movementData) {
        const movement = movementData && typeof movementData === 'object'
            ? movementData
            : {};
        const card = document.createElement('article');
        card.className = 'sales-cash-movement-card';

        const heading = document.createElement('h3');
        heading.textContent = movement.id ? `Movimiento #${movement.id}` : 'Movimiento';
        card.append(heading);

        const details = document.createElement('dl');
        details.className = 'sales-cash-movement-details';
        const turnId = movement.turno_caja_id ?? movement.turnoCajaId;
        const boxId = movement.caja_id ?? movement.cajaId;
        const userId = movement.usuario_id ?? movement.usuarioId;
        const amount = movement.monto;
        for (const [label, value] of [
            [
                'Caja o turno',
                turnId !== null && turnId !== undefined
                    ? `Turno #${turnId}`
                    : boxId !== null && boxId !== undefined
                        ? `Caja #${boxId}`
                        : null,
            ],
            [
                'Usuario',
                userId !== null && userId !== undefined ? `Usuario #${userId}` : null,
            ],
            ['Tipo de movimiento', movement.tipo],
            ['Concepto', movement.concepto],
            ['Descripción', movement.descripcion],
            [
                'Monto',
                amount === null || amount === undefined || amount === ''
                    ? 'No disponible'
                    : formatSaleTotal(amount),
            ],
            [
                'Fecha',
                formatSaleDate(movement.fecha_movimiento ?? movement.fechaMovimiento),
            ],
        ]) {
            const field = document.createElement('div');
            field.className = 'sales-cash-movement-field';

            const term = document.createElement('dt');
            term.textContent = label;
            const description = document.createElement('dd');
            description.textContent = value === null || value === undefined || value === ''
                ? 'No disponible'
                : String(value);

            field.append(term, description);
            details.append(field);
        }

        card.append(details);
        return card;
    }

    function renderCashMovements(movements) {
        cashMovementList.replaceChildren();
        cashMovementCount.textContent = `${movements.length} ${
            movements.length === 1 ? 'movimiento' : 'movimientos'
        }`;

        if (movements.length === 0) {
            setCashMovementStatus('No hay movimientos de caja disponibles.', 'empty');
            return;
        }

        const list = document.createDocumentFragment();
        movements.forEach((movement) => list.append(createCashMovementCard(movement)));
        cashMovementList.append(list);
        setCashMovementStatus('', 'loaded');
    }

    async function loadCashMovements() {
        setCashMovementStatus('Cargando movimientos de caja...', 'loading');

        try {
            const result = await apiFetch('/ventas/movimientos-caja');
            if (result?.success !== true || !Array.isArray(result.data)) {
                throw new Error('El servidor devolvió una respuesta no válida.');
            }
            if (isDisposed) return;

            renderCashMovements(result.data);
        } catch (error) {
            if (isDisposed) return;
            cashMovementList.replaceChildren();
            cashMovementCount.textContent = '';
            const detail = error instanceof Error && error.message
                ? ` ${error.message}`
                : '';
            setCashMovementStatus(
                `No se pudieron cargar los movimientos de caja.${detail}`,
                'error',
            );
        }
    }

    function createHistoryField(label, value, isTotal = false) {
        const field = document.createElement('div');
        field.className = `sales-history-field${isTotal ? ' sales-history-total' : ''}`;

        const fieldLabel = document.createElement('span');
        fieldLabel.textContent = label;
        const fieldValue = document.createElement('strong');
        fieldValue.textContent = value === null || value === undefined || value === ''
            ? 'No disponible'
            : String(value);

        field.append(fieldLabel, fieldValue);
        return field;
    }

    function createHistoryCard(saleData) {
        const sale = saleData && typeof saleData === 'object' ? saleData : {};
        const card = document.createElement('article');
        card.className = 'sales-history-card';

        const heading = document.createElement('div');
        heading.className = 'sales-history-card-heading';

        const title = document.createElement('h3');
        title.textContent = `Venta #${sale.id ?? '—'}`;

        const state = document.createElement('span');
        state.className = 'sales-history-state';
        state.textContent = `Estado: ${sale.estado || 'No disponible'}`;
        heading.append(title, state);

        const metadata = document.createElement('div');
        metadata.className = 'sales-history-metadata';
        metadata.append(
            createHistoryField('Fecha', formatSaleDate(sale.fecha)),
            createHistoryField('Usuario', sale.usuario),
            createHistoryField('Método de pago', sale.metodoPago),
            createHistoryField('Total', formatSaleTotal(sale.total), true),
        );

        const productsHeading = document.createElement('h4');
        productsHeading.className = 'sales-history-products-heading';
        productsHeading.textContent = 'Productos';

        const productList = document.createElement('ul');
        productList.className = 'sales-history-products';
        const productsInSale = Array.isArray(sale.productos) ? sale.productos : [];
        if (productsInSale.length === 0) {
            const emptyProduct = document.createElement('li');
            emptyProduct.textContent = 'Sin productos registrados.';
            productList.append(emptyProduct);
        } else {
            productsInSale.forEach((productData) => {
                const product = productData && typeof productData === 'object'
                    ? productData
                    : {};
                const item = document.createElement('li');
                const name = product.nombre || `Producto ${product.productoId ?? ''}`.trim();
                item.textContent = `${name} × ${product.cantidad ?? '—'}`;
                productList.append(item);
            });
        }

        card.append(heading, metadata, productsHeading, productList);
        return card;
    }

    function renderSalesHistory(sales) {
        salesHistoryList.replaceChildren();
        salesHistoryCount.textContent = `${sales.length} ${
            sales.length === 1 ? 'venta' : 'ventas'
        }`;

        if (sales.length === 0) {
            setHistoryStatus('No hay ventas registradas.', 'empty');
            return;
        }

        const history = document.createDocumentFragment();
        sales.forEach((sale) => history.append(createHistoryCard(sale)));
        salesHistoryList.append(history);
        setHistoryStatus('', 'loaded');
    }

    async function loadSalesHistory() {
        setHistoryStatus('Cargando ventas...', 'loading');

        try {
            const result = await apiFetch('/ventas');
            if (result?.success !== true || !Array.isArray(result.data)) {
                throw new Error('El servidor devolvió una respuesta no válida.');
            }
            if (isDisposed) return;

            renderSalesHistory(result.data);
        } catch (error) {
            if (isDisposed) return;
            salesHistoryList.replaceChildren();
            salesHistoryCount.textContent = '';
            const detail = error instanceof Error && error.message
                ? ` ${error.message}`
                : '';
            setHistoryStatus(`No se pudo cargar el historial de ventas.${detail}`, 'error');
        }
    }

    function renderProducts() {
        const searchTerm = productSearch.value.trim().toLocaleLowerCase('es-MX');
        const visibleProducts = products.filter((product) => (
            `${product.name} ${product.category}`.toLocaleLowerCase('es-MX')
                .includes(searchTerm)
        ));

        productCount.textContent = `${visibleProducts.length} ${
            visibleProducts.length === 1 ? 'producto' : 'productos'
        }`;

        if (visibleProducts.length === 0) {
            productList.innerHTML = '<p class="sales-empty-products">No se encontraron productos.</p>';
            return;
        }

        productList.innerHTML = visibleProducts.map((product) => {
            const quantityInCart = cart.get(product.id) || 0;
            const available = product.stock - quantityInCart;
            return `
                <article class="sales-product-card">
                    <span class="sales-product-category">${product.category}</span>
                    <h3>${product.name}</h3>
                    <span class="sales-product-stock">${
                        available > 0 ? `${available} disponibles` : 'Sin existencias'
                    }</span>
                    <div class="sales-product-action">
                        <strong class="sales-product-price">${currency.format(product.price)}</strong>
                        <button
                            class="sales-add-button"
                            type="button"
                            data-add-product="${product.id}"
                            ${available <= 0 || isSubmitting ? 'disabled' : ''}
                        >Agregar</button>
                    </div>
                </article>
            `;
        }).join('');
    }

    function renderCart() {
        const itemCount = Array.from(cart.values())
            .reduce((sum, quantity) => sum + quantity, 0);
        const subtotal = products.reduce(
            (sum, product) => sum + product.price * (cart.get(product.id) || 0),
            0,
        );

        cartItemCount.textContent = `${itemCount} ${
            itemCount === 1 ? 'producto' : 'productos'
        }`;
        cartSubtotal.textContent = currency.format(subtotal);
        cartTotal.textContent = currency.format(subtotal);
        confirmSale.disabled = itemCount === 0 || isSubmitting || !hasValidPaymentMethod();

        if (itemCount === 0) {
            cartItems.innerHTML = '<p class="sales-empty-cart">Aún no agregas productos al carrito.</p>';
            return;
        }

        cartItems.innerHTML = products
            .filter((product) => cart.has(product.id))
            .map((product) => {
                const quantity = cart.get(product.id);
                return `
                    <article class="sales-cart-item">
                        <h3 class="sales-cart-item-name">${product.name}</h3>
                        <div class="sales-cart-item-tools">
                            <div class="sales-quantity" aria-label="Cantidad de ${product.name}">
                                <button
                                    type="button"
                                    data-decrease-product="${product.id}"
                                    aria-label="Disminuir ${product.name}"
                                    ${isSubmitting ? 'disabled' : ''}
                                >−</button>
                                <span>${quantity}</span>
                                <button
                                    type="button"
                                    data-increase-product="${product.id}"
                                    aria-label="Aumentar ${product.name}"
                                    ${quantity >= product.stock || isSubmitting ? 'disabled' : ''}
                                >+</button>
                            </div>
                            <button
                                class="sales-remove-button"
                                type="button"
                                data-remove-product="${product.id}"
                                aria-label="Eliminar ${product.name}"
                                ${isSubmitting ? 'disabled' : ''}
                            >×</button>
                        </div>
                        <span class="sales-cart-item-subtotal">
                            ${currency.format(product.price)} × ${quantity}
                            = <strong>${currency.format(product.price * quantity)}</strong>
                        </span>
                    </article>
                `;
            }).join('');
    }

    function render() {
        renderProducts();
        renderCart();
    }

    function updateQuantity(productId, change) {
        if (isSubmitting) return;

        const product = products.find((item) => item.id === productId);
        if (!product) return;

        const quantity = (cart.get(productId) || 0) + change;
        if (quantity <= 0) {
            cart.delete(productId);
        } else {
            cart.set(productId, Math.min(quantity, product.stock));
        }

        showFeedback('');
        render();
    }

    function handleProductClick(event) {
        const button = event.target.closest('button');
        if (!button || !productList.contains(button)) return;

        const productId = Number(button.dataset.addProduct);
        if (productId) updateQuantity(productId, 1);
    }

    function handleCartClick(event) {
        const button = event.target.closest('button');
        if (!button || !cartItems.contains(button)) return;

        if (button.dataset.increaseProduct) {
            updateQuantity(Number(button.dataset.increaseProduct), 1);
        } else if (button.dataset.decreaseProduct) {
            updateQuantity(Number(button.dataset.decreaseProduct), -1);
        } else if (button.dataset.removeProduct) {
            if (isSubmitting) return;
            cart.delete(Number(button.dataset.removeProduct));
            showFeedback('');
            render();
        }
    }

    function handlePaymentMethodChange() {
        renderCart();
    }

    async function handleCheckout(event) {
        event.preventDefault();
        if (isSubmitting || cart.size === 0) return;

        if (!hasValidPaymentMethod()) {
            showFeedback(
                'No se puede registrar la venta sin un método de pago activo.',
                true,
            );
            return;
        }

        const metodoPagoId = Number(paymentMethod.value);
        if (!Number.isSafeInteger(metodoPagoId) || metodoPagoId <= 0) {
            showFeedback('Selecciona un método de pago válido.', true);
            return;
        }

        const requestBody = {
            metodoPagoId,
            detalles: Array.from(cart, ([productoId, cantidad]) => ({
                productoId,
                cantidad,
            })),
        };

        isSubmitting = true;
        confirmSaleLabel.textContent = 'Registrando venta...';
        showFeedback('Enviando la venta al servidor...');
        renderProducts();
        renderCart();

        try {
            const result = await apiFetch('/ventas', {
                method: 'POST',
                body: JSON.stringify(requestBody),
            });
            const sale = result && result.data;
            const total = Number(sale && sale.total);

            if (result?.success !== true
                || !Number.isSafeInteger(sale && sale.ventaId)
                || sale.ventaId <= 0
                || !Number.isFinite(total)
                || total < 0) {
                throw new Error('El servidor no devolvió una confirmación válida de la venta.');
            }

            cart.clear();
            showFeedback(
                `Venta #${sale.ventaId} registrada correctamente. Total: ${currency.format(total)}.`,
            );
        } catch (error) {
            showFeedback(
                error instanceof Error && error.message
                    ? error.message
                    : 'No se pudo registrar la venta. Inténtalo nuevamente.',
                true,
            );
        } finally {
            isSubmitting = false;
            confirmSaleLabel.textContent = 'Registrar venta';
            render();
        }
    }

    productSearch.addEventListener('input', renderProducts);
    productList.addEventListener('click', handleProductClick);
    cartItems.addEventListener('click', handleCartClick);
    paymentMethod.addEventListener('change', handlePaymentMethodChange);
    checkoutForm.addEventListener('submit', handleCheckout);
    render();
    loadSalesHistory();
    loadPaymentMethods();
    loadCashRegisters();
    loadCashShifts();
    loadCashMovements();

    return () => {
        isDisposed = true;
        productSearch.removeEventListener('input', renderProducts);
        productList.removeEventListener('click', handleProductClick);
        cartItems.removeEventListener('click', handleCartClick);
        paymentMethod.removeEventListener('change', handlePaymentMethodChange);
        checkoutForm.removeEventListener('submit', handleCheckout);
        cart.clear();
    };
}
