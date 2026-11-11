// Получение товаров с сервера
async function fetchProducts() {
    try {
        const response = await fetch('/api/products');
        if (!response.ok) {
            throw new Error('Ошибка загрузки товаров');
        }
        const products = await response.json();
        return products;
    } catch (error) {
        console.error('Ошибка:', error);
        return [];
    }
}

// Получение одного товара
async function fetchProduct(id) {
    try {
        const response = await fetch(`/api/products/${id}`);
        if (!response.ok) {
            throw new Error('Товар не найден');
        }
        const product = await response.json();
        return product;
    } catch (error) {
        console.error('Ошибка:', error);
        return null;
    }
}

// Экспорт функций
window.fetchProducts = fetchProducts;
window.fetchProduct = fetchProduct;