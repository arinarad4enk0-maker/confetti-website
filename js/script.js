// ===== УВЕДОМЛЕНИЯ И ОШИБКИ ПОЛЕЙ =====
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) {
        console.log(`[${type}] ${message}`);
        return;
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function showFieldError(field, message) {
    if (!field) return;
    field.classList.add('error');
    const errorEl = document.getElementById(field.id + '-error');
    if (errorEl) errorEl.textContent = message;
}

function clearErrors() {
    document.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
    document.querySelectorAll('.error-msg').forEach(el => el.textContent = '');
}

// ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ДЛЯ СОРТИРОВКИ И ФИЛЬТРОВ =====
let currentSort = 'default'; // default, price-asc, price-desc
let currentCategory = 'all'; // all, cakes, pastries, candies, drinks

// ===== ЗАГРУЗКА ТОВАРОВ С СЕРВЕРА =====
async function fetchProducts() {
    try {
        const response = await fetch('/api/products');
        if (!response.ok) throw new Error('Ошибка сети');
        return await response.json();
    } catch (error) {
        console.error('❌ Ошибка загрузки товаров:', error);
        return [];
    }
}

async function fetchProduct(id) {
    try {
        const response = await fetch(`/api/products/${id}`);
        if (!response.ok) throw new Error('Товар не найден');
        return await response.json();
    } catch (error) {
        console.error('Ошибка:', error);
        return null;
    }
}

// ===== ЛОГИКА ФИЛЬТРАЦИИ И СОРТИРОВКИ =====
function applyFiltersAndSort(products) {
    let filtered = [...products];

    if (currentCategory !== 'all') {
        filtered = filtered.filter(p => p.category === currentCategory);
    }

    const searchInput = document.querySelector('#search-input');
    if (searchInput && searchInput.value.trim() !== '') {
        const term = searchInput.value.toLowerCase();
        filtered = filtered.filter(p => p.name.toLowerCase().includes(term));
    }

    if (currentSort === 'price-asc') {
        filtered.sort((a, b) => a.price - b.price);
    } else if (currentSort === 'price-desc') {
        filtered.sort((a, b) => b.price - a.price);
    }

    return filtered;
}

function renderCatalog(products) {
    const grid = document.getElementById('cards-grid');
    if (!grid) return;

    grid.innerHTML = '';
    const visibleProducts = applyFiltersAndSort(products);

    if (visibleProducts.length === 0) {
        grid.innerHTML = '<p style="text-align:center; width:100%; color:#666; padding: 20px;">Товары не найдены</p>';
        return;
    }

    visibleProducts.forEach(product => {
        const card = document.createElement('article');
        card.className = 'card';
        card.dataset.id = product.id;
        card.dataset.category = product.category;
        card.innerHTML = `
            <a href="dish.html?id=${product.id}" class="card-link">
                <img src="${product.image}" alt="${product.name}">
                <h3>${product.name}</h3>
                <p class="card-desc">${product.description}</p>
            </a>
            <div class="card-footer">
                <span class="price">${product.price.toLocaleString('ru-RU')} ₽</span>
                <button class="btn add-to-cart" data-id="${product.id}">В корзину</button>
            </div>
        `;
        grid.appendChild(card);
    });

    updateAllCartButtons();
}

window.renderCheckoutTable = async function() {
    const container = document.getElementById('checkout-items');
    const emptyMsg = document.getElementById('checkout-empty');
    const totalRow = document.getElementById('checkout-total-row');
    const totalSumEl = document.getElementById('checkout-total-sum');
    const form = document.getElementById('order-form');

    if (!container) return;

    if (!cart || cart.length === 0) {
        container.innerHTML = '';
        if (emptyMsg) emptyMsg.classList.remove('hidden');
        if (totalRow) totalRow.classList.add('hidden');
        if (form) form.classList.add('hidden');
        return;
    }

    if (emptyMsg) emptyMsg.classList.add('hidden');
    if (totalRow) totalRow.classList.remove('hidden');
    if (form) form.classList.remove('hidden');

    const allProducts = await fetchProducts();
    let sum = 0;
    let htmlRows = '';

    for (const cartItem of cart) {
        const product = allProducts.find(p => p.id === cartItem.id);
        if (product) {
            const itemTotal = product.price * cartItem.quantity;
            sum += itemTotal;
            htmlRows += `
                <tr>
                    <td>${product.name}</td>
                    <td>
                        <div class="qty-controls">
                            <button type="button" class="qty-btn minus" onclick="removeFromCart(${product.id})">−</button>
                            <span class="qty-val">${cartItem.quantity}</span>
                            <button type="button" class="qty-btn plus" onclick="increaseQuantity(${product.id})">+</button>
                        </div>
                    </td>
                    <td>${product.price.toLocaleString('ru-RU')} ₽</td>
                    <td>${itemTotal.toLocaleString('ru-RU')} ₽</td>
                </tr>
            `;
        }
    }

    const deliveryZoneSelect = document.getElementById('delivery-zone');
    const deliveryPrice = deliveryZoneSelect ? (parseInt(deliveryZoneSelect.value) || 0) : 0;

    const deliveryRow = `
        <tr class="delivery-row" style="background-color: #f9f9f9; border-top: 1px dashed #ddd;">
            <td colspan="3" style="text-align: right; color: #666; font-weight: 500; padding-right: 10px;">Доставка:</td>
            <td style="font-weight: 600; color: #333;">${deliveryPrice.toLocaleString('ru-RU')} ₽</td>
        </tr>
    `;

    const finalTotal = sum + deliveryPrice;

    container.innerHTML = `
        <table class="order-table">
            <thead><tr><th>Товар</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>
            <tbody>
                ${htmlRows}
                ${deliveryRow}
            </tbody>
        </table>
    `;

    if (totalSumEl) {
        totalSumEl.textContent = `${finalTotal.toLocaleString('ru-RU')} ₽`;
    }
};

// ===== ОБНОВЛЕНИЕ КНОПОК В КАТАЛОГЕ =====
function updateAllCartButtons() {
    document.querySelectorAll('.card').forEach(card => {
        const productId = parseInt(card.dataset.id);
        const item = cart.find(i => i.id === productId);
        const footer = card.querySelector('.card-footer');
        if (!footer) return;

        if (item && item.quantity > 0) {
            let control = footer.querySelector('.quantity-control');
            if (!control) {
                const btn = footer.querySelector('.add-to-cart');
                if (btn) btn.remove();
                control = document.createElement('div');
                control.className = 'quantity-control';
                control.innerHTML = `
                    <button class="qty-minus" data-id="${productId}">−</button>
                    <span class="qty-value">${item.quantity}</span>
                    <button class="qty-plus" data-id="${productId}">+</button>
                `;
                footer.appendChild(control);
            } else {
                control.querySelector('.qty-value').textContent = item.quantity;
            }
        } else {
            const control = footer.querySelector('.quantity-control');
            if (control) control.remove();
            if (!footer.querySelector('.add-to-cart')) {
                const btn = document.createElement('button');
                btn.className = 'btn add-to-cart';
                btn.dataset.id = productId;
                btn.textContent = 'В корзину';
                footer.appendChild(btn);
            }
        }
    });
}

// ===== ОБРАБОТКА КЛИКОВ =====
document.addEventListener('click', function(e) {
    if (e.target.closest('.add-to-cart')) {
        e.preventDefault();
        e.stopPropagation();
        addToCart(parseInt(e.target.closest('.add-to-cart').dataset.id));
        return;
    }
    if (e.target.closest('.qty-plus')) {
        e.preventDefault();
        e.stopPropagation();
        increaseQuantity(parseInt(e.target.closest('.qty-plus').dataset.id));
        return;
    }
    if (e.target.closest('.qty-minus')) {
        e.preventDefault();
        e.stopPropagation();
        removeFromCart(parseInt(e.target.closest('.qty-minus').dataset.id));
        return;
    }
    const card = e.target.closest('.card');
    if (card && !e.target.closest('a') && !e.target.closest('button')) {
        const link = card.querySelector('a');
        if (link) window.location.href = link.href;
    }
});

// ===== СКРЫТИЕ КНОПКИ "ПОДРОБНЕЕ" =====
const hideStyle = document.createElement('style');
hideStyle.innerHTML = `.btn-details, a[href*="dish.html"].btn { display: none !important; }`;
document.head.appendChild(hideStyle);

// ===== АВТОРИЗАЦИЯ И ПРОФИЛЬ =====
function getToken() {
    return localStorage.getItem('confettiToken');
}

function setToken(token) {
    localStorage.setItem('confettiToken', token);
}

function clearToken() {
    localStorage.removeItem('confettiToken');
    localStorage.removeItem('confettiUser');
}

function getUser() {
    const user = localStorage.getItem('confettiUser');
    return user ? JSON.parse(user) : null;
}

function getStatusText(status) {
    const map = {
        'new': 'Новый',
        'preparing': 'Готовится',
        'courier': 'Передан курьеру',
        'delivering': 'Едет к вам',
        'delivered': 'Доставлен'
    };
    return map[status] || status;
}

function updateAuthNav() {
    const navItem = document.getElementById('auth-nav-item');
    if (!navItem) return;

    const user = getUser();
    if (user) {
        navItem.innerHTML = `<a href="profile.html">Профиль</a>`;
    } else {
        navItem.innerHTML = '<a href="auth.html">Войти</a>';
    }
}

function logout() {
    clearToken();
    updateAuthNav();
    showToast('Вы вышли из аккаунта', 'info');
    window.location.href = 'index.html';
}

async function loadProfile() {
    const loading = document.getElementById('profile-loading');
    const content = document.getElementById('profile-content');
    const notAuth = document.getElementById('profile-not-auth');

    if (!loading) return;

    const token = getToken();
    if (!token) {
        loading.classList.add('hidden');
        notAuth.classList.remove('hidden');
        return;
    }

    try {
        const res = await fetch('/api/me', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) {
            clearToken();
            loading.classList.add('hidden');
            notAuth.classList.remove('hidden');
            return;
        }

        const user = await res.json();
        localStorage.setItem('confettiUser', JSON.stringify(user));

        document.getElementById('profile-name').textContent = user.name;
        document.getElementById('profile-email').textContent = user.email;
        document.getElementById('profile-phone').textContent = user.phone || 'Не указан';
        document.getElementById('profile-date').textContent = new Date(user.created_at).toLocaleDateString('ru-RU');

        const ordersRes = await fetch('/api/orders', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const orders = await ordersRes.json();

        const ordersList = document.getElementById('orders-list');
        const noOrders = document.getElementById('no-orders');

        if (orders.length === 0) {
            noOrders.classList.remove('hidden');
        } else {
            ordersList.innerHTML = orders.map(order => {
                const isPickup = order.delivery_type === 'pickup';

                const statusOrder = isPickup
                    ? ['processing', 'preparing', 'ready', 'picked_up']
                    : ['processing', 'preparing', 'courier', 'delivering', 'delivered'];

                const currentIndex = statusOrder.indexOf(order.status);

                const statusLabels = {
                    'new': 'Обработка заказа',
                    'processing': 'Обработка заказа',
                    'preparing': 'Готовится',
                    'courier': 'Передан курьеру',
                    'delivering': 'Едет к вам',
                    'delivered': 'Доставлен',
                    'ready': 'Готов к выдаче',
                    'picked_up': 'Получен',
                    'cancelled': '❌ Отменён'
                };

                const statusIcons = {
                    'new': '⏳',
                    'processing': '⏳',
                    'preparing': '👨‍🍳',
                    'courier': '📦',
                    'delivering': '🛵',
                    'delivered': '✅',
                    'ready': '📦',
                    'picked_up': '✅',
                    'cancelled': '🚫'
                };

                const stepsHTML = statusOrder.map((step, idx) => {
                    let cls = '';
                    if (idx < currentIndex) cls = 'completed';
                    else if (idx === currentIndex) cls = 'active';
                    return `
                        <div class="status-step ${cls}">
                            <div class="step-circle">${statusIcons[step]}</div>
                            <div class="step-label">${statusLabels[step]}</div>
                        </div>
                    `;
                }).join('');

                if (order.status === 'cancelled') {
                    var changeBtn = '<p style="color:#d32f2f;font-weight:600;margin-top:10px;">🚫 Заказ отменён</p>';
                } else {
                    const nextStatus = currentIndex < statusOrder.length - 1 ? statusOrder[currentIndex + 1] : null;
                    var changeBtn = nextStatus ?
                        `<button class="btn-change-status" onclick="changeOrderStatus(${order.id}, '${nextStatus}'); event.stopPropagation();">
                            Следующий статус: ${statusLabels[nextStatus]}
                        </button>` :
                        '<p style="color:#4CAF50;font-weight:600;margin-top:10px;">✅ Заказ завершён</p>';
                }

                const orderDate = new Date(order.created_at + 'Z');
                const formattedDate = orderDate.toLocaleString('ru-RU', {
                    day: '2-digit', month: '2-digit', year: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                });

                return `
                    <div class="order-card">
                        <h3>Заказ №${order.id} от ${formattedDate}</h3>
                        <p><strong>Текущий статус:</strong> <span class="order-status status-${order.status}">${statusLabels[order.status]}</span></p>
                        
                        <div class="status-tracker">
                            <div class="status-steps">
                                ${stepsHTML}
                            </div>
                        </div>
                        
                        <p><strong>Тип:</strong> ${order.delivery_type === 'delivery' ? 'Доставка' : 'Самовывоз'}</p>
                        ${order.address ? `<p><strong>Адрес:</strong> ${order.address}</p>` : ''}
                        ${order.delivery_type === 'delivery' && order.delivery_time ? `<p><strong>Время доставки:</strong> ${order.delivery_time === 'asap' ? 'Как можно скорее' : order.delivery_time}</p>` : ''}
                        <p><strong>Сумма:</strong> ${order.total_sum.toLocaleString('ru-RU')} ₽</p>
                        
                        ${order.cancel_reason ? `<p style="color:#d32f2f;margin-top:10px;"><strong>Причина отмены:</strong> ${order.cancel_reason}</p>` : ''}
                        
                        <div class="order-actions">
                            ${changeBtn}
                            ${currentIndex === 0 && order.status !== 'cancelled' ?
                        `<button class="btn-cancel-order" onclick="cancelOrder(${order.id}); event.stopPropagation();">
                                    ❌ Отменить заказ
                                </button>`
                        : ''}
                        </div>
                    </div>
                `;
            }).join('');
        }

        loading.classList.add('hidden');
        content.classList.remove('hidden');

        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                logout();
            });
        }

    } catch (err) {
        showToast('Ошибка загрузки профиля', 'error');
    }
}

