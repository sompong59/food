/**
 * Food Delivery Database
 * ໃຊ້ node:sqlite (built-in)
 */
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new DatabaseSync(path.join(__dirname, 'food.db'));
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

// =========== SCHEMA ===========
db.exec(`
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password TEXT NOT NULL,
    avatar TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    address TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    is_default INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    icon TEXT,
    color TEXT
);

CREATE TABLE IF NOT EXISTS restaurants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    cuisine TEXT,
    emoji TEXT,
    banner_color TEXT,
    rating REAL DEFAULT 4.5,
    review_count INTEGER DEFAULT 0,
    delivery_fee REAL DEFAULT 0,
    min_order REAL DEFAULT 0,
    delivery_time_min INTEGER DEFAULT 20,
    delivery_time_max INTEGER DEFAULT 40,
    address TEXT,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    is_open INTEGER DEFAULT 1,
    is_promoted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id INTEGER NOT NULL,
    category TEXT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    emoji TEXT,
    is_popular INTEGER DEFAULT 0,
    is_available INTEGER DEFAULT 1,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    restaurant_id INTEGER NOT NULL,
    delivery_address TEXT NOT NULL,
    delivery_lat REAL NOT NULL,
    delivery_lng REAL NOT NULL,
    subtotal REAL NOT NULL,
    delivery_fee REAL DEFAULT 0,
    total REAL NOT NULL,
    payment_method TEXT DEFAULT 'cash',
    notes TEXT,
    status TEXT DEFAULT 'pending',
    estimated_time INTEGER DEFAULT 30,
    courier_name TEXT,
    courier_phone TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    delivered_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
);

CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    menu_item_id INTEGER,
    name TEXT NOT NULL,
    emoji TEXT,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
`);

