const products = [
    { id: 'cafe-molido', name: 'Café molido 500 g', category: 'Abarrotes', price: 128, stock: 12 },
    { id: 'leche-entera', name: 'Leche entera 1 L', category: 'Lácteos', price: 32, stock: 18 },
    { id: 'arroz', name: 'Arroz blanco 1 kg', category: 'Abarrotes', price: 29.5, stock: 20 },
    { id: 'aceite', name: 'Aceite vegetal 900 ml', category: 'Abarrotes', price: 46, stock: 10 },
    { id: 'galletas', name: 'Galletas de avena', category: 'Snacks', price: 24, stock: 15 },
    { id: 'jugo', name: 'Jugo de naranja 1 L', category: 'Bebidas', price: 38, stock: 8 },
];

const currency = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
});

export function init(root) {
    const productSearch = root.querySelector('#productSearch');
    const productList = root.querySelector('#productList');
    const productCount = root.querySelector('#productCount');
    const cartItems = root.querySelector('#cartItems');
    const cartItemCount = root.querySelector('#cartItemCount');
    const cartSubtotal = root.querySelector('#cartSubtotal');
    const cartTotal = root.querySelector('#cartTotal');
    const checkoutForm = root.querySelector('#checkoutForm');
    const confirmSale = root.querySelector('#confirmSale');
    const saleFeedback = root.querySelector('#saleFeedback');
    const cart = new Map();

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
                            ${available <= 0 ? 'disabled' : ''}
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
        confirmSale.disabled = itemCount === 0;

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
                                >−</button>
                                <span>${quantity}</span>
                                <button
                                    type="button"
                                    data-increase-product="${product.id}"
                                    aria-label="Aumentar ${product.name}"
                                    ${quantity >= product.stock ? 'disabled' : ''}
                                >+</button>
                            </div>
                            <button
                                class="sales-remove-button"
                                type="button"
                                data-remove-product="${product.id}"
                                aria-label="Eliminar ${product.name}"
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
        const product = products.find((item) => item.id === productId);
        if (!product) return;

        const quantity = (cart.get(productId) || 0) + change;
        if (quantity <= 0) {
            cart.delete(productId);
        } else {
            cart.set(productId, Math.min(quantity, product.stock));
        }

        saleFeedback.textContent = '';
        render();
    }

    function handleProductClick(event) {
        const button = event.target.closest('button');
        if (!button || !productList.contains(button)) return;

        const productId = button.dataset.addProduct;
        if (productId) updateQuantity(productId, 1);
    }

    function handleCartClick(event) {
        const button = event.target.closest('button');
        if (!button || !cartItems.contains(button)) return;

        if (button.dataset.increaseProduct) {
            updateQuantity(button.dataset.increaseProduct, 1);
        } else if (button.dataset.decreaseProduct) {
            updateQuantity(button.dataset.decreaseProduct, -1);
        } else if (button.dataset.removeProduct) {
            cart.delete(button.dataset.removeProduct);
            saleFeedback.textContent = '';
            render();
        }
    }

    function handleCheckout(event) {
        event.preventDefault();
        if (cart.size === 0) return;

        saleFeedback.textContent =
            'Simulación completada: no se registró ninguna venta ni se modificó el inventario.';
    }

    productSearch.addEventListener('input', renderProducts);
    productList.addEventListener('click', handleProductClick);
    cartItems.addEventListener('click', handleCartClick);
    checkoutForm.addEventListener('submit', handleCheckout);
    render();

    return () => {
        productSearch.removeEventListener('input', renderProducts);
        productList.removeEventListener('click', handleProductClick);
        cartItems.removeEventListener('click', handleCartClick);
        checkoutForm.removeEventListener('submit', handleCheckout);
        cart.clear();
    };
}