window.changeOrderStatus = async function(orderId, newStatus) {
    const token = getToken();
    if (!token) return;

    try {
        const res = await fetch(`/api/orders/${orderId}/status`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: newStatus })
        });

        if (res.ok) {
            showToast('Статус заказа обновлён', 'success');
            await loadProfile();
        } else {
            showToast('Ошибка изменения статуса', 'error');
        }
    } catch (err) {
        showToast('Ошибка сети', 'error');
    }
};

async function submitOrderToServer(orderData) {
    const token = getToken();
    if (!token) {
        showToast('Для оформления заказа нужно войти в аккаунт', 'error');
        window.location.href = 'auth.html';
        return false;
    }

    try {
        console.log('Отправляем заказ на сервер:', orderData);
        const res = await fetch('/api/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(orderData)
        });

        if (!res.ok) {
            console.log('Ответ сервера:', res.status);
            const data = await res.json();
            throw new Error(data.error || 'Ошибка оформления');
        }

        return true;
    } catch (err) {
        showToast('Ошибка: ' + err.message, 'error');
        return false;
    }
}


window.cancelOrder = async function(orderId) {
    const reason = await new Promise(resolve => {
        const overlay = document.createElement('div');

        overlay.style.cssText = `
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 10000;
            padding: 20px;
        `;

        const modal = document.createElement('div');
        modal.style.cssText = `
            background: white;
            padding: 25px;
            border-radius: 12px;
            width: 100%;
            max-width: 400px;
            box-shadow: 0 5px 25px rgba(0,0,0,0.2);
        `;

        const title = document.createElement('h3');
        title.textContent = 'Отмена заказа';
        title.style.marginBottom = '15px';

        const description = document.createElement('p');
        description.textContent = 'Укажите причину отмены заказа:';
        description.style.marginBottom = '12px';

        const textarea = document.createElement('textarea');
        textarea.placeholder = 'Причина отмены...';
        textarea.rows = 4;
        textarea.style.cssText = `
            width: 100%;
            padding: 10px;
            border: 1px solid #ccc;
            border-radius: 6px;
            resize: vertical;
            box-sizing: border-box;
            font: inherit;
        `;

        const buttons = document.createElement('div');
        buttons.style.cssText = `
            display: flex;
            justify-content: flex-end;
            gap: 10px;
            margin-top: 15px;
        `;

        const cancelButton = document.createElement('button');
        cancelButton.type = 'button';
        cancelButton.textContent = 'Назад';
        cancelButton.className = 'btn';

        const confirmButton = document.createElement('button');
        confirmButton.type = 'button';
        confirmButton.textContent = 'Отменить заказ';
        confirmButton.className = 'btn';

        function close(value) {
            overlay.remove();
            resolve(value);
        }

        cancelButton.addEventListener('click', () => close(null));

        confirmButton.addEventListener('click', () => {
            const value = textarea.value.trim();

            if (!value) {
                textarea.style.borderColor = 'red';
                textarea.placeholder = 'Сначала укажите причину';
                textarea.focus();
                return;
            }

            close(value);
        });

        overlay.addEventListener('click', event => {
            if (event.target === overlay) close(null);
        });

        buttons.append(cancelButton, confirmButton);
        modal.append(title, description, textarea, buttons);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        textarea.focus();
    });

    if (!reason) return;

    const token = getToken();
    if (!token) return;

    try {
        const res = await fetch(`/api/orders/${orderId}/cancel`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ cancel_reason: reason })
        });

        if (res.ok) {
            showToast('Заказ успешно отменён', 'success');
            await loadProfile();
        } else {
            const data = await res.json();
            showToast(data.error || 'Ошибка отмены заказа', 'error');
        }
    } catch (err) {
        showToast('Ошибка сети при отмене заказа', 'error');
    }
};


// ===== ЗАПУСК ПРИ ЗАГРУЗКЕ =====
document.addEventListener('DOMContentLoaded', async () => {
    updateCartCounter();
    updateAuthNav();

    if (document.getElementById('profile-content')) {
        loadProfile();
    }

    const grid = document.getElementById('cards-grid');
    if (grid) {
        const products = await fetchProducts();
        window.allProductsCache = products;

        renderCatalog(products);

        const searchInput = document.querySelector('#search-input');
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                renderCatalog(window.allProductsCache);
            });
        }

        document.querySelectorAll('.filter-btn, .category-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.filter-btn, .category-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');

                currentCategory = this.dataset.category || 'all';
                renderCatalog(window.allProductsCache);
            });
        });

        const sortSelect = document.getElementById('sort-select');
        if (sortSelect) {
            sortSelect.addEventListener('change', function() {
                currentSort = this.value || 'default';
                renderCatalog(window.allProductsCache);
            });
        }
    }

    const productDetail = document.getElementById('product-detail');
    if (productDetail) {
        const urlParams = new URLSearchParams(window.location.search);
        const productId = parseInt(urlParams.get('id'));
        if (productId) {
            const product = await fetchProduct(productId);
            if (product) {
                document.getElementById('product-image').src = product.image;
                document.getElementById('product-name').textContent = product.name;
                document.getElementById('product-description').textContent = product.description;
                document.getElementById('product-weight').textContent = product.weight || 'Не указан';
                document.getElementById('product-nutrition').textContent = product.nutrition || 'Не указано';
                document.getElementById('product-ingredients').textContent = product.ingredients || 'Не указаны';
                document.getElementById('product-price').textContent = `${product.price.toLocaleString('ru-RU')} ₽`;
                document.getElementById('add-to-cart-btn').dataset.id = product.id;
            }
        }
    }

    if (document.getElementById('checkout-items')) {
        await window.renderCheckoutTable();

        const zoneSelect = document.getElementById('delivery-zone');
        if (zoneSelect) {
            zoneSelect.addEventListener('change', async () => {
                await window.renderCheckoutTable();
            });
        }

        const checkoutForm2 = document.querySelector('.delivery-form');
        if (checkoutForm2) {
            checkoutForm2.addEventListener('submit', async function(e) {
                console.log('Форма заказа отправлена');
                e.preventDefault();
                clearErrors();

                if (!cart || cart.length === 0) {
                    showToast('Корзина пуста', 'error');
                    return;
                }

                const name = document.getElementById('name');
                const phone = document.getElementById('phone');
                const address = document.getElementById('address');
                const deliveryType = document.querySelector('input[name="delivery-type"]:checked').value;
                const deliveryTime = document.getElementById('time').value;

                if (name.value.trim().length < 2) {
                    showFieldError(name, 'Введите имя (минимум 2 символа)');
                    return;
                }

                const phoneRaw = phone.value.trim();
                const digits = phoneRaw.replace(/\D/g, '');
                const phoneOk = /^(\+7|8)?\s?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}$/.test(phoneRaw)
                    && (digits.length === 10 || digits.length === 11);
                console.log('Введённый телефон:', JSON.stringify(phoneRaw));
                console.log('Количество цифр:', digits.length);
                console.log('Результат проверки:', phoneOk);
                if (!phoneOk) {
                    showFieldError(phone, 'Введите телефон в формате +7 (999) 123-45-67');
                    return;
                }

                if (deliveryType === 'delivery' && address.value.trim().length < 10) {
                    showFieldError(address, 'Введите адрес доставки (минимум 10 символов)');
                    return;
                }

                const deliveryZone = document.getElementById('delivery-zone');
                const deliveryPrice = deliveryZone ? parseInt(deliveryZone.value) || 0 : 0;

                let zoneName = null;
                if (deliveryType === 'delivery') {
                    if (deliveryPrice === 200) zoneName = 'center';
                    else if (deliveryPrice === 400) zoneName = 'middle';
                    else if (deliveryPrice === 700) zoneName = 'outer';
                }

                const orderData = {
                    delivery_type: deliveryType,
                    address: deliveryType === 'delivery' ? address.value : null,
                    delivery_time: deliveryTime,
                    delivery_zone: zoneName,
                    delivery_price: deliveryType === 'delivery' ? deliveryPrice : 0,
                    items: cart.map(item => ({ product_id: item.id, quantity: item.quantity }))
                };

                const success = await submitOrderToServer(orderData);
                if (success) {
                    showToast('✅ Заказ успешно оформлен!', 'success');
                    cart = [];
                    saveCart();
                    window.location.href = 'profile.html';
                }
            });
        }
    }

    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            clearErrors();

            const email = document.getElementById('login-email');
            const password = document.getElementById('login-password');

            try {
                const res = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: email.value, password: password.value })
                });
                const data = await res.json();

                if (!res.ok) {
                    showToast(data.error || 'Неверный email или пароль', 'error');
                    return;
                }

                setToken(data.token);
                localStorage.setItem('confettiUser', JSON.stringify(data.user));
                showToast(`✓ Вы успешно вошли, ${data.user.name}!`, 'success');
                window.location.href = 'profile.html';
            } catch (err) {
                showToast('Ошибка сети. Проверьте подключение.', 'error');
            }
        });
    }

    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            clearErrors();

            const name = document.getElementById('reg-name');
            const email = document.getElementById('reg-email');
            const phone = document.getElementById('reg-phone');
            const password = document.getElementById('reg-password');

            let hasError = false;

            if (name.value.trim().length < 2) {
                showFieldError(name, 'Имя должно содержать минимум 2 символа');
                hasError = true;
            }

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email.value.trim())) {
                showFieldError(email, 'Введите корректный email');
                hasError = true;
            }
            const phoneRaw = phone.value.trim();
            const normalizedPhone = phoneRaw.replace(/[\s()-]/g, '');
            const digits = normalizedPhone.replace(/\D/g, '');

            const phoneOk = /^(\+7|7|8)?\d{10}$/.test(normalizedPhone);
            if (!phoneOk) {
                showFieldError(phone, 'Введите телефон в формате +7 (999) 123-45-67');
                hasError = true;
            }

            if (password.value.length < 6) {
                showFieldError(password, 'Пароль должен быть не менее 6 символов');
                hasError = true;
            }

            if (hasError) return;

            try {
                const res = await fetch('/api/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: name.value.trim(),
                        email: email.value.trim(),
                        phone: phone.value.trim(),
                        password: password.value
                    })
                });
                const data = await res.json();

                if (!res.ok) {
                    if (data.error && data.error.toLowerCase().includes('email')) {
                        showFieldError(email, data.error);
                    } else {
                        showToast(data.error || 'Ошибка регистрации', 'error');
                    }
                    return;
                }

                showToast('✓ Регистрация успешна! Теперь войдите.', 'success');
                document.querySelector('[data-tab="login"]').click();
                document.getElementById('login-email').value = email.value.trim();
            } catch (err) {
                showToast('Ошибка сети', 'error');
            }
        });
    }

    const feedbackForm = document.getElementById('feedback-form');
    if (feedbackForm) {
        feedbackForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            clearErrors();

            const token = getToken();
            if (!token) {
                showToast('Для отправки обращения нужно войти в аккаунт', 'error');
                window.location.href = 'auth.html';
                return;
            }

            const name = document.getElementById('fb-name');
            const email = document.getElementById('fb-email');
            const subject = document.getElementById('fb-subject');
            const message = document.getElementById('fb-message');

            let hasError = false;
            if (name.value.trim().length < 2) {
                showFieldError(name, 'Введите имя');
                hasError = true;
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email.value.trim())) {
                showFieldError(email, 'Введите корректный email');
                hasError = true;
            }
            if (message.value.trim().length < 10) {
                showFieldError(message, 'Сообщение должно содержать минимум 10 символов');
                hasError = true;
            }
            if (hasError) return;

            try {
                const res = await fetch('/api/feedback', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        name: name.value.trim(),
                        email: email.value.trim(),
                        subject: subject.value.trim(),
                        message: message.value.trim()
                    })
                });

                const data = await res.json();

                if (!res.ok) {
                    showToast(data.error || 'Ошибка отправки', 'error');
                    return;
                }

                showToast(`✅ Спасибо, ${name.value.trim()}! Ваше обращение отправлено. Мы ответим на ${email.value.trim()} в течение 24 часов.`, 'success');
                feedbackForm.reset();
            } catch (err) {
                showToast('Ошибка сети. Проверьте подключение.', 'error');
            }
        });
    }

    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            clearErrors();
            const tabName = this.dataset.tab;
            document.getElementById('login-form').classList.toggle('hidden', tabName !== 'login');
            document.getElementById('register-form').classList.toggle('hidden', tabName !== 'register');
        });
    });
});

