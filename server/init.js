const { initDatabase, getDb } = require('./database');
const { hashPassword } = require('./auth');

async function initData() {
    await initDatabase();

    console.log('🔄 Заполнение базы данных...');

    // Проверяем, есть ли уже товары
    const existingProducts = getDb().exec('SELECT COUNT(*) FROM products');
    if (existingProducts[0]?.values[0]?.[0] > 0) {
        console.log('✅ База уже заполнена');
        return;
    }

    // Тестовый пользователь
    const existingUser = getDb().exec("SELECT COUNT(*) FROM users WHERE email = 'test@confetti.ru'");
    if (existingUser[0]?.values[0]?.[0] === 0) {
        getDb().run(
            'INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)',
            ['Тестовый пользователь', 'test@confetti.ru', '+7 (999) 123-45-67', hashPassword('test123')]
        );
        console.log('✅ Создан тестовый пользователь: test@confetti.ru / test123');
    }

    // 14 товаров
    const products = [
        { name: 'Торт "Красный бархат"', description: 'Нежные коржи с воздушным кремом', price: 1200, category: 'cakes', image: 'img/cake-red-velvet.jpg', weight: '1 кг', nutrition: '350 ккал/100г', ingredients: 'Мука, сахар, яйца, сливки, какао' },
        { name: 'Макаруны (6 шт)', description: 'Французское миндальное печенье', price: 450, category: 'pastries', image: 'img/macarons.jpg', weight: '180 г', nutrition: '420 ккал/100г', ingredients: 'Миндальная мука, сахар, яичный белок' },
        { name: 'Чизкейк "Нью-Йорк"', description: 'Классический сливочный десерт', price: 890, category: 'cakes', image: 'img/cheesecake.jpg', weight: '800 г', nutrition: '320 ккал/100г', ingredients: 'Сливочный сыр, сахар, яйца' },
        { name: 'Эклеры (4 шт)', description: 'Заварные пирожные с кремом', price: 380, category: 'pastries', image: 'img/eclairs.jpg', weight: '320 г', nutrition: '290 ккал/100г', ingredients: 'Заварное тесто, крем патисьер' },
        { name: 'Тирамису', description: 'Итальянский десерт с маскарпоне', price: 520, category: 'pastries', image: 'img/tiramisu.jpg', weight: '250 г', nutrition: '380 ккал/100г', ingredients: 'Маскарпоне, савоярди, кофе' },
        { name: 'Трюфели (9 шт)', description: 'Шоколадные конфеты ручной работы', price: 650, category: 'candies', image: 'img/truffles.jpg', weight: '180 г', nutrition: '520 ккал/100г', ingredients: 'Тёмный шоколад, сливки' },
        { name: 'Круассан с миндалем', description: 'Слоеная выпечка с миндальной начинкой', price: 220, category: 'pastries', image: 'img/croissant.jpg', weight: '120 г', nutrition: '380 ккал/100г', ingredients: 'Слоёное тесто, миндальный крем' },
        { name: 'Пончики (3 шт)', description: 'Воздушные пончики с разноцветной глазурью', price: 350, category: 'pastries', image: 'img/donuts.jpg', weight: '240 г', nutrition: '410 ккал/100г', ingredients: 'Мука, дрожжи, сахар' },
        { name: 'Торт "Медовик"', description: 'Классический медовый торт', price: 980, category: 'cakes', image: 'img/cake-medovik.jpg', weight: '1.2 кг', nutrition: '380 ккал/100г', ingredients: 'Мёд, мука, сметана' },
        { name: 'Зефир ванильный (200г)', description: 'Воздушный зефир', price: 280, category: 'candies', image: 'img/zephyr.jpg', weight: '200 г', nutrition: '310 ккал/100г', ingredients: 'Яблочное пюре, сахар' },
        { name: 'Пастила белевская', description: 'Натуральная пастила', price: 420, category: 'candies', image: 'img/pastila.jpg', weight: '250 г', nutrition: '260 ккал/100г', ingredients: 'Яблоки антоновка, сахар' },
        { name: 'Мармелад фруктовый (300г)', description: 'Натуральный мармелад', price: 320, category: 'candies', image: 'img/marmalade.jpg', weight: '300 г', nutrition: '290 ккал/100г', ingredients: 'Фруктовый сок, сахар' },
        { name: 'Лимонад домашний (0.5 л)', description: 'Освежающий лимонад', price: 180, category: 'drinks', image: 'img/lemonade.jpg', weight: '500 мл', nutrition: '45 ккал/100мл', ingredients: 'Вода, лимон, мята' },
        { name: 'Морс клюквенный (0.5 л)', description: 'Натуральный морс', price: 150, category: 'drinks', image: 'img/mors.jpg', weight: '500 мл', nutrition: '40 ккал/100мл', ingredients: 'Клюква, вода, сахар' }
    ];

    const db = getDb();
    for (const p of products) {
        db.run(
            'INSERT INTO products (name, description, price, category, image, weight, nutrition, ingredients) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [p.name, p.description, p.price, p.category, p.image, p.weight, p.nutrition, p.ingredients]
        );
    }

    console.log(`✅ Добавлено ${products.length} товаров`);

    const count = db.exec('SELECT COUNT(*) FROM products')[0]?.values[0]?.[0];
    console.log(`📊 Всего товаров: ${count}`);

    console.log('✨ База данных готова!');
    process.exit(0);
}

initData().catch(console.error);