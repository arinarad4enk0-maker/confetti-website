
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

require('dotenv').config();

const { initDatabase, getDb } = require('./database');
const {
    hashPassword,
    verifyPassword,
    createToken,
    authMiddleware
} = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;

// ===== НАСТРОЙКИ СЕРВЕРА =====

app.use(cors());
app.use(express.json({ limit: '100kb' }));




// ===== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ =====

// Получение одной записи из базы
function queryOne(sql, params = []) {
    const db = getDb();
    const stmt = db.prepare(sql);

    try {
        stmt.bind(params);

        if (stmt.step()) {
            return stmt.getAsObject();
        }

        return null;
    } finally {
        stmt.free();
    }
}

// Получение нескольких записей
function queryAll(sql, params = []) {
    const db = getDb();
    const stmt = db.prepare(sql);

    try {
        stmt.bind(params);

        const results = [];

        while (stmt.step()) {
            results.push(stmt.getAsObject());
        }

        return results;
    } finally {
        stmt.free();
    }
}

// Выполнение запроса с получением ID новой записи
function runQuery(sql, params = []) {
    const db = getDb();

    db.run(sql, params);

    const result = db.exec('SELECT last_insert_rowid() AS id');
    const lastId = result[0]?.values[0]?.[0] || 0;

    return { lastInsertRowid: lastId };
}

// Сохранение базы данных sql.js на диск
function saveDatabase() {
    const db = getDb();
    const data = db.export();
    const buffer = Buffer.from(data);

    const databasePath = path.resolve(__dirname, 'confetti.db');

    fs.writeFileSync(databasePath, buffer);
}

// Проверка идентификатора
function parseId(value) {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return null;
    }

    return id;
}

// Проверка электронной почты
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Общая обработка ошибок сервера
function handleError(res, error, message = 'Внутренняя ошибка сервера') {
    console.error('Ошибка:', error);
    return res.status(500).json({ error: message });
}

// ===== API =====

// Проверка работы сервера
app.get('/api', (req, res) => {
    res.json({
        message: 'Конфетти API работает'
    });
});

// ===== ТОВАРЫ =====

// Получить весь каталог
app.get('/api/products', (req, res) => {
    try {
        const products = queryAll('SELECT * FROM products');
        res.json(products);
    } catch (error) {
        handleError(res, error, 'Не удалось загрузить каталог');
    }
});

// Получить один товар
app.get('/api/products/:id', (req, res) => {
    try {
        const id = parseId(req.params.id);

        if (!id) {
            return res.status(400).json({
                error: 'Некорректный идентификатор товара'
            });
        }

        const product = queryOne(
            'SELECT * FROM products WHERE id = ?',
            [id]
        );

        if (!product) {
            return res.status(404).json({
                error: 'Товар не найден'
            });
        }

        res.json(product);
    } catch (error) {
        handleError(res, error, 'Не удалось получить товар');
    }
});

// ===== РЕГИСТРАЦИЯ =====

app.post('/api/register', (req, res) => {
    try {
        const { name, email, phone, password } = req.body || {};

        const cleanName = typeof name === 'string' ? name.trim() : '';
        const cleanEmail = typeof email === 'string'
            ? email.trim().toLowerCase()
            : '';

        if (!cleanName || !cleanEmail || !password) {
            return res.status(400).json({
                error: 'Заполните все обязательные поля'
            });
        }

        if (cleanName.length < 2) {
            return res.status(400).json({
                error: 'Имя должно содержать минимум 2 символа'
            });
        }

        if (!isValidEmail(cleanEmail)) {
            return res.status(400).json({
                error: 'Введите корректный email'
            });
        }

        if (typeof password !== 'string' || password.length < 6) {
            return res.status(400).json({
                error: 'Пароль должен содержать минимум 6 символов'
            });
        }

        const existing = queryOne(
            'SELECT id FROM users WHERE email = ?',
            [cleanEmail]
        );

        if (existing) {
            return res.status(400).json({
                error: 'Пользователь с таким email уже существует'
            });
        }

        const passwordHash = hashPassword(password);

        const result = runQuery(
            `INSERT INTO users (name, email, phone, password_hash)
             VALUES (?, ?, ?, ?)`,
            [
                cleanName,
                cleanEmail,
                typeof phone === 'string' ? phone.trim() || null : null,
                passwordHash
            ]
        );

        saveDatabase();

        const user = queryOne(
            `SELECT id, name, email, phone, created_at
             FROM users
             WHERE id = ?`,
            [result.lastInsertRowid]
        );

        res.status(201).json(user);

    } catch (error) {
        handleError(res, error, 'Не удалось зарегистрировать пользователя');
    }
});

// ===== ВХОД =====

app.post('/api/login', (req, res) => {
    try {
        const { email, password } = req.body || {};

        const cleanEmail = typeof email === 'string'
            ? email.trim().toLowerCase()
            : '';

        if (!cleanEmail || !password) {
            return res.status(400).json({
                error: 'Введите email и пароль'
            });
        }

        const user = queryOne(
            'SELECT * FROM users WHERE email = ?',
            [cleanEmail]
        );

        if (!user || !verifyPassword(password, user.password_hash)) {
            return res.status(401).json({
                error: 'Неверный email или пароль'
            });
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

    } catch (error) {
        handleError(res, error, 'Не удалось выполнить вход');
    }
});

// ===== ТЕКУЩИЙ ПОЛЬЗОВАТЕЛЬ =====

app.get('/api/me', authMiddleware, (req, res) => {
    try {
        const user = queryOne(
            `SELECT id, name, email, phone, created_at
             FROM users
             WHERE id = ?`,
            [req.userId]
        );

        if (!user) {
            return res.status(404).json({
                error: 'Пользователь не найден'
            });
        }

        res.json(user);

    } catch (error) {
        handleError(res, error, 'Не удалось получить данные пользователя');
    }
});

// ===== СОЗДАНИЕ ЗАКАЗА =====

app.post('/api/orders', authMiddleware, (req, res) => {
    const db = getDb();

    try {
        const {
            delivery_type,
            address,
            delivery_time,
            delivery_price,
            items
        } = req.body || {};

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                error: 'Корзина пуста'
            });
        }

        if (items.length > 50) {
            return res.status(400).json({
                error: 'Слишком много позиций в заказе'
            });
        }

        if (
            delivery_type !== undefined &&
            !['delivery', 'pickup'].includes(delivery_type)
        ) {
            return res.status(400).json({
                error: 'Некорректный способ получения заказа'
            });
        }

        const orderType = delivery_type || 'delivery';

        if (orderType === 'delivery') {
            if (typeof address !== 'string' || address.trim().length < 10) {
                return res.status(400).json({
                    error: 'Укажите корректный адрес доставки'
                });
            }
        }

        if (
            typeof delivery_time !== 'string' ||
            !delivery_time.trim()
        ) {
            return res.status(400).json({
                error: 'Выберите время получения заказа'
            });
        }

        const deliveryCost = delivery_price === undefined
            ? 0
            : Number(delivery_price);

        if (!Number.isFinite(deliveryCost) || deliveryCost < 0) {
            return res.status(400).json({
                error: 'Некорректная стоимость доставки'
            });
        }

        let totalSum = 0;
        const orderItems = [];

        for (const item of items) {
            if (!item || typeof item !== 'object') {
                return res.status(400).json({
                    error: 'Некорректные данные товара в корзине'
                });
            }

            const productId = parseId(item.product_id);
            const quantity = Number(item.quantity);

            if (
                !productId ||
                !Number.isSafeInteger(quantity) ||
                quantity < 1 ||
                quantity > 100
            ) {
                return res.status(400).json({
                    error: 'Проверьте товары и их количество'
                });
            }

            const product = queryOne(
                'SELECT * FROM products WHERE id = ?',
                [productId]
            );

            if (!product) {
                return res.status(404).json({
                    error: `Товар с ID ${productId} не найден`
                });
            }

            const price = Number(product.price);

            if (!Number.isFinite(price) || price < 0) {
                return res.status(500).json({
                    error: 'Некорректная цена товара в базе данных'
                });
            }

            const itemTotal = price * quantity;

            totalSum += itemTotal;

            orderItems.push({
                product,
                quantity
            });
        }

        const totalWithDelivery = totalSum + deliveryCost;

        // Сохраняем заказ и его состав одной транзакцией
        db.run('BEGIN TRANSACTION');

        try {
            const result = runQuery(
                `INSERT INTO orders
                 (user_id, delivery_type, address, delivery_time,
                  delivery_price, total_sum, status)
                 VALUES (?, ?, ?, ?, ?, ?, 'new')`,
                [
                    req.userId,
                    orderType,
                    orderType === 'delivery' ? address.trim() : null,
                    delivery_time.trim(),
                    deliveryCost,
                    totalWithDelivery
                ]
            );

            const orderId = result.lastInsertRowid;

            for (const item of orderItems) {
                runQuery(
                    `INSERT INTO order_items
                     (order_id, product_id, quantity, price)
                     VALUES (?, ?, ?, ?)`,
                    [
                        orderId,
                        item.product.id,
                        item.quantity,
                        item.product.price
                    ]
                );
            }

            db.run('COMMIT');

            saveDatabase();

            const order = queryOne(
                'SELECT * FROM orders WHERE id = ?',
                [orderId]
            );

            res.status(201).json(order);

        } catch (error) {
            db.run('ROLLBACK');
            throw error;
        }

    } catch (error) {
        handleError(res, error, 'Не удалось оформить заказ');
    }
});

// ===== ОТМЕНА ЗАКАЗА =====

app.patch('/api/orders/:id/cancel', authMiddleware, (req, res) => {
    try {
        const { cancel_reason } = req.body || {};

        if (
            typeof cancel_reason !== 'string' ||
            cancel_reason.trim().length < 3
        ) {
            return res.status(400).json({
                error: 'Укажите причину отмены (минимум 3 символа)'
            });
        }

        const orderId = parseId(req.params.id);

        if (!orderId) {
            return res.status(400).json({
                error: 'Некорректный номер заказа'
            });
        }

        const userId = req.userId;

        const order = queryOne(
            'SELECT * FROM orders WHERE id = ? AND user_id = ?',
            [orderId, userId]
        );

        if (!order) {
            return res.status(404).json({
                error: 'Заказ не найден'
            });
        }

        if (order.status !== 'new' && order.status !== 'processing') {
            return res.status(400).json({
                error: 'Нельзя отменить заказ на текущем этапе'
            });
        }

        const db = getDb();

        db.run(
            `UPDATE orders
             SET status = ?, cancel_reason = ?
             WHERE id = ? AND user_id = ?`,
            ['cancelled', cancel_reason.trim(), orderId, userId]
        );

        saveDatabase();

        console.log(`Заказ ${orderId} отменён`);

        res.json({
            success: true,
            status: 'cancelled'
        });

    } catch (error) {
        handleError(res, error, 'Не удалось отменить заказ');
    }
});

// ===== МОИ ЗАКАЗЫ =====

app.get('/api/orders', authMiddleware, (req, res) => {
    try {
        const orders = queryAll(
            `SELECT * FROM orders
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [req.userId]
        );

        res.json(orders);

    } catch (error) {
        handleError(res, error, 'Не удалось загрузить заказы');
    }
});

// ===== ДЕТАЛИ ЗАКАЗА =====

app.get('/api/orders/:id', authMiddleware, (req, res) => {
    try {
        const orderId = parseId(req.params.id);

        if (!orderId) {
            return res.status(400).json({
                error: 'Некорректный номер заказа'
            });
        }

        const order = queryOne(
            'SELECT * FROM orders WHERE id = ? AND user_id = ?',
            [orderId, req.userId]
        );

        if (!order) {
            return res.status(404).json({
                error: 'Заказ не найден'
            });
        }

        const items = queryAll(
            `SELECT oi.*, p.name AS product_name, p.image
             FROM order_items oi
             JOIN products p ON oi.product_id = p.id
             WHERE oi.order_id = ?`,
            [order.id]
        );

        res.json({
            ...order,
            items
        });

    } catch (error) {
        handleError(res, error, 'Не удалось получить детали заказа');
    }
});

// ===== СМЕНА СТАТУСА ЗАКАЗА =====

// Функция сохранена для демонстрации работы проекта.
// Пользователь может менять статус только своего заказа.

app.patch('/api/orders/:id/status', authMiddleware, (req, res) => {
    try {
        const { status } = req.body || {};

        const validStatuses = [
            'new',
            'processing',
            'preparing',
            'courier',
            'delivering',
            'delivered',
            'ready',
            'picked_up',
            'cancelled'
        ];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                error: 'Неверный статус заказа'
            });
        }

        const orderId = parseId(req.params.id);

        if (!orderId) {
            return res.status(400).json({
                error: 'Некорректный номер заказа'
            });
        }

        const order = queryOne(
            'SELECT id FROM orders WHERE id = ? AND user_id = ?',
            [orderId, req.userId]
        );

        if (!order) {
            return res.status(404).json({
                error: 'Заказ не найден'
            });
        }

        const db = getDb();

        db.run(
            'UPDATE orders SET status = ? WHERE id = ? AND user_id = ?',
            [status, orderId, req.userId]
        );

        saveDatabase();

        console.log(`Статус заказа ${orderId} изменён на: ${status}`);

        res.json({
            success: true,
            status
        });

    } catch (error) {
        handleError(res, error, 'Не удалось изменить статус заказа');
    }
});

// ===== ОБРАТНАЯ СВЯЗЬ =====

// Отправить обращение
app.post('/api/feedback', authMiddleware, (req, res) => {
    try {
        const { name, email, subject, message } = req.body || {};

        const cleanName = typeof name === 'string' ? name.trim() : '';
        const cleanEmail = typeof email === 'string'
            ? email.trim().toLowerCase()
            : '';
        const cleanMessage = typeof message === 'string'
            ? message.trim()
            : '';

        if (!cleanName || !cleanEmail || !cleanMessage) {
            return res.status(400).json({
                error: 'Заполните обязательные поля'
            });
        }

        if (cleanName.length < 2) {
            return res.status(400).json({
                error: 'Имя должно содержать минимум 2 символа'
            });
        }

        if (!isValidEmail(cleanEmail)) {
            return res.status(400).json({
                error: 'Введите корректный email'
            });
        }

        if (cleanMessage.length < 10 || cleanMessage.length > 5000) {
            return res.status(400).json({
                error: 'Сообщение должно содержать от 10 до 5000 символов'
            });
        }

        const result = runQuery(
            `INSERT INTO feedback
             (user_id, name, email, subject, message, status)
             VALUES (?, ?, ?, ?, ?, 'new')`,
            [
                req.userId,
                cleanName,
                cleanEmail,
                typeof subject === 'string' ? subject.trim() : '',
                cleanMessage
            ]
        );

        saveDatabase();

        res.status(201).json({
            id: result.lastInsertRowid,
            message: 'Обращение успешно отправлено'
        });

    } catch (error) {
        handleError(res, error, 'Не удалось отправить обращение');
    }
});

// Получить обращения пользователя
app.get('/api/feedback', authMiddleware, (req, res) => {
    try {
        const feedbacks = queryAll(
            `SELECT * FROM feedback
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [req.userId]
        );

        res.json(feedbacks);

    } catch (error) {
        handleError(res, error, 'Не удалось загрузить обращения');
    }
});

// ===== СТАТИЧЕСКИЕ ФАЙЛЫ САЙТА =====

// Не разрешаем открывать исходники сервера через браузер
app.use((req, res, next) => {
    const blockedPaths = [
        '/server',
        '/.git',
        '/Dockerfile',
        '/.env',
        '/README.md'
    ];

    if (
        blockedPaths.some(
            item => req.path === item || req.path.startsWith(item + '/')
        )
    ) {
        return res.status(404).send('Страница не найдена');
    }

    next();
});

app.use(express.static(path.resolve(__dirname, '..'), {
    dotfiles: 'deny',
    index: 'index.html'
}));

// ===== ОБРАБОТКА НЕСУЩЕСТВУЮЩИХ МАРШРУТОВ =====

app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'API-маршрут не найден'
    });
});

app.use((req, res) => {
    res.status(404).send('Страница не найдена');
});

// ===== ОБРАБОТКА ОШИБОК =====

app.use((err, req, res, next) => {
    console.error('Ошибка приложения:', err);

    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            error: 'Некорректный формат JSON'
        });
    }

    res.status(500).json({
        error: 'Внутренняя ошибка сервера'
    });
});

// ===== ЗАПУСК СЕРВЕРА =====

async function startServer() {
    try {
        await initDatabase();

        console.log('База данных успешно подключена');
        console.log('Сервер готов к запуску');

        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Сервер запущен: http://localhost:${PORT}`);
            console.log(`API: http://localhost:${PORT}/api`);
        });

    } catch (error) {
        console.error('Не удалось запустить сервер:', error);
        process.exitCode = 1;
    }
}

startServer();

module.exports = app;
