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

// ===== ТАБЛИЦА ОФОРМЛЕНИЯ ЗАКАЗА =====
window.renderCheckoutTable = async function () {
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

    container.innerHTML = `
        <table class="order-table">
            <thead><tr><th>Товар</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>
            <tbody>${htmlRows}</tbody>
        </table>
    `;
    if (totalSumEl) totalSumEl.textContent = `${sum.toLocaleString('ru-RU')} ₽`;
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
document.addEventListener('click', function (e) {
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
        navItem.innerHTML = `
            <a href="profile.html">Профиль</a>
            <a href="#" id="logout-link" style="margin-left:10px; color:#FFCDD2;">Выйти</a>
        `;
        const logoutLink = document.getElementById('logout-link');
        if (logoutLink) {
            logoutLink.addEventListener('click', (e) => {
                e.preventDefault();
                logout();
            });
        }
    } else {
        navItem.innerHTML = '<a href="auth.html">Войти</a>';
    }
}

function logout() {
    clearToken();
    updateAuthNav();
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
                const statusOrder = ['new', 'preparing', 'courier', 'delivering', 'delivered'];
                const currentIndex = statusOrder.indexOf(order.status);
                const statusLabels = {
                    'new': 'Новый',
                    'preparing': 'Готовится',
                    'courier': 'Передан курьеру',
                    'delivering': 'Едет к вам',
                    'delivered': 'Доставлен'
                };
                const statusIcons = {
                    'new': '📝',
                    'preparing': '👨‍🍳',
                    'courier': '📦',
                    'delivering': '🛵',
                    'delivered': '✅'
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

                const nextStatus = currentIndex < statusOrder.length - 1 ? statusOrder[currentIndex + 1] : null;
                const changeBtn = nextStatus ?
                    `<button class="btn-change-status" onclick="changeOrderStatus(${order.id}, '${nextStatus}'); event.stopPropagation();">
                        Следующий статус: ${statusLabels[nextStatus]}
                    </button>` :
                    '<p style="color:#4CAF50;font-weight:600;margin-top:10px;">✅ Заказ завершён</p>';

                return `
                    <div class="order-card">
                        <h3>Заказ №${order.id} от ${new Date(order.created_at).toLocaleString('ru-RU')}</h3>
                        <p><strong>Текущий статус:</strong> <span class="order-status status-${order.status}">${statusLabels[order.status]}</span></p>
                        
                        <div class="status-tracker">
                            <div class="status-steps">
                                ${stepsHTML}
                            </div>
                        </div>
                        
                        <p><strong>Тип:</strong> ${order.delivery_type === 'delivery' ? 'Доставка' : 'Самовывоз'}</p>
                        ${order.address ? `<p><strong>Адрес:</strong> ${order.address}</p>` : ''}
                        ${order.delivery_time ? `<p><strong>Время:</strong> ${order.delivery_time}</p>` : ''}
                        <p><strong>Сумма:</strong> ${order.total_sum.toLocaleString('ru-RU')} ₽</p>
                        
                        ${changeBtn}
                    </div>
                `;
            }).join('');
        }

        loading.classList.add('hidden');
        content.classList.remove('hidden');
    } catch (err) {
        loading.textContent = 'Ошибка загрузки профиля';
    }
}

window.changeOrderStatus = async function (orderId, newStatus) {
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
            await loadProfile();
        } else {
            alert('Ошибка изменения статуса');
        }
    } catch (err) {
        alert('Ошибка сети');
    }
};

async function submitOrderToServer(orderData) {
    const token = getToken();
    if (!token) {
        alert('Для оформления заказа нужно войти в аккаунт');
        window.location.href = 'auth.html';
        return false;
    }

    try {
        const res = await fetch('/api/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(orderData)
        });

        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || 'Ошибка оформления');
        }

        return true;
    } catch (err) {
        alert('Ошибка: ' + err.message);
        return false;
    }
}

// ===== ЗАПУСК ПРИ ЗАГРУЗКЕ =====
document.addEventListener('DOMContentLoaded', async () => {
    updateCartCounter();
    updateAuthNav();

    // Загружаем профиль если мы на profile.html
    if (document.getElementById('profile-content')) {
        loadProfile();
    }

    const grid = document.getElementById('cards-grid');
    if (grid) {
        const products = await fetchProducts();
        grid.innerHTML = '';
        products.forEach(product => {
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

        // Фильтры и сортировка (упрощенно)
        const searchInput = document.querySelector('#search-input');
        if (searchInput) {
            searchInput.addEventListener('input', function () {
                const term = this.value.toLowerCase();
                document.querySelectorAll('.card').forEach(c => {
                    c.style.display = c.querySelector('h3').textContent.toLowerCase().includes(term) ? '' : 'none';
                });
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

        // Обработка формы оформления заказа
        const checkoutForm2 = document.querySelector('.delivery-form');
        if (checkoutForm2) {
            checkoutForm2.addEventListener('submit', async function (e) {
                e.preventDefault();

                if (!cart || cart.length === 0) {
                    alert('Корзина пуста');
                    return;
                }

                const name = this.querySelector('#name');
                const phone = this.querySelector('#phone');
                const address = this.querySelector('#address');
                const deliveryType = this.querySelector('input[name="delivery-type"]:checked').value;
                const deliveryTime = this.querySelector('#time').value;

                if (name.value.trim().length < 2) { alert('Введите имя'); return; }
                if (phone.value.trim().length < 5) { alert('Введите телефон'); return; }
                if (deliveryType === 'delivery' && address.value.trim().length < 10) {
                    alert('Введите адрес доставки');
                    return;
                }

                const orderData = {
                    delivery_type: deliveryType,
                    address: deliveryType === 'delivery' ? address.value : null,
                    delivery_time: deliveryTime,
                    items: cart.map(item => ({ product_id: item.id, quantity: item.quantity }))
                };

                const success = await submitOrderToServer(orderData);
                if (success) {
                    alert('✅ Заказ успешно оформлен!');
                    cart = [];
                    saveCart();
                    window.location.href = 'profile.html';
                }
            });
        }
    }

    // Обработка форм авторизации
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;

            try {
                const res = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });
                const data = await res.json();

                if (!res.ok) {
                    alert(data.error || 'Ошибка входа');
                    return;
                }

                setToken(data.token);
                localStorage.setItem('confettiUser', JSON.stringify(data.user));
                alert('✓ Вы успешно вошли!');
                window.location.href = 'profile.html';
            } catch (err) {
                alert('Ошибка сети. Проверьте подключение.');
            }
        });
    }

    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            const name = document.getElementById('reg-name').value;
            const email = document.getElementById('reg-email').value;
            const phone = document.getElementById('reg-phone').value;
            const password = document.getElementById('reg-password').value;

            try {
                const res = await fetch('/api/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, email, phone, password })
                });
                const data = await res.json();

                if (!res.ok) {
                    alert(data.error || 'Ошибка регистрации');
                    return;
                }

                alert('✓ Регистрация успешна! Теперь войдите.');
                document.querySelector('[data-tab="login"]').click();
                document.getElementById('login-email').value = email;
            } catch (err) {
                alert('Ошибка сети');
            }
        });
    }

    // Переключение вкладок вход/регистрация
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            const tabName = this.dataset.tab;
            document.getElementById('login-form').classList.toggle('hidden', tabName !== 'login');
            document.getElementById('register-form').classList.toggle('hidden', tabName !== 'register');
        });
    });
});