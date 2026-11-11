FROM node:20-alpine

WORKDIR /app

# Копируем и устанавливаем зависимости
COPY server/package*.json ./server/
RUN cd server && npm install --production

# Копируем весь проект
COPY . .

# Переменные окружения
ENV PORT=3000
ENV DATABASE_PATH=./confetti.db
ENV JWT_SECRET=render_default_secret_change_this
ENV JWT_EXPIRES_IN=24h

# Инициализация БД
RUN cd server && node init.js

EXPOSE 3000

CMD ["node", "server/index.js"]