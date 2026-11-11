const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { initDatabase, getDb } = require('./database');
const { hashPassword, verifyPassword, createToken, authMiddleware } = require('./auth');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Раздаём статические файлы фронтенда
app.use(express.static(path.join(__dirname, '..')));

// Инициализация БД перед запуском сервера
initDatabase().then(() => {
    console.log(' Сервер готов к запуску');

    app.listen(PORT, () => {
        console.log(`✅ Сервер запущен: http://localhost:${PORT}`);
        console.log(`📚 API: http://localhost:${PORT}/api`);
    });
});

// ===== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ДЛЯ РАБОТЫ С SQL.JS =====

function queryOne(sql, params = []) {
    const db = getDb();
    const stmt = db.prepare(sql);
    stmt.bind(params);

    if (stmt.step()) {
        const result = stmt.getAsObject();
        stmt.free();
        return result;
    }
    stmt.free();
    return null;
}

function queryAll(sql, params = []) {
    const db = getDb();
    const stmt = db.prepare(sql);
    stmt.bind(params);

    const results = [];
    while (stmt.step()) {
        results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
}

function runQuery(sql, params = []) {
    const db = getDb();
    db.run(sql, params);

    // Получаем последний вставленный ID
    const result = db.exec('SELECT last_insert_rowid()');
    const lastId = result[0]?.values[0]?.[0] || 0;

    return { lastInsertRowid: lastId };
}

function saveDatabase() {
    const db = getDb();
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(path.resolve(__dirname, './confetti.db'), buffer);
}

// ===== ЭНДПОИНТЫ =====

app.get('/api', (req, res) => {
    res.json({ message: 'Конфетти API работает' });
});

// --- Товары ---
app.get('/api/products', (req, res) => {
    const products = queryAll('SELECT * FROM products');
    res.json(products);
});

app.get('/api/products/:id', (req, res) => {
    const product = queryOne('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (!product) {
        return res.status(404).json({ error: 'Товар не найден' });
    }
    res.json(product);
});

// --- Регистрация ---
app.post('/api/register', (req, res) => {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ error: 'Заполните все обязательные поля' });
    }

    const existing = queryOne('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
        return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
    }

    const passwordHash = hashPassword(password);
    const result = runQuery(
        'INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)',
        [name, email, phone || null, passwordHash]
    );

    saveDatabase();

    const user = queryOne('SELECT id, name, email, phone, created_at FROM users WHERE id = ?', [result.lastInsertRowid]);

    res.status(201).json(user);
});

// --- Вход ---
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Введите email и пароль' });
    }

    const user = queryOne('SELECT * FROM users WHERE email = ?', [email]);

    if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    const token = createToken(user.id);

    res.json({
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone
        }
    });
});

// --- Текущий пользователь ---
app.get('/api/me', authMiddleware, (req, res) => {
    const user = queryOne(
        'SELECT id, name, email, phone, created_at FROM users WHERE id = ?',
        [req.userId]
    );

    if (!user) {
        return res.status(404).json({ error: 'Пользователь не найден' });
    }

    res.json(user);
});

// --- Создание заказа ---
app.post('/api/orders', authMiddleware, (req, res) => {
    const { delivery_type, address, delivery_time, items } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Корзина пуста' });
    }

    let totalSum = 0;
    const orderItems = [];

    for (const item of items) {
        const product = queryOne('SELECT * FROM products WHERE id = ?', [item.product_id]);
        if (!product) {
            return res.status(404).json({ error: `Товар ${item.product_id} не найден` });
        }
        const itemTotal = product.price * item.quantity;
        totalSum += itemTotal;
        orderItems.push({ product, quantity: item.quantity, itemTotal });
    }

    const result = runQuery(
        `INSERT INTO orders (user_id, delivery_type, address, delivery_time, total_sum, status)
         VALUES (?, ?, ?, ?, ?, 'new')`,
        [req.userId, delivery_type || 'delivery', address || null, delivery_time || null, totalSum]
    );

    const orderId = result.lastInsertRowid;

    for (const { product, quantity } of orderItems) {
        runQuery(
            'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
            [orderId, product.id, quantity, product.price]
        );
    }

    saveDatabase();

    const order = queryOne('SELECT * FROM orders WHERE id = ?', [orderId]);
    res.status(201).json(order);
});

// --- Мои заказы ---
app.get('/api/orders', authMiddleware, (req, res) => {
    const orders = queryAll(
        'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
        [req.userId]
    );
    res.json(orders);
});

// --- Детали заказа ---
app.get('/api/orders/:id', authMiddleware, (req, res) => {
    const order = queryOne(
        'SELECT * FROM orders WHERE id = ? AND user_id = ?',
        [parseInt(req.params.id), req.userId]
    );

    if (!order) {
        return res.status(404).json({ error: 'Заказ не найден' });
    }

    const items = queryAll(
        `SELECT oi.*, p.name as product_name, p.image 
         FROM order_items oi 
         JOIN products p ON oi.product_id = p.id 
         WHERE oi.order_id = ?`,
        [order.id]
    );

    res.json({ ...order, items });
});

// --- Смена статуса заказа ---
app.patch('/api/orders/:id/status', authMiddleware, (req, res) => {
    const { status } = req.body;
    const validStatuses = ['new', 'preparing', 'courier', 'delivering', 'delivered'];

    if (!validStatuses.includes(status)) {
        console.log('❌ Неверный статус:', status);
        return res.status(400).json({ error: 'Неверный статус' });
    }

    try {
        const orderId = parseInt(req.params.id);
        const userId = req.userId;

        const db = getDb();
        db.run(
            'UPDATE orders SET status = ? WHERE id = ? AND user_id = ?',
            [status, orderId, userId]
        );

        // Сохраняем БД на диск
        saveDatabase();

        console.log(`✅ Статус заказа ${orderId} изменён на: ${status}`);
        res.json({ success: true, status });
    } catch (err) {
        console.error('❌ Ошибка смены статуса:', err);
        res.status(500).json({ error: 'Внутренняя ошибка сервера: ' + err.message });
    }
});