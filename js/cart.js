// ===== КОРЗИНА (Единственное место объявления переменной cart) =====
let cart = JSON.parse(localStorage.getItem('confettiCart')) || [];

function saveCart() {
    localStorage.setItem('confettiCart', JSON.stringify(cart));
    updateCartCounter();

    // Если мы на странице оформления заказа, обновляем таблицу
    if (document.getElementById('checkout-items')) {
        window.renderCheckoutTable();
    }
    // Если мы в каталоге, обновляем кнопки
    if (document.querySelector('.card')) {
        updateAllCartButtons();
    }
}

function updateCartCounter() {
    const counter = document.querySelector('.cart-counter');
    if (counter) {
        const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
        counter.textContent = totalItems;
    }
}

function addToCart(productId) {
    const existingItem = cart.find(item => item.id === productId);
    if (existingItem) {
        existingItem.quantity++;
    } else {
        cart.push({ id: productId, quantity: 1 });
    }
    saveCart();

    const notif = document.createElement('div');
    notif.textContent = '✓ Добавлено в корзину';
    notif.style.cssText = 'position:fixed;top:20px;right:20px;background:#4CAF50;color:white;padding:15px 25px;border-radius:8px;z-index:9999;';
    document.body.appendChild(notif);
    setTimeout(() => notif.remove(), 1500);
}

function removeFromCart(productId) {
    const itemIndex = cart.findIndex(i => i.id === productId);
    if (itemIndex !== -1) {
        if (cart[itemIndex].quantity > 1) {
            cart[itemIndex].quantity--;
        } else {
            cart.splice(itemIndex, 1);
        }
        saveCart();
    }
}

function increaseQuantity(productId) {
    const item = cart.find(i => i.id === productId);
    if (item) {
        item.quantity++;
        saveCart();
    }
}

function clearCart() {
    cart = [];
    saveCart();
}

// Экспорт в глобальную область для HTML onclick и script.js
window.cart = cart;
window.saveCart = saveCart;
window.updateCartCounter = updateCartCounter;
window.addToCart = addToCart;
window.removeFromCart = removeFromCart;
window.increaseQuantity = increaseQuantity;
window.clearCart = clearCart;