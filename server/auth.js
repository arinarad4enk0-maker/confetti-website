const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'default_secret_change_me';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

// Хеширование пароля
function hashPassword(password) {
    return bcrypt.hashSync(password, 10);
}

// Проверка пароля
function verifyPassword(password, hash) {
    return bcrypt.compareSync(password, hash);
}

// Создание JWT-токена
function createToken(userId) {
    return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Проверка JWT-токена (middleware для Express)
function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Не авторизован' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.userId = decoded.userId;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Неверный токен' });
    }
}

module.exports = { hashPassword, verifyPassword, createToken, authMiddleware };