// =========== SEED ===========
function seed() {
    const count = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
    if (count > 0) {
        console.log('✔ Database already seeded');
        return;
    }
    console.log('🌱 Seeding food database...');

    // === Users ===
    const insertUser = db.prepare('INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)');
    const demoHash = bcrypt.hashSync('demo123', 10);
    insertUser.run('ຜູ້ໃຊ້ Demo', 'demo@food.com', '+8562099887766', demoHash);
    insertUser.run('ສົມສະໜຸກ', 'user@food.com', '+8562088776655', demoHash);

    // === Categories ===
    const insertCat = db.prepare('INSERT INTO categories (name, icon, color) VALUES (?, ?, ?)');
    const categories = [
        ['ອາຫານລາວ', '🍚', '#f97316'],
        ['ອາຫານໄທ', '🍜', '#ef4444'],
        ['ອາຫານຍີ່ປຸ່ນ', '🍣', '#06b6d4'],
        ['ພິດຊ່າ', '🍕', '#eab308'],
        ['ເບີເກີ້', '🍔', '#8b5cf6'],
        ['ເຂົ້າໜົມ', '🍰', '#ec4899'],
        ['ເຄື່ອງດື່ມ', '🧋', '#22c55e'],
        ['ກາເຟ', '☕', '#a16207'],
    ];
    categories.forEach(c => insertCat.run(...c));

    // === Restaurants (ນະຄອນຫຼວງວຽງຈັນ) ===
    const insertRest = db.prepare(`
        INSERT INTO restaurants (name, description, cuisine, emoji, banner_color, rating, review_count, delivery_fee, min_order, delivery_time_min, delivery_time_max, address, lat, lng, is_promoted)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // Vientiane center: 17.9757, 102.6331
    const restaurants = [
        ['ຮ້ານປິ້ງໄກ່ ວັງເວົ້າ', 'ໄກ່ປິ້ງລົດແຊບ ດັງໃນເມືອງ', 'ອາຫານລາວ', '🍗', '#f97316', 4.8, 320, 15000, 50000, 20, 35, 'ຖະໜົນສາຍລົມ, ວຽງຈັນ', 17.9689, 102.6087, 1],
        ['ເຝີໄກ່ ພັກຄໍາ', 'ເຝີໄກ່ ນ້ຳຊຸບໃສ', 'ອາຫານລາວ', '🍜', '#ef4444', 4.7, 250, 12000, 40000, 15, 30, 'ຕະຫຼາດເຊົ້າ, ວຽງຈັນ', 17.9612, 102.6108, 1],
        ['ຮ້ານຕຳໝາກຫຸ່ງ ແມ່ໜອຍ', 'ຕຳໝາກຫຸ່ງລົດແຊບເຜັດ', 'ອາຫານລາວ', '🥗', '#22c55e', 4.9, 480, 10000, 30000, 15, 25, 'ຖະໜົນເສດຖາທິລາດ', 17.9702, 102.6295, 1],
        ['Pizza Hut ວຽງຈັນ', 'ພິດຊ່າແທ້ຈາກອິຕາລີ', 'ພິດຊ່າ', '🍕', '#eab308', 4.6, 890, 20000, 100000, 30, 50, 'Vientiane Center', 17.9646, 102.6084, 0],
        ['Sushi Ta ຮ້ານປາດິບ', 'ຊູຊິສົດໆ ນຳເຂົ້າຈາກຍີ່ປຸ່ນ', 'ອາຫານຍີ່ປຸ່ນ', '🍣', '#06b6d4', 4.7, 420, 25000, 150000, 35, 55, 'ໜອງບອນ, ວຽງຈັນ', 17.9812, 102.6412, 0],
        ['Burger King', 'ເບີເກີ້ນ້ຳໜັກຊັບ', 'ເບີເກີ້', '🍔', '#8b5cf6', 4.5, 650, 18000, 60000, 25, 40, 'ITECC Mall', 17.9531, 102.6193, 0],
        ['Café Amazon ຫຼວງພະບາງ', 'ກາເຟຄາຊັ້ນເລີດ', 'ກາເຟ', '☕', '#a16207', 4.4, 780, 8000, 25000, 10, 20, 'ຖະໜົນເຈົ້າ ຟ້າງຸ່ມ', 17.9698, 102.6156, 0],
        ['ຮ້ານກາເຟ Sinouk', 'ກາເຟລາວແທ້ 100%', 'ກາເຟ', '☕', '#78350f', 4.8, 560, 8000, 25000, 12, 22, 'ຖະໜົນສາມແສນໄທ', 17.9634, 102.6142, 1],
        ['Chè Ba Nga', 'ເຂົ້າໜົມຫວານໄທ ຢວນ', 'ເຂົ້າໜົມ', '🍧', '#ec4899', 4.6, 340, 10000, 30000, 15, 25, 'ຕະຫຼາດຈິນ, ວຽງຈັນ', 17.9573, 102.6221, 0],
        ['ຊາໄທ Cha Yen', 'ຊານົມໄທເຢັນ', 'ເຄື່ອງດື່ມ', '🧋', '#22c55e', 4.5, 290, 8000, 20000, 10, 20, 'ຖະໜົນສາຍລົມ', 17.9678, 102.6089, 0],
        ['Bangkok Thai Food', 'ຕົ້ມຢຳກຸ້ງ ຜັດໄທ', 'ອາຫານໄທ', '🍜', '#ef4444', 4.7, 510, 20000, 80000, 25, 45, 'ຖະໜົນຄູວຽງ', 17.9721, 102.6198, 0],
        ['ຮ້ານປິ້ງງົວ ນາປົກ', 'ງົວປິ້ງ ຊີ້ນປິ້ງ ຄຸນນະພາບ', 'ອາຫານລາວ', '🥩', '#dc2626', 4.9, 620, 15000, 100000, 30, 50, 'ຖະໜົນສາຍລົມ', 17.9645, 102.6134, 1],
    ];
    restaurants.forEach(r => insertRest.run(...r));

    // === Menu Items ===
    const insertMenu = db.prepare(`
        INSERT INTO menu_items (restaurant_id, category, name, description, price, emoji, is_popular)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const menus = {
        // ຮ້ານປິ້ງໄກ່
        1: [
            ['ຍອດນິຍົມ', 'ໄກ່ປິ້ງເຄິ່ງໂຕ', 'ໄກ່ປິ້ງລົດແຊບ', 65000, '🍗', 1],
            ['ຍອດນິຍົມ', 'ໄກ່ປິ້ງທັງໂຕ', 'ໄກ່ປິ້ງທັງໂຕ ຫອມກ້ວມ', 120000, '🍗', 1],
            ['ອາຫານຫຼັກ', 'ຂ້າວໜຽວ', 'ຂ້າວໜຽວຮ້ອນໆ', 8000, '🍚', 0],
            ['ອາຫານຫຼັກ', 'ຕຳໝາກຫຸ່ງ', 'ຕຳໝາກຫຸ່ງລາວ', 25000, '🥗', 1],
            ['ອາຫານຫຼັກ', 'ຊຸບໜໍ່ໄມ້', 'ຊຸບໜໍ່ໄມ້ຮ້ອນ', 30000, '🍲', 0],
            ['ເຄື່ອງດື່ມ', 'ນ້ຳຫວານ', 'ນ້ຳຫວານເຢັນ', 8000, '🥤', 0],
        ],
        // ເຝີໄກ່
        2: [
            ['ຍອດນິຍົມ', 'ເຝີໄກ່ພິເສດ', 'ເຝີໄກ່ໃສ່ຊີ້ນ ຕັບ ຫົວໃຈ', 45000, '🍜', 1],
            ['ຍອດນິຍົມ', 'ເຝີໄກ່ທຳມະດາ', 'ເຝີໄກ່ທຳມະດາ', 35000, '🍜', 1],
            ['ອາຫານຫຼັກ', 'ເຝີງົວ', 'ເຝີງົວນ້ຳຊຸບ', 40000, '🍜', 0],
            ['ອາຫານຫຼັກ', 'ຂ້າວໝູແດງ', 'ຂ້າວໝູແດງ ໄຂ່ດາວ', 35000, '🍛', 0],
            ['ເຄື່ອງດື່ມ', 'ນ້ຳກ້ຽງ', 'ນ້ຳກ້ຽງເຢັນ', 10000, '🥤', 0],
        ],
        // ຕຳໝາກຫຸ່ງ
        3: [
            ['ຍອດນິຍົມ', 'ຕຳໝາກຫຸ່ງລາວ', 'ໃສ່ປູດອງ ປາແດກ', 25000, '🥗', 1],
            ['ຍອດນິຍົມ', 'ຕຳໝາກຫຸ່ງໄທ', 'ຫວານ ເຄັມ ເຜັດ', 25000, '🥗', 1],
            ['ອາຫານຫຼັກ', 'ຕຳໝາກຖົ່ວ', 'ຕຳໝາກຖົ່ວແຫຼ້ວ', 20000, '🫘', 0],
            ['ອາຫານຫຼັກ', 'ຊີ້ນປິ້ງ', 'ຊີ້ນປິ້ງເຄື່ອງຄຽງ', 45000, '🥩', 1],
            ['ອາຫານຫຼັກ', 'ຂ້າວໜຽວ', 'ຂ້າວໜຽວຮ້ອນ', 5000, '🍚', 0],
        ],
        // Pizza Hut
        4: [
            ['ຍອດນິຍົມ', 'Super Supreme (L)', 'ໄສ້ກອກ ໝູ ຜັກລວມ', 185000, '🍕', 1],
            ['ຍອດນິຍົມ', 'Hawaiian (L)', 'ໝູແຮມ ສັບປະລົດ', 165000, '🍕', 1],
            ['ພິດຊ່າ', 'Meat Lovers (L)', 'ຊີ້ນ 5 ຢ່າງ', 195000, '🍕', 1],
            ['ພິດຊ່າ', 'Margherita (M)', 'ຊີສ ໝາກເລັ່ນ', 120000, '🍕', 0],
            ['ອາຫານຫຼັກ', 'ປີກໄກ່ທອດ', '8 ຊິ້ນ', 65000, '🍗', 0],
            ['ອາຫານຫຼັກ', 'ສະປາເກັດຕີ້', 'ຊອດໝາກເລັ່ນ', 55000, '🍝', 0],
            ['ເຄື່ອງດື່ມ', 'Pepsi (1.5L)', 'ນ້ຳອັດລົມ', 25000, '🥤', 0],
        ],
        // Sushi
        5: [
            ['ຍອດນິຍົມ', 'Salmon Sushi Set', '12 ຊິ້ນ', 180000, '🍣', 1],
            ['ຍອດນິຍົມ', 'California Roll', '8 ຊິ້ນ', 95000, '🍣', 1],
            ['ຊູຊິ', 'Tuna Sushi', '2 ຊິ້ນ', 45000, '🍣', 0],
            ['ຊູຊິ', 'Ebi Sushi', 'ກຸ້ງດິບ 2 ຊິ້ນ', 40000, '🍣', 0],
            ['ອາຫານຫຼັກ', 'Ramen Tonkotsu', 'ຣາເມນນ້ຳກະດູກໝູ', 85000, '🍜', 1],
            ['ອາຫານຫຼັກ', 'Chicken Katsu', 'ໄກ່ທອດຄາຕຸ', 75000, '🍱', 0],
            ['ເຄື່ອງດື່ມ', 'Green Tea', 'ຊາຂຽວ', 15000, '🍵', 0],
        ],
        // Burger King
        6: [
            ['ຍອດນິຍົມ', 'Whopper', 'ເບີເກີ້ຕົ້ນຕຳລັບ', 65000, '🍔', 1],
            ['ຍອດນິຍົມ', 'Chicken Royale', 'ໄກ່ທອດຊິ້ນໃຫຍ່', 55000, '🍔', 1],
            ['ເບີເກີ້', 'Double Whopper', 'ຊີ້ນ 2 ຊິ້ນ', 85000, '🍔', 1],
            ['ເບີເກີ້', 'Cheese Burger', 'ເບີເກີ້ຊີສ', 35000, '🍔', 0],
            ['ອາຫານຫຼັກ', 'French Fries (L)', 'ມັນຝຣັ່ງທອດ', 20000, '🍟', 1],
            ['ອາຫານຫຼັກ', 'Onion Rings', 'ຫົວຫອມທອດ', 22000, '🧅', 0],
            ['ເຄື່ອງດື່ມ', 'Coca Cola', '500ml', 15000, '🥤', 0],
        ],
        // Café Amazon
        7: [
            ['ຍອດນິຍົມ', 'Americano', 'ກາເຟດຳຮ້ອນ/ເຢັນ', 20000, '☕', 1],
            ['ຍອດນິຍົມ', 'Cappuccino', 'ກາເຟຄາປູຊິໂນ', 25000, '☕', 1],
            ['ກາເຟ', 'Latte', 'ກາເຟລາເຕ', 25000, '☕', 1],
            ['ກາເຟ', 'Mocha', 'ກາເຟຊັອກໂກແລດ', 30000, '☕', 0],
            ['ເຄື່ອງດື່ມ', 'Thai Tea', 'ຊາໄທ', 22000, '🧋', 0],
            ['ເຂົ້າໜົມ', 'Croissant', 'ຄຣົວຊອງ', 18000, '🥐', 0],
        ],
        // Sinouk
        8: [
            ['ຍອດນິຍົມ', 'Lao Espresso', 'ກາເຟລາວແທ້', 18000, '☕', 1],
            ['ຍອດນິຍົມ', 'Cappuccino', 'ຄາປູຊິໂນລາວ', 22000, '☕', 1],
            ['ກາເຟ', 'Cold Brew', 'ກາເຟເຢັນສະກັດ', 28000, '🧊', 1],
            ['ກາເຟ', 'Vietnamese', 'ກາເຟຫວຽດນາມ', 25000, '☕', 0],
            ['ເຂົ້າໜົມ', 'Chocolate Cake', 'ເຄັກຊັອກໂກແລດ', 35000, '🍰', 1],
            ['ເຂົ້າໜົມ', 'Cheesecake', 'ຊີສເຄັກ', 40000, '🍰', 0],
        ],
        // Chè Ba Nga
        9: [
            ['ຍອດນິຍົມ', 'Chè Thai', 'ເຂົ້າໜົມຫວານໄທ', 25000, '🍧', 1],
            ['ຍອດນິຍົມ', 'ນ້ຳແຂງໃສໝາກໄມ້', 'ຫວານເຢັນ', 22000, '🍨', 1],
            ['ເຂົ້າໜົມ', 'Chè ຖົ່ວດຳ', 'ຖົ່ວດຳໃສ່ນ້ຳກະທິ', 20000, '🥥', 0],
            ['ເຄື່ອງດື່ມ', 'ນ້ຳໝາກນາວ', 'ນ້ຳໝາກນາວປັ້ນ', 15000, '🍋', 0],
        ],
        // Thai Tea
        10: [
            ['ຍອດນິຍົມ', 'Thai Milk Tea', 'ຊານົມໄທເຢັນ', 15000, '🧋', 1],
            ['ຍອດນິຍົມ', 'Matcha Latte', 'ຊາຂຽວມັດຊະ', 22000, '🍵', 1],
            ['ເຄື່ອງດື່ມ', 'Bubble Milk Tea', 'ຊານົມໄຂ່ມຸກ', 25000, '🧋', 1],
            ['ເຄື່ອງດື່ມ', 'Fresh Milk', 'ນົມສົດ', 18000, '🥛', 0],
        ],
        // Bangkok Thai
        11: [
            ['ຍອດນິຍົມ', 'ຕົ້ມຢຳກຸ້ງ', 'ຕົ້ມຢຳກຸ້ງແມ່ນ້ຳ', 85000, '🍲', 1],
            ['ຍອດນິຍົມ', 'ຜັດໄທກຸ້ງ', 'ຜັດໄທລົດແທ້', 65000, '🍜', 1],
            ['ອາຫານຫຼັກ', 'ແກງຂຽວຫວານ', 'ແກງຂຽວຫວານໄກ່', 55000, '🍛', 1],
            ['ອາຫານຫຼັກ', 'ຂ້າວໜຽວມະມ່ວງ', 'ຂ້າວໜຽວກັບໝາກມ່ວງ', 45000, '🥭', 1],
            ['ອາຫານຫຼັກ', 'ຕົ້ມຂ່າໄກ່', 'ຕົ້ມຂ່າໄກ່', 55000, '🍲', 0],
        ],
        // ຮ້ານປິ້ງງົວ
        12: [
            ['ຍອດນິຍົມ', 'ງົວປິ້ງ Wagyu', 'ງົວປິ້ງເກຣດ A', 250000, '🥩', 1],
            ['ຍອດນິຍົມ', 'ຊີ້ນປິ້ງພື້ນເມືອງ', 'ຊີ້ນປິ້ງລົດແຊບ', 85000, '🥩', 1],
            ['ອາຫານຫຼັກ', 'ຊີ້ນເທົາ', 'ຊີ້ນເທົາເຄື່ອງຄຽງ', 65000, '🥩', 1],
            ['ອາຫານຫຼັກ', 'ຊຸບໜໍ່ໄມ້', 'ຊຸບໜໍ່ໄມ້ຮ້ອນ', 30000, '🍲', 0],
            ['ອາຫານຫຼັກ', 'ຂ້າວໜຽວ', '', 8000, '🍚', 0],
        ]
    };

    Object.entries(menus).forEach(([rid, items]) => {
        items.forEach(item => insertMenu.run(+rid, ...item));
    });

    // === Demo addresses for user 1 ===
    const insertAddr = db.prepare(`
        INSERT INTO addresses (user_id, label, address, lat, lng, is_default) VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertAddr.run(1, 'ບ້ານ', 'ບ້ານໜອງບອນ, ວຽງຈັນ', 17.9756, 102.6280, 1);
    insertAddr.run(1, 'ບໍລິສັດ', 'ITECC Mall, ວຽງຈັນ', 17.9531, 102.6193, 0);

    // === Sample orders ===
    const insertOrder = db.prepare(`
        INSERT INTO orders (user_id, restaurant_id, delivery_address, delivery_lat, delivery_lng,
            subtotal, delivery_fee, total, payment_method, status, courier_name, courier_phone, created_at, delivered_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertOrderItem = db.prepare(`
        INSERT INTO order_items (order_id, menu_item_id, name, emoji, price, quantity) VALUES (?, ?, ?, ?, ?, ?)
    `);

    // Delivered order (yesterday)
    const yesterdayCreated = new Date(Date.now() - 26 * 3600000).toISOString();
    const yesterdayDelivered = new Date(Date.now() - 25 * 3600000).toISOString();
    let r = insertOrder.run(1, 1, 'ບ້ານໜອງບອນ, ວຽງຈັນ', 17.9756, 102.6280,
        130000, 15000, 145000, 'BCEL One', 'delivered', 'ທ້າວ ວົງພາ', '+8562099112233',
        yesterdayCreated, yesterdayDelivered);
    insertOrderItem.run(Number(r.lastInsertRowid), 1, 'ໄກ່ປິ້ງເຄິ່ງໂຕ', '🍗', 65000, 2);
    insertOrderItem.run(Number(r.lastInsertRowid), 3, 'ຂ້າວໜຽວ', '🍚', 8000, 2);

    // Delivered order (3 days ago)
    r = insertOrder.run(1, 4, 'ITECC Mall, ວຽງຈັນ', 17.9531, 102.6193,
        185000, 20000, 205000, 'ONE Pay', 'delivered', 'ນາງ ດວງໃຈ', '+8562099445566',
        new Date(Date.now() - 3 * 86400000).toISOString(),
        new Date(Date.now() - 3 * 86400000 + 3600000).toISOString());
    insertOrderItem.run(Number(r.lastInsertRowid), 15, 'Super Supreme (L)', '🍕', 185000, 1);

    // Active order (in progress - preparing)
    const nowCreated = new Date(Date.now() - 5 * 60000).toISOString(); // 5 min ago
    r = insertOrder.run(1, 3, 'ບ້ານໜອງບອນ, ວຽງຈັນ', 17.9756, 102.6280,
        70000, 10000, 80000, 'cash', 'preparing', 'ທ້າວ ບຸນມີ', '+8562099778899',
        nowCreated, null);
    insertOrderItem.run(Number(r.lastInsertRowid), 12, 'ຕຳໝາກຫຸ່ງລາວ', '🥗', 25000, 2);
    insertOrderItem.run(Number(r.lastInsertRowid), 15, 'ຊີ້ນປິ້ງ', '🥩', 45000, 1);

    console.log('✅ Seed complete!');
    console.log('   👤 Login: demo@food.com / demo123');
}

seed();

module.exports = db;
