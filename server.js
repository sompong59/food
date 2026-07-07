/**
 * Food Delivery API Server
 */
const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'food-dev-secret-change-me';

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// ============ AUTH MIDDLEWARE ============
function auth(req, res, next) {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    try { req.user = jwt.verify(token, JWT_SECRET); next(); }
    catch { res.status(401).json({ error: 'Invalid token' }); }
}

// ============ AUTH ROUTES ============
app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'ກະລຸນາປ້ອນຂໍ້ມູນ' });

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: 'ອີເມວ ຫຼື ລະຫັດບໍ່ຖືກຕ້ອງ' });
    }

    const token = jwt.sign(
        { id: user.id, name: user.name, email: user.email },
        JWT_SECRET, { expiresIn: '30d' }
    );
    res.cookie('token', token, { httpOnly: true, maxAge: 30 * 24 * 60 * 60 * 1000, sameSite: 'lax' });
    res.json({ success: true });
});

app.post('/api/auth/register', (req, res) => {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'ຂໍ້ມູນບໍ່ຄົບ' });
    if (password.length < 6) return res.status(400).json({ error: 'ລະຫັດຕ້ອງຢ່າງໜ້ອຍ 6 ຕົວ' });

    try {
        const hash = bcrypt.hashSync(password, 10);
        const r = db.prepare('INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)')
                    .run(name, email, phone || null, hash);
        const token = jwt.sign({ id: Number(r.lastInsertRowid), name, email }, JWT_SECRET, { expiresIn: '30d' });
        res.cookie('token', token, { httpOnly: true, maxAge: 30 * 24 * 60 * 60 * 1000, sameSite: 'lax' });
        res.json({ success: true });
    } catch {
        res.status(400).json({ error: 'ອີເມວນີ້ຖືກໃຊ້ແລ້ວ' });
    }
});

app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ success: true });
});

app.get('/api/auth/me', auth, (req, res) => {
    const user = db.prepare('SELECT id, name, email, phone, avatar FROM users WHERE id = ?').get(req.user.id);
    res.json(user);
});

app.put('/api/auth/me', auth, (req, res) => {
    const { name, phone } = req.body;
    db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone || null, req.user.id);
    res.json({ success: true });
});

// ============ CATEGORIES ============
app.get('/api/categories', (req, res) => {
    res.json(db.prepare('SELECT * FROM categories ORDER BY id').all());
});

// ============ RESTAURANTS ============
app.get('/api/restaurants', (req, res) => {
    const { search = '', cuisine = '', promoted = '', sort = 'rating' } = req.query;

    let where = 'WHERE 1=1';
    const params = [];
    if (search) { where += ' AND (name LIKE ? OR cuisine LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (cuisine) { where += ' AND cuisine = ?'; params.push(cuisine); }
    if (promoted) { where += ' AND is_promoted = 1'; }

    const orderBy = {
        rating: 'rating DESC, review_count DESC',
        delivery: 'delivery_time_min ASC',
        fee: 'delivery_fee ASC'
    }[sort] || 'rating DESC';

    res.json(db.prepare(`SELECT * FROM restaurants ${where} ORDER BY ${orderBy}`).all(...params));
});

app.get('/api/restaurants/:id', (req, res) => {
    const r = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(req.params.id);
    if (!r) return res.status(404).json({ error: 'ບໍ່ພົບຮ້ານ' });
    res.json(r);
});

app.get('/api/restaurants/:id/menu', (req, res) => {
    const items = db.prepare(`
        SELECT * FROM menu_items WHERE restaurant_id = ? AND is_available = 1
        ORDER BY category, is_popular DESC, id
    `).all(req.params.id);

    // Group by category
    const grouped = {};
    items.forEach(item => {
        if (!grouped[item.category]) grouped[item.category] = [];
        grouped[item.category].push(item);
    });
    res.json({ items, grouped });
});

// ============ ADDRESSES ============
app.get('/api/addresses', auth, (req, res) => {
    res.json(db.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC').all(req.user.id));
});

app.post('/api/addresses', auth, (req, res) => {
    const { label, address, lat, lng, is_default } = req.body;
    if (!address || lat == null || lng == null) return res.status(400).json({ error: 'ຂໍ້ມູນບໍ່ຄົບ' });

    if (is_default) db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);

    const r = db.prepare(`
        INSERT INTO addresses (user_id, label, address, lat, lng, is_default) VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.user.id, label || 'ອື່ນໆ', address, lat, lng, is_default ? 1 : 0);
    res.json({ success: true, id: Number(r.lastInsertRowid) });
});

app.delete('/api/addresses/:id', auth, (req, res) => {
    db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
});

// ============ ORDERS ============
app.get('/api/orders', auth, (req, res) => {
    const { status = '' } = req.query;
    let where = 'WHERE o.user_id = ?';
    const params = [req.user.id];
    if (status === 'active') {
        where += ` AND o.status IN ('pending','confirmed','preparing','on_the_way')`;
    } else if (status === 'past') {
        where += ` AND o.status IN ('delivered','cancelled')`;
    } else if (status) {
        where += ' AND o.status = ?';
        params.push(status);
    }

    const orders = db.prepare(`
        SELECT o.*, r.name as restaurant_name, r.emoji as restaurant_emoji, r.lat as restaurant_lat, r.lng as restaurant_lng
        FROM orders o
        JOIN restaurants r ON r.id = o.restaurant_id
        ${where}
        ORDER BY o.created_at DESC
    `).all(...params);

    // Attach items
    orders.forEach(o => {
        o.items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id);
    });

    res.json(orders);
});

app.get('/api/orders/:id', auth, (req, res) => {
    const order = db.prepare(`
        SELECT o.*, r.name as restaurant_name, r.emoji as restaurant_emoji,
               r.address as restaurant_address, r.lat as restaurant_lat, r.lng as restaurant_lng,
               r.delivery_time_min, r.delivery_time_max
        FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
        WHERE o.id = ? AND o.user_id = ?
    `).get(req.params.id, req.user.id);
    if (!order) return res.status(404).json({ error: 'ບໍ່ພົບຄຳສັ່ງຊື້' });

    order.items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id);
    res.json(order);
});

// Simulated courier position based on time elapsed
app.get('/api/orders/:id/tracking', auth, (req, res) => {
    const order = db.prepare(`
        SELECT o.*, r.lat as restaurant_lat, r.lng as restaurant_lng
        FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
        WHERE o.id = ? AND o.user_id = ?
    `).get(req.params.id, req.user.id);
    if (!order) return res.status(404).json({ error: 'ບໍ່ພົບ' });

    // Progress calculation: simulate order progression through statuses over time
    const elapsedMin = (Date.now() - new Date(order.created_at).getTime()) / 60000;
    let currentStatus = order.status;
    let progress = 0; // 0-1 courier position between restaurant and destination

    if (order.status !== 'delivered' && order.status !== 'cancelled') {
        // Auto-progress based on elapsed time (demo simulation)
        if (elapsedMin < 3) currentStatus = 'confirmed';
        else if (elapsedMin < 8) currentStatus = 'preparing';
        else if (elapsedMin < 25) {
            currentStatus = 'on_the_way';
            progress = Math.min(1, (elapsedMin - 8) / 17); // 17 min to travel
        }
        else { currentStatus = 'delivered'; progress = 1; }

        // Update if changed
        if (currentStatus !== order.status) {
            const delivered_at = currentStatus === 'delivered' ? new Date().toISOString() : null;
            db.prepare('UPDATE orders SET status = ?, delivered_at = ? WHERE id = ?')
              .run(currentStatus, delivered_at, order.id);
        }
    } else if (order.status === 'delivered') {
        progress = 1;
    }

    // Interpolate courier position
    const startLat = order.restaurant_lat, startLng = order.restaurant_lng;
    const endLat = order.delivery_lat, endLng = order.delivery_lng;

    const courierLat = startLat + (endLat - startLat) * progress;
    const courierLng = startLng + (endLng - startLng) * progress;

    res.json({
        status: currentStatus,
        progress,
        courier: { lat: courierLat, lng: courierLng, name: order.courier_name, phone: order.courier_phone },
        restaurant: { lat: startLat, lng: startLng },
        destination: { lat: endLat, lng: endLng, address: order.delivery_address },
        elapsedMin: Math.round(elapsedMin),
        estimatedMin: order.estimated_time
    });
});

app.post('/api/orders', auth, (req, res) => {
    const {
        restaurant_id, delivery_address, delivery_lat, delivery_lng,
        items, payment_method = 'cash', notes = ''
    } = req.body;

    if (!restaurant_id || !delivery_address || !items?.length) {
        return res.status(400).json({ error: 'ຂໍ້ມູນບໍ່ຄົບ' });
    }

    const restaurant = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(restaurant_id);
    if (!restaurant) return res.status(400).json({ error: 'ບໍ່ພົບຮ້ານ' });

    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    if (subtotal < restaurant.min_order) {
        return res.status(400).json({ error: `ຍອດຂັ້ນຕ່ຳ ${restaurant.min_order.toLocaleString()} ₭` });
    }

    const total = subtotal + restaurant.delivery_fee;
    const couriers = [
        ['ທ້າວ ບຸນມີ', '+8562099778899'],
        ['ນາງ ດວງໃຈ', '+8562099445566'],
        ['ທ້າວ ວົງພາ', '+8562099112233'],
        ['ນາງ ສຸກສະຫວັນ', '+8562099334455'],
    ];
    const [cName, cPhone] = couriers[Math.floor(Math.random() * couriers.length)];
    const estMin = restaurant.delivery_time_min + Math.floor(Math.random() * (restaurant.delivery_time_max - restaurant.delivery_time_min));

    const r = db.prepare(`
        INSERT INTO orders (user_id, restaurant_id, delivery_address, delivery_lat, delivery_lng,
            subtotal, delivery_fee, total, payment_method, notes, status, estimated_time,
            courier_name, courier_phone)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, ?)
    `).run(
        req.user.id, restaurant_id, delivery_address, delivery_lat, delivery_lng,
        subtotal, restaurant.delivery_fee, total, payment_method, notes,
        estMin, cName, cPhone
    );

    const orderId = Number(r.lastInsertRowid);
    const insertItem = db.prepare(`
        INSERT INTO order_items (order_id, menu_item_id, name, emoji, price, quantity) VALUES (?, ?, ?, ?, ?, ?)
    `);
    items.forEach(i => insertItem.run(orderId, i.id, i.name, i.emoji, i.price, i.quantity));

    res.json({ success: true, id: orderId });
});

app.put('/api/orders/:id/cancel', auth, (req, res) => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!order) return res.status(404).json({ error: 'ບໍ່ພົບ' });
    if (!['pending', 'confirmed'].includes(order.status)) {
        return res.status(400).json({ error: 'ບໍ່ສາມາດຍົກເລີກໄດ້ ອາຫານໄດ້ເລີ່ມກຽມແລ້ວ' });
    }
    db.prepare(`UPDATE orders SET status = 'cancelled' WHERE id = ?`).run(req.params.id);
    res.json({ success: true });
});

// ============ PAGES ============
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => {
    console.log('╔══════════════════════════════════════╗');
    console.log('║   🍜 Food Delivery App               ║');
    console.log('╠══════════════════════════════════════╣');
    console.log(`║   📍 http://localhost:${PORT}          ║`);
    console.log('║   👤 demo@food.com / demo123         ║');
    console.log('╚══════════════════════════════════════╝');
});
