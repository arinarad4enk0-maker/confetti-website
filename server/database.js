const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const DB_PATH = process.env.DATABASE_PATH || './confetti.db';

let db;

async function initDatabase() {
    const SQL = await initSqlJs();

    // Загружаем существующую БД или создаём новую
    try {
        if (fs.existsSync(path.resolve(__dirname, DB_PATH))) {
            const fileBuffer = fs.readFileSync(path.resolve(__dirname, DB_PATH));
            db = new SQL.Database(fileBuffer);
            console.log('✅ База данных загружена');
        } else {
            db = new SQL.Database();
            console.log('🔄 Создаётся новая база данных...');
        }
    } catch (err) {
        console.error('Ошибка загрузки БД:', err);
        db = new SQL.Database();
    }

    // Создаём таблицы если их нет
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            phone TEXT,
            password_hash TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    // Таблица обращений
    db.run(`
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            status TEXT DEFAULT 'new',
            delivery_type TEXT NOT NULL,
            address TEXT,
            delivery_time TEXT,
            delivery_zone TEXT,
            delivery_price REAL DEFAULT 0,
            cancel_reason TEXT,
            total_sum REAL NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            price REAL NOT NULL,
            category TEXT NOT NULL,
            image TEXT NOT NULL,
            weight TEXT,
            nutrition TEXT,
            ingredients TEXT
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            status TEXT DEFAULT 'new',
            delivery_type TEXT NOT NULL,
            address TEXT,
            delivery_time TEXT,
            total_sum REAL NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            price REAL NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id) REFERENCES products(id)
        )
    `);
    // Миграции: добавляем поля, если их нет в старой базе
    try { db.run(`ALTER TABLE orders ADD COLUMN delivery_zone TEXT`); } catch (e) { }
    try { db.run(`ALTER TABLE orders ADD COLUMN delivery_price REAL DEFAULT 0`); } catch (e) { }
    try { db.run(`ALTER TABLE orders ADD COLUMN cancel_reason TEXT`); } catch (e) { }

    // Сохраняем БД на диск
    saveDatabase();
    console.log('✅ Таблицы созданы');
}

function saveDatabase() {
    if (db) {
        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(path.resolve(__dirname, DB_PATH), buffer);
    }
}

// Авто-сохранение при закрытии процесса
process.on('exit', saveDatabase);
process.on('SIGINT', () => {
    saveDatabase();
    process.exit();
});

module.exports = { initDatabase, getDb: () => db };