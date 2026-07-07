/* ============================================
   FOODGO - Food Delivery App
   ============================================ */

const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

const fmt = {
    money: n => new Intl.NumberFormat('lo-LA').format(Math.round(n || 0)) + ' ₭',
    date: d => new Date(d).toLocaleDateString('lo-LA', { year: 'numeric', month: 'short', day: 'numeric' }),
    datetime: d => new Date(d).toLocaleString('lo-LA', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    time: min => `${Math.floor(min / 60) > 0 ? Math.floor(min / 60) + ' ຊມ ' : ''}${Math.round(min % 60)} ນທ`
};

const api = async (url, options = {}) => {
    const res = await fetch(url, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options
    });
    if (res.status === 401) { window.location.href = '/login'; return; }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
};

const toast = (msg, type = 'success') => {
    const icons = { success: 'circle-check', error: 'circle-xmark', warning: 'triangle-exclamation' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<i class="fa-solid fa-${icons[type]}"></i><span>${msg}</span>`;
    $('#toastContainer').appendChild(el);
    setTimeout(() => {
        el.style.animation = 'toastIn 0.3s ease reverse';
        setTimeout(() => el.remove(), 300);
    }, 2500);
};

const sheet = {
    open({ title, body, footer }) {
        $('#sheetTitle').textContent = title;
        $('#sheetBody').innerHTML = body;
        $('#sheetFooter').innerHTML = footer || '';
        $('#sheet').classList.add('active');
    },
    close() { $('#sheet').classList.remove('active'); }
};
$('#sheetClose').addEventListener('click', () => sheet.close());
$('.sheet-backdrop').addEventListener('click', () => sheet.close());

const confirm = (msg) => new Promise((resolve) => {
    sheet.open({
        title: 'ຢືນຢັນ',
        body: `<p style="padding:20px 0;">${msg}</p>`,
        footer: `
            <button class="btn-secondary" style="flex:1;" id="cnfNo">ຍົກເລີກ</button>
            <button class="btn-primary" style="flex:1;" id="cnfYes">ຢືນຢັນ</button>
        `
    });
    $('#cnfYes').onclick = () => { sheet.close(); resolve(true); };
    $('#cnfNo').onclick = () => { sheet.close(); resolve(false); };
});

// ============ CART (localStorage) ============
const cart = {
    get() {
        try { return JSON.parse(localStorage.getItem('foodCart') || '{"restaurantId":null,"items":[]}'); }
        catch { return { restaurantId: null, items: [] }; }
    },
    set(data) {
        localStorage.setItem('foodCart', JSON.stringify(data));
        updateCartBadge();
    },
    add(restaurantId, item) {
        const c = this.get();
        if (c.restaurantId && c.restaurantId !== restaurantId) {
            if (!window.confirm('ກະຕ່າຂອງທ່ານມີສິນຄ້າຈາກຮ້ານອື່ນ ຕ້ອງການລົບແລ້ວເລີ່ມໃໝ່?')) return false;
            c.restaurantId = restaurantId;
            c.items = [];
        }
        c.restaurantId = restaurantId;
        const existing = c.items.find(i => i.id === item.id);
        if (existing) existing.quantity += 1;
        else c.items.push({ ...item, quantity: 1 });
        this.set(c);
        return true;
    },
    remove(itemId) {
        const c = this.get();
        c.items = c.items.filter(i => i.id !== itemId);
        if (!c.items.length) c.restaurantId = null;
        this.set(c);
    },
    updateQty(itemId, qty) {
        const c = this.get();
        const item = c.items.find(i => i.id === itemId);
        if (item) {
            if (qty <= 0) return this.remove(itemId);
            item.quantity = qty;
            this.set(c);
        }
    },
    clear() {
        this.set({ restaurantId: null, items: [] });
    },
    count() {
        return this.get().items.reduce((s, i) => s + i.quantity, 0);
    },
    subtotal() {
        return this.get().items.reduce((s, i) => s + i.price * i.quantity, 0);
    },
    getQty(itemId) {
        const item = this.get().items.find(i => i.id === itemId);
        return item ? item.quantity : 0;
    }
};

function updateCartBadge() {
    const c = cart.count();
    const badge = $('#navCartBadge');
    if (c > 0) { badge.textContent = c; badge.classList.add('active'); }
    else badge.classList.remove('active');
}

// ============ AUTH / USER ============
let currentUser = null;
let currentAddress = null;

async function initUser() {
    try {
        currentUser = await api('/api/auth/me');
        const addresses = await api('/api/addresses');
        currentAddress = addresses.find(a => a.is_default) || addresses[0] || null;
    } catch {
        window.location.href = '/login';
    }
}

// ============ ROUTER ============
let currentPage = null;

async function route() {
    const hash = location.hash.slice(1) || 'home';
    const [page, ...args] = hash.split('/');

    // Highlight bottom nav
    $$('.nav-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === page));

    // Show/hide bottom nav based on page
    const hideNavOn = ['restaurant', 'checkout', 'track', 'address'];
    $('#bottomNav').style.display = hideNavOn.includes(page) ? 'none' : 'flex';

    $('#app').scrollTop = 0;
    $('#app').innerHTML = '<div class="app-loader"><div class="loader-emoji">🍜</div><p>ກຳລັງໂຫຼດ...</p></div>';

    try {
        if (page === 'home') await renderHome();
        else if (page === 'search') await renderSearch();
        else if (page === 'cart') await renderCart();
        else if (page === 'orders') await renderOrders();
        else if (page === 'profile') await renderProfile();
        else if (page === 'restaurant') await renderRestaurant(args[0]);
        else if (page === 'checkout') await renderCheckout();
        else if (page === 'track') await renderTracking(args[0]);
        else if (page === 'address') await renderAddresses();
        else await renderHome();
    } catch (err) {
        $('#app').innerHTML = `<div class="empty"><div class="empty-emoji">😢</div><h3>ເກີດຂໍ້ຜິດພາດ</h3><p>${err.message}</p></div>`;
    }
    currentPage = page;
}

window.addEventListener('hashchange', route);

// ============================================
// PAGE: HOME
// ============================================
async function renderHome() {
    const [categories, restaurants] = await Promise.all([
        api('/api/categories'),
        api('/api/restaurants')
    ]);

    const promoted = restaurants.filter(r => r.is_promoted);
    const all = restaurants;

    $('#app').innerHTML = `
        <div class="page">
            <!-- Header with location + search -->
            <div class="app-header">
                <div class="header-top">
                    <div class="header-location" onclick="location.hash='address'">
                        <span class="label"><i class="fa-solid fa-location-dot"></i> ຈັດສົ່ງໄປທີ່</span>
                        <span class="addr">
                            ${currentAddress ? currentAddress.address : 'ເລືອກທີ່ຢູ່ຈັດສົ່ງ'}
                            <i class="fa-solid fa-chevron-down" style="font-size:0.7rem;"></i>
                        </span>
                    </div>
                    <div class="header-icon-btn">
                        <i class="fa-solid fa-bell"></i>
                    </div>
                </div>
                <div class="header-search" onclick="location.hash='search'">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="text" placeholder="ຄົ້ນຫາຮ້ານ ຫຼື ອາຫານ..." readonly>
                    <div class="header-search-btn"><i class="fa-solid fa-sliders"></i></div>
                </div>
            </div>

            <!-- Categories -->
            <div style="padding-top:20px;">
                <div class="section-title" style="padding:0 20px;">
                    <h3>ໝວດອາຫານ</h3>
                </div>
                <div class="category-scroll">
                    ${categories.map(c => `
                        <div class="category-item" onclick="filterByCategory('${c.name}')">
                            <div class="category-emoji" style="background:${c.color}22; color:${c.color};">${c.icon}</div>
                            <div class="category-name">${c.name}</div>
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- Promo banners -->
            <div style="padding-top:8px;">
                <div class="section-title" style="padding:0 20px;">
                    <h3>ໂປຣໂມຊັນຮ້ອນ 🔥</h3>
                </div>
                <div class="promo-scroll">
                    <div class="promo-card">
                        <h4>ຟຣີຈັດສົ່ງ</h4>
                        <p>ຄຳສັ່ງທຳອິດ ຕໍ່າກວ່າ 50k ₭</p>
                        <span class="promo-tag">FIRST50</span>
                        <span class="promo-emoji">🎁</span>
                    </div>
                    <div class="promo-card">
                        <h4>ຫຼຸດ 30%</h4>
                        <p>ພິດຊ່າທຸກປະເພດ</p>
                        <span class="promo-tag">PIZZA30</span>
                        <span class="promo-emoji">🍕</span>
                    </div>
                    <div class="promo-card">
                        <h4>ຊື້ 1 ແຖມ 1</h4>
                        <p>ເຄື່ອງດື່ມທຸກຊະນິດ</p>
                        <span class="promo-tag">BOGO</span>
                        <span class="promo-emoji">🧋</span>
                    </div>
                </div>
            </div>

            <!-- Featured restaurants -->
            <div class="section">
                <div class="section-title">
                    <h3>ຮ້ານແນະນຳ ⭐</h3>
                    <a href="#search" class="link">ເບິ່ງທັງໝົດ</a>
                </div>
                <div class="restaurant-list">
                    ${promoted.map(r => renderRestaurantCard(r)).join('')}
                </div>
            </div>

            <!-- All restaurants -->
            <div class="section" style="padding-top:0;">
                <div class="section-title">
                    <h3>ຮ້ານທັງໝົດ</h3>
                    <span style="color:var(--text-muted); font-size:0.85rem;">${all.length} ຮ້ານ</span>
                </div>
                <div class="restaurant-list">
                    ${all.filter(r => !r.is_promoted).map(r => renderRestaurantCard(r)).join('')}
                </div>
            </div>
        </div>
    `;

    updateCartBadge();
}

function renderRestaurantCard(r) {
    return `
        <div class="restaurant-card" onclick="location.hash='restaurant/${r.id}'">
            <div class="restaurant-banner" style="background:linear-gradient(135deg, ${r.banner_color}, ${r.banner_color}dd);">
                <span>${r.emoji}</span>
                ${r.is_promoted ? '<div class="restaurant-badge"><i class="fa-solid fa-bolt"></i> ໂປຣໂມຊັນ</div>' : ''}
                <div class="restaurant-fav" onclick="event.stopPropagation(); this.querySelector('i').classList.toggle('fa-regular'); this.querySelector('i').classList.toggle('fa-solid');">
                    <i class="fa-regular fa-heart"></i>
                </div>
            </div>
            <div class="restaurant-info">
                <div class="restaurant-name">${r.name}</div>
                <div class="restaurant-cuisine">${r.cuisine} • ${r.description || ''}</div>
                <div class="restaurant-meta">
                    <div class="meta-item rating">
                        <i class="fa-solid fa-star"></i>
                        <span>${r.rating.toFixed(1)}</span>
                        <span style="color:var(--text-muted); font-weight:400;">(${r.review_count})</span>
                    </div>
                    <div class="meta-divider"></div>
                    <div class="meta-item">
                        <i class="fa-regular fa-clock"></i>
                        <span>${r.delivery_time_min}-${r.delivery_time_max} ນທ</span>
                    </div>
                    <div class="meta-divider"></div>
                    <div class="meta-item">
                        <i class="fa-solid fa-motorcycle"></i>
                        <span>${fmt.money(r.delivery_fee)}</span>
                    </div>
                </div>
            </div>
        </div>
    `;
}

window.filterByCategory = (cuisine) => {
    location.hash = `search?cuisine=${encodeURIComponent(cuisine)}`;
};

// ============================================
// PAGE: SEARCH
// ============================================
async function renderSearch() {
    const params = new URLSearchParams(location.hash.split('?')[1] || '');
    const initialQuery = params.get('cuisine') || '';

    $('#app').innerHTML = `
        <div class="page">
            <div class="topbar">
                <div class="topbar-back" onclick="history.back()"><i class="fa-solid fa-arrow-left"></i></div>
                <div class="topbar-title">ຄົ້ນຫາ</div>
            </div>
            <div class="search-page">
                <div class="search-input-wrap">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="text" id="searchInput" placeholder="ຄົ້ນຫາຮ້ານ ຫຼື ອາຫານ..." value="${initialQuery}" autofocus>
                </div>

                <div style="display:flex; gap:8px; overflow-x:auto; padding-bottom:12px; margin-bottom:12px; scrollbar-width:none;">
                    <button class="sort-btn active" data-sort="rating" style="padding:8px 16px; background:var(--primary); color:white; border-radius:20px; font-size:0.85rem; font-weight:600; white-space:nowrap;">
                        <i class="fa-solid fa-star"></i> ໂຫວດສູງ
                    </button>
                    <button class="sort-btn" data-sort="delivery" style="padding:8px 16px; background:var(--bg-alt); color:var(--text); border-radius:20px; font-size:0.85rem; font-weight:600; white-space:nowrap; border:1px solid var(--border);">
                        <i class="fa-regular fa-clock"></i> ໄວທີ່ສຸດ
                    </button>
                    <button class="sort-btn" data-sort="fee" style="padding:8px 16px; background:var(--bg-alt); color:var(--text); border-radius:20px; font-size:0.85rem; font-weight:600; white-space:nowrap; border:1px solid var(--border);">
                        <i class="fa-solid fa-motorcycle"></i> ຄ່າສົ່ງຖືກ
                    </button>
                </div>

                <div id="searchResults">
                    <div class="app-loader" style="height:200px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:2rem; color:var(--primary);"></i></div>
                </div>
            </div>
        </div>
    `;

    let currentSort = 'rating';

    async function loadResults() {
        const q = $('#searchInput').value.trim();
        const params = new URLSearchParams({ sort: currentSort });
        if (q) params.append('search', q);
        const results = await api('/api/restaurants?' + params);

        $('#searchResults').innerHTML = results.length ? `
            <div class="restaurant-list">
                ${results.map(r => renderRestaurantCard(r)).join('')}
            </div>
        ` : `<div class="empty"><div class="empty-emoji">🔍</div><h3>ບໍ່ພົບຮ້ານ</h3><p>ລອງຄົ້ນຫາຄຳອື່ນເບິ່ງ</p></div>`;
    }

    let searchTimer;
    $('#searchInput').addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadResults, 300);
    });

    $$('.sort-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentSort = btn.dataset.sort;
            $$('.sort-btn').forEach(b => {
                b.style.background = 'var(--bg-alt)';
                b.style.color = 'var(--text)';
                b.style.border = '1px solid var(--border)';
            });
            btn.style.background = 'var(--primary)';
            btn.style.color = 'white';
            btn.style.border = 'none';
            loadResults();
        });
    });

    await loadResults();
}

// ============================================
// PAGE: RESTAURANT DETAIL
// ============================================
async function renderRestaurant(id) {
    const [rest, menu] = await Promise.all([
        api(`/api/restaurants/${id}`),
        api(`/api/restaurants/${id}/menu`)
    ]);

    const categories = Object.keys(menu.grouped);

    $('#app').innerHTML = `
        <div class="page">
            <div class="rest-hero" style="background:linear-gradient(135deg, ${rest.banner_color}, ${rest.banner_color}dd);">
                <div class="rest-hero-back" onclick="location.hash='home'"><i class="fa-solid fa-arrow-left"></i></div>
                <span>${rest.emoji}</span>
            </div>

            <div class="rest-detail">
                <div class="rest-name">${rest.name}</div>
                <div class="rest-cuisine">${rest.cuisine} • ${rest.description || ''}</div>

                <div class="rest-stats">
                    <div class="rest-stat">
                        <i class="fa-solid fa-star"></i>
                        <div class="value">${rest.rating.toFixed(1)}</div>
                        <div class="label">${rest.review_count} ໂຫວດ</div>
                    </div>
                    <div class="rest-stat">
                        <i class="fa-regular fa-clock"></i>
                        <div class="value">${rest.delivery_time_min}-${rest.delivery_time_max}</div>
                        <div class="label">ນາທີ</div>
                    </div>
                    <div class="rest-stat">
                        <i class="fa-solid fa-motorcycle"></i>
                        <div class="value">${fmt.money(rest.delivery_fee)}</div>
                        <div class="label">ຄ່າສົ່ງ</div>
                    </div>
                </div>

                <div class="menu-nav">
                    <div class="menu-nav-scroll">
                        ${categories.map((c, i) => `<button class="menu-nav-item ${i===0?'active':''}" data-cat="${c}" onclick="scrollToMenuSection('${c}')">${c}</button>`).join('')}
                    </div>
                </div>

                <div id="menuList">
                    ${categories.map(c => `
                        <div class="menu-section" id="menu-${c.replace(/\s/g, '-')}">
                            <div class="menu-section-title">${c}</div>
                            ${menu.grouped[c].map(item => renderMenuItem(item, rest.id)).join('')}
                        </div>
                    `).join('')}
                </div>
            </div>

            <div id="floatingCart"></div>
        </div>
    `;

    updateFloatingCart(rest.id);
}

function renderMenuItem(item, restaurantId) {
    const qty = cart.getQty(item.id);
    return `
        <div class="menu-item" id="menu-item-${item.id}">
            <div class="menu-item-info">
                <div class="menu-item-name">
                    ${item.name}
                    ${item.is_popular ? '<span class="menu-item-popular">🔥 ຍອດນິຍົມ</span>' : ''}
                </div>
                <div class="menu-item-desc">${item.description || ''}</div>
                <div class="menu-item-price">${fmt.money(item.price)}</div>
            </div>
            <div class="menu-item-image">
                <span>${item.emoji}</span>
                ${qty > 0 ? `
                    <div class="qty-control">
                        <button class="qty-btn" onclick="event.stopPropagation(); changeQty(${restaurantId}, ${item.id}, ${qty - 1})"><i class="fa-solid fa-minus"></i></button>
                        <span class="qty-num">${qty}</span>
                        <button class="qty-btn" onclick="event.stopPropagation(); changeQty(${restaurantId}, ${item.id}, ${qty + 1})"><i class="fa-solid fa-plus"></i></button>
                    </div>
                ` : `
                    <button class="menu-add-btn" onclick="event.stopPropagation(); addToCart(${restaurantId}, ${item.id})">
                        <i class="fa-solid fa-plus"></i>
                    </button>
                `}
            </div>
        </div>
    `;
}

window.addToCart = async (restaurantId, itemId) => {
    // Get item data
    const menu = await api(`/api/restaurants/${restaurantId}/menu`);
    const item = menu.items.find(i => i.id === itemId);
    if (!item) return;

    const success = cart.add(restaurantId, {
        id: item.id,
        name: item.name,
        emoji: item.emoji,
        price: item.price
    });

    if (success) {
        toast(`ເພີ່ມ ${item.name}`);
        refreshMenuItem(item.id, restaurantId);
        updateFloatingCart(restaurantId);
    }
};

window.changeQty = async (restaurantId, itemId, newQty) => {
    if (newQty <= 0) {
        cart.remove(itemId);
    } else {
        cart.updateQty(itemId, newQty);
    }
    refreshMenuItem(itemId, restaurantId);
    updateFloatingCart(restaurantId);
};

async function refreshMenuItem(itemId, restaurantId) {
    const el = $(`#menu-item-${itemId}`);
    if (!el) return;
    const menu = await api(`/api/restaurants/${restaurantId}/menu`);
    const item = menu.items.find(i => i.id === itemId);
    if (item) el.outerHTML = renderMenuItem(item, restaurantId);
}

function updateFloatingCart(restaurantId) {
    const c = cart.get();
    const wrap = $('#floatingCart');
    if (!wrap) return;

    if (c.restaurantId === restaurantId && c.items.length) {
        const count = cart.count();
        const total = cart.subtotal();
        wrap.innerHTML = `
            <div class="floating-cart" onclick="location.hash='cart'">
                <div class="floating-cart-count">${count} ລາຍການ</div>
                <div class="floating-cart-view">
                    ເບິ່ງກະຕ່າ • ${fmt.money(total)}
                    <i class="fa-solid fa-arrow-right"></i>
                </div>
            </div>
        `;
    } else {
        wrap.innerHTML = '';
    }
    updateCartBadge();
}

window.scrollToMenuSection = (cat) => {
    const el = document.getElementById('menu-' + cat.replace(/\s/g, '-'));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $$('.menu-nav-item').forEach(i => i.classList.toggle('active', i.dataset.cat === cat));
};

// ============================================
// PAGE: CART
// ============================================
async function renderCart() {
    const c = cart.get();

    if (!c.items.length) {
        $('#app').innerHTML = `
            <div class="page">
                <div class="topbar">
                    <div class="topbar-title">ກະຕ່າຂອງທ່ານ</div>
                </div>
                <div class="cart-empty">
                    <div class="cart-empty-emoji">🛒</div>
                    <h3>ກະຕ່າຫວ່າງເປົ່າ</h3>
                    <p>ໄປເບິ່ງອາຫານແຊບໆກັນ!</p>
                    <button class="btn-primary" style="margin-top:20px;" onclick="location.hash='home'">
                        <i class="fa-solid fa-utensils"></i> ເລີ່ມສັ່ງເລີຍ
                    </button>
                </div>
            </div>
        `;
        return;
    }

    const rest = await api(`/api/restaurants/${c.restaurantId}`);
    const subtotal = cart.subtotal();
    const deliveryFee = rest.delivery_fee;
    const total = subtotal + deliveryFee;

    $('#app').innerHTML = `
        <div class="page">
            <div class="topbar">
                <div class="topbar-title">ກະຕ່າຂອງທ່ານ</div>
                <button class="topbar-back" onclick="clearCart()" style="background:transparent; color:var(--danger);"><i class="fa-solid fa-trash"></i></button>
            </div>

            <div class="cart-restaurant">
                <div class="cart-rest-emoji">${rest.emoji}</div>
                <div style="flex:1;">
                    <div class="cart-rest-name">${rest.name}</div>
                    <div class="cart-rest-time">
                        <i class="fa-regular fa-clock"></i>
                        ${rest.delivery_time_min}-${rest.delivery_time_max} ນທ
                    </div>
                </div>
            </div>

            <div class="cart-items">
                ${c.items.map(item => `
                    <div class="cart-item">
                        <div class="cart-item-image">${item.emoji}</div>
                        <div class="cart-item-info">
                            <div class="cart-item-name">${item.name}</div>
                            <div class="cart-item-price">${fmt.money(item.price)}</div>
                        </div>
                        <div class="qty-control" style="position:static;">
                            <button class="qty-btn" onclick="changeCartQty(${item.id}, ${item.quantity - 1})"><i class="fa-solid fa-minus"></i></button>
                            <span class="qty-num">${item.quantity}</span>
                            <button class="qty-btn" onclick="changeCartQty(${item.id}, ${item.quantity + 1})"><i class="fa-solid fa-plus"></i></button>
                        </div>
                    </div>
                `).join('')}
            </div>

            <div class="cart-summary">
                <div class="summary-row">
                    <span>ຍອດສິນຄ້າ</span>
                    <span>${fmt.money(subtotal)}</span>
                </div>
                <div class="summary-row">
                    <span>ຄ່າຈັດສົ່ງ</span>
                    <span>${fmt.money(deliveryFee)}</span>
                </div>
                <div class="summary-row total">
                    <span>ລວມທັງໝົດ</span>
                    <span>${fmt.money(total)}</span>
                </div>
            </div>

            ${subtotal < rest.min_order ? `
                <div style="margin:0 20px 20px; padding:14px; background:rgba(234,179,8,0.15); border-radius:12px; color:#ca8a04; font-size:0.85rem;">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    ຍອດຂັ້ນຕ່ຳ ${fmt.money(rest.min_order)} (ຂາດອີກ ${fmt.money(rest.min_order - subtotal)})
                </div>
            ` : ''}
        </div>

        <div class="bottom-action">
            <div class="bottom-action-info">
                <div class="bottom-action-label">ລວມ</div>
                <div class="bottom-action-price">${fmt.money(total)}</div>
            </div>
            <button class="btn-primary" style="flex:1;" ${subtotal < rest.min_order ? 'disabled' : ''} onclick="location.hash='checkout'">
                ຢືນຢັນຄຳສັ່ງ <i class="fa-solid fa-arrow-right"></i>
            </button>
        </div>
    `;
}

window.changeCartQty = (itemId, newQty) => {
    cart.updateQty(itemId, newQty);
    renderCart();
};

window.clearCart = async () => {
    if (!(await confirm('ຕ້ອງການລົບກະຕ່າທັງໝົດບໍ?'))) return;
    cart.clear();
    renderCart();
    toast('ລົບກະຕ່າສຳເລັດ');
};

// ============================================
// PAGE: CHECKOUT
// ============================================
let checkoutState = { payment: 'cash', notes: '' };

async function renderCheckout() {
    const c = cart.get();
    if (!c.items.length) { location.hash = 'home'; return; }

    const [rest, addresses] = await Promise.all([
        api(`/api/restaurants/${c.restaurantId}`),
        api('/api/addresses')
    ]);

    if (!currentAddress && addresses.length) currentAddress = addresses[0];

    const subtotal = cart.subtotal();
    const total = subtotal + rest.delivery_fee;

    $('#app').innerHTML = `
        <div class="page">
            <div class="topbar">
                <div class="topbar-back" onclick="history.back()"><i class="fa-solid fa-arrow-left"></i></div>
                <div class="topbar-title">ຢືນຢັນຄຳສັ່ງ</div>
            </div>

            <!-- Delivery Address -->
            <div class="checkout-section">
                <div class="checkout-section-title">
                    <h4><i class="fa-solid fa-location-dot"></i> ຈັດສົ່ງໄປທີ່</h4>
                    <button class="btn-outline" style="padding:6px 14px; font-size:0.8rem;" onclick="openAddressPicker()">
                        <i class="fa-solid fa-map-location-dot"></i> ເລືອກ
                    </button>
                </div>
                <div class="address-select" id="addressSelect" onclick="openAddressPicker()">
                    ${currentAddress ? `
                        <div class="address-icon"><i class="fa-solid fa-${currentAddress.label === 'ບ້ານ' ? 'house' : 'briefcase'}"></i></div>
                        <div class="address-info">
                            <div class="address-label">${currentAddress.label}</div>
                            <div class="address-text">${currentAddress.address}</div>
                        </div>
                    ` : `
                        <div class="address-icon"><i class="fa-solid fa-map-marker-alt"></i></div>
                        <div class="address-info">
                            <div class="address-label" style="color:var(--danger);">ຍັງບໍ່ໄດ້ເລືອກທີ່ຢູ່</div>
                            <div class="address-text">ກົດເພື່ອເລືອກທີ່ຢູ່ຈັດສົ່ງ</div>
                        </div>
                    `}
                </div>
            </div>

            <!-- Order Summary -->
            <div class="checkout-section">
                <div class="checkout-section-title">
                    <h4><i class="fa-solid fa-utensils"></i> ອາຫານທີ່ສັ່ງ</h4>
                    <span style="color:var(--text-muted); font-size:0.85rem;">${c.items.length} ລາຍການ</span>
                </div>
                <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px; padding-bottom:12px; border-bottom:1px solid var(--border);">
                    <div style="width:40px; height:40px; border-radius:10px; background:rgba(var(--primary-rgb),0.1); display:flex; align-items:center; justify-content:center; font-size:1.3rem;">${rest.emoji}</div>
                    <div style="flex:1;">
                        <div style="font-weight:700; font-size:0.9rem;">${rest.name}</div>
                        <div style="font-size:0.8rem; color:var(--text-muted);"><i class="fa-regular fa-clock"></i> ${rest.delivery_time_min}-${rest.delivery_time_max} ນທ</div>
                    </div>
                </div>
                ${c.items.map(item => `
                    <div style="display:flex; align-items:center; padding:8px 0; font-size:0.9rem;">
                        <span style="font-weight:600; margin-right:8px; color:var(--primary);">${item.quantity}×</span>
                        <span style="margin-right:8px;">${item.emoji}</span>
                        <span style="flex:1;">${item.name}</span>
                        <span style="font-weight:600;">${fmt.money(item.price * item.quantity)}</span>
                    </div>
                `).join('')}
            </div>

            <!-- Payment Method -->
            <div class="checkout-section">
                <div class="checkout-section-title">
                    <h4><i class="fa-solid fa-credit-card"></i> ວິທີຊຳລະ</h4>
                </div>
                <div class="payment-options">
                    <div class="payment-option ${checkoutState.payment === 'cash' ? 'active' : ''}" onclick="selectPayment('cash')">
                        <div class="payment-radio"></div>
                        <div class="payment-icon"><i class="fa-solid fa-money-bill"></i></div>
                        <div class="payment-label">ເງິນສົດ (COD)</div>
                    </div>
                    <div class="payment-option ${checkoutState.payment === 'BCEL One' ? 'active' : ''}" onclick="selectPayment('BCEL One')">
                        <div class="payment-radio"></div>
                        <div class="payment-icon"><i class="fa-solid fa-mobile-screen"></i></div>
                        <div class="payment-label">BCEL One</div>
                    </div>
                    <div class="payment-option ${checkoutState.payment === 'ONE Pay' ? 'active' : ''}" onclick="selectPayment('ONE Pay')">
                        <div class="payment-radio"></div>
                        <div class="payment-icon"><i class="fa-solid fa-qrcode"></i></div>
                        <div class="payment-label">ONE Pay QR</div>
                    </div>
                </div>
            </div>

            <!-- Notes -->
            <div class="checkout-section">
                <div class="checkout-section-title">
                    <h4><i class="fa-solid fa-note-sticky"></i> ໝາຍເຫດ (ຖ້າມີ)</h4>
                </div>
                <textarea id="orderNotes" rows="2" placeholder="ຄຳສັ່ງພິເສດຫາຮ້ານ..." style="resize:none;">${checkoutState.notes}</textarea>
            </div>

            <!-- Summary -->
            <div class="checkout-section">
                <div class="summary-row">
                    <span>ຍອດສິນຄ້າ</span>
                    <span>${fmt.money(subtotal)}</span>
                </div>
                <div class="summary-row">
                    <span>ຄ່າຈັດສົ່ງ</span>
                    <span>${fmt.money(rest.delivery_fee)}</span>
                </div>
                <div class="summary-row total">
                    <span>ຮວມທັງໝົດ</span>
                    <span>${fmt.money(total)}</span>
                </div>
            </div>

            <div style="height:100px;"></div>
        </div>

        <div class="bottom-action">
            <div class="bottom-action-info">
                <div class="bottom-action-label">ຮວມ</div>
                <div class="bottom-action-price">${fmt.money(total)}</div>
            </div>
            <button class="btn-primary" style="flex:1;" id="placeOrderBtn" ${!currentAddress ? 'disabled' : ''}>
                <span class="btn-text">ສັ່ງເລີຍ <i class="fa-solid fa-check"></i></span>
                <span class="btn-loading"><i class="fa-solid fa-spinner fa-spin"></i></span>
            </button>
        </div>
    `;

    $('#placeOrderBtn').addEventListener('click', placeOrder);
}

window.selectPayment = (method) => {
    checkoutState.payment = method;
    $$('.payment-option').forEach(o => o.classList.remove('active'));
    event.currentTarget.classList.add('active');
};

async function placeOrder() {
    if (!currentAddress) {
        toast('ກະລຸນາເລືອກທີ່ຢູ່ຈັດສົ່ງ', 'error');
        return;
    }

    const btn = $('#placeOrderBtn');
    btn.classList.add('loading');
    btn.disabled = true;

    const c = cart.get();
    const notes = $('#orderNotes').value.trim();

    try {
        const result = await api('/api/orders', {
            method: 'POST',
            body: JSON.stringify({
                restaurant_id: c.restaurantId,
                delivery_address: currentAddress.address,
                delivery_lat: currentAddress.lat,
                delivery_lng: currentAddress.lng,
                items: c.items,
                payment_method: checkoutState.payment,
                notes
            })
        });

        cart.clear();
        toast('ສັ່ງອາຫານສຳເລັດ! 🎉');
        setTimeout(() => location.hash = `track/${result.id}`, 500);
    } catch (e) {
        btn.classList.remove('loading');
        btn.disabled = false;
        toast(e.message, 'error');
    }
}

window.openAddressPicker = async () => {
    const addresses = await api('/api/addresses');
    sheet.open({
        title: 'ເລືອກທີ່ຢູ່ຈັດສົ່ງ',
        body: `
            <div style="display:flex; flex-direction:column; gap:10px;">
                ${addresses.map(a => `
                    <div class="address-select" onclick="selectAddress(${a.id})" style="cursor:pointer; ${currentAddress?.id === a.id ? 'border-color:var(--primary); background:rgba(var(--primary-rgb),0.05);' : ''}">
                        <div class="address-icon"><i class="fa-solid fa-${a.label === 'ບ້ານ' ? 'house' : (a.label === 'ບໍລິສັດ' ? 'briefcase' : 'location-dot')}"></i></div>
                        <div class="address-info">
                            <div class="address-label">${a.label} ${a.is_default ? '<span style="color:var(--primary); font-size:0.7rem;">• ຫຼັກ</span>' : ''}</div>
                            <div class="address-text">${a.address}</div>
                        </div>
                        ${currentAddress?.id === a.id ? '<i class="fa-solid fa-circle-check" style="color:var(--primary);"></i>' : ''}
                    </div>
                `).join('')}
                <button class="btn-secondary" style="margin-top:8px;" onclick="sheet.close(); location.hash='address';">
                    <i class="fa-solid fa-plus"></i> ເພີ່ມທີ່ຢູ່ໃໝ່
                </button>
            </div>
        `
    });
};

window.selectAddress = async (id) => {
    const addresses = await api('/api/addresses');
    currentAddress = addresses.find(a => a.id === id);
    sheet.close();
    if (currentPage === 'checkout') renderCheckout();
    else if (currentPage === 'home') renderHome();
};

// ============================================
// PAGE: ORDERS
// ============================================
let ordersTab = 'active';

async function renderOrders() {
    $('#app').innerHTML = `
        <div class="page">
            <div class="topbar">
                <div class="topbar-title">ຄຳສັ່ງຊື້ຂອງຂ້ອຍ</div>
            </div>
            <div class="order-tabs">
                <div class="order-tab ${ordersTab==='active'?'active':''}" onclick="switchOrderTab('active')">ກຳລັງດຳເນີນ</div>
                <div class="order-tab ${ordersTab==='past'?'active':''}" onclick="switchOrderTab('past')">ປະຫວັດ</div>
            </div>
            <div id="ordersList"></div>
        </div>
    `;

    await loadOrders();
}

window.switchOrderTab = (tab) => {
    ordersTab = tab;
    $$('.order-tab').forEach(t => t.classList.remove('active'));
    event.currentTarget.classList.add('active');
    loadOrders();
};

async function loadOrders() {
    $('#ordersList').innerHTML = `<div class="app-loader" style="height:200px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:2rem; color:var(--primary);"></i></div>`;
    const orders = await api(`/api/orders?status=${ordersTab}`);

    if (!orders.length) {
        $('#ordersList').innerHTML = `
            <div class="empty">
                <div class="empty-emoji">${ordersTab === 'active' ? '📦' : '📋'}</div>
                <h3>${ordersTab === 'active' ? 'ບໍ່ມີຄຳສັ່ງທີ່ດຳເນີນຢູ່' : 'ບໍ່ມີປະຫວັດ'}</h3>
                <p>ໄປສັ່ງອາຫານແຊບໆເລີຍ!</p>
            </div>
        `;
        return;
    }

    const statusLabels = {
        pending: 'ລໍຖ້າ',
        confirmed: 'ຢືນຢັນແລ້ວ',
        preparing: 'ກຳລັງເຮັດ',
        on_the_way: 'ກຳລັງມາ',
        delivered: 'ສົ່ງແລ້ວ',
        cancelled: 'ຍົກເລີກ'
    };

    $('#ordersList').innerHTML = orders.map(o => `
        <div class="order-card" onclick="location.hash='track/${o.id}'">
            <div class="order-card-header">
                <div class="order-rest-emoji">${o.restaurant_emoji}</div>
                <div class="order-info">
                    <div class="order-rest-name">${o.restaurant_name}</div>
                    <div class="order-date">${fmt.datetime(o.created_at)}</div>
                </div>
                <div class="order-status-badge ${o.status}">${statusLabels[o.status] || o.status}</div>
            </div>
            <div class="order-items-preview">
                ${o.items.map(i => `${i.quantity}× ${i.emoji} ${i.name}`).join(' • ')}
            </div>
            <div class="order-card-footer">
                <div style="font-size:0.85rem; color:var(--text-muted);">#${o.id.toString().padStart(4, '0')}</div>
                <div class="order-total">${fmt.money(o.total)}</div>
            </div>
        </div>
    `).join('');
}

// ============================================
// PAGE: ORDER TRACKING
// ============================================
let trackingInterval = null;
let trackingMap = null;
let courierMarker = null;

async function renderTracking(orderId) {
    if (trackingInterval) clearInterval(trackingInterval);

    const order = await api(`/api/orders/${orderId}`);
    const statusLabels = {
        pending: 'ລໍຖ້າຮ້ານຢືນຢັນ',
        confirmed: 'ຮ້ານຢືນຢັນຄຳສັ່ງແລ້ວ',
        preparing: 'ຮ້ານກຳລັງກຽມອາຫານ',
        on_the_way: 'ຄົນຂັບກຳລັງມາຫາທ່ານ',
        delivered: 'ຈັດສົ່ງສຳເລັດ',
        cancelled: 'ຄຳສັ່ງຖືກຍົກເລີກ'
    };

    const timeline = [
        { key: 'confirmed', title: 'ຮ້ານຮັບຄຳສັ່ງ', icon: 'circle-check' },
        { key: 'preparing', title: 'ກຳລັງກຽມອາຫານ', icon: 'utensils' },
        { key: 'on_the_way', title: 'ຄົນຂັບກຳລັງມາ', icon: 'motorcycle' },
        { key: 'delivered', title: 'ຈັດສົ່ງສຳເລັດ', icon: 'flag-checkered' }
    ];

    const statusOrder = ['pending', 'confirmed', 'preparing', 'on_the_way', 'delivered'];
    const currentIdx = statusOrder.indexOf(order.status);

    $('#app').innerHTML = `
        <div class="page">
            <div class="topbar" style="background:transparent; border:none; position:absolute; top:0; left:0; right:0; z-index:10;">
                <div class="topbar-back" onclick="location.hash='orders'; if(trackingInterval) clearInterval(trackingInterval);"><i class="fa-solid fa-arrow-left"></i></div>
                <div class="topbar-title" style="color:white; text-shadow:0 2px 8px rgba(0,0,0,0.4);">ຕິດຕາມຄຳສັ່ງ</div>
            </div>

            <div id="trackingMap" class="tracking-map"></div>

            <div class="tracking-info">
                <div class="tracking-eta" id="trackingEta">
                    <div class="tracking-eta-label">${statusLabels[order.status]}</div>
                    <div class="tracking-eta-time" id="etaTime">${order.estimated_time} ນທ</div>
                    <div class="tracking-eta-sub">ຄຳສັ່ງ #${order.id.toString().padStart(4, '0')}</div>
                </div>

                <div class="timeline" id="timeline">
                    ${timeline.map((step, i) => {
                        const done = currentIdx > statusOrder.indexOf(step.key);
                        const active = order.status === step.key || (order.status === 'confirmed' && step.key === 'confirmed');
                        return `
                            <div class="timeline-item ${done ? 'done' : ''} ${active ? 'active' : ''}">
                                <div class="timeline-dot"><i class="fa-solid fa-${step.icon}"></i></div>
                                <div class="timeline-content">
                                    <div class="timeline-title">${step.title}</div>
                                    <div class="timeline-time">${done ? '✓ ສຳເລັດ' : (active ? 'ກຳລັງດຳເນີນ...' : 'ລໍຖ້າ')}</div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>

                ${order.status !== 'delivered' && order.status !== 'cancelled' ? `
                    <div class="courier-card">
                        <div class="courier-avatar">🛵</div>
                        <div class="courier-info">
                            <div class="courier-name">${order.courier_name || 'ຄົນຂັບ'}</div>
                            <div class="courier-role">ຄົນຂັບຈັດສົ່ງ</div>
                        </div>
                        <div class="courier-actions">
                            <a href="tel:${order.courier_phone}" class="courier-btn">
                                <i class="fa-solid fa-phone"></i>
                            </a>
                            <button class="courier-btn chat" onclick="toast('ຟີເຈີແຊັດຍັງບໍ່ພ້ອມ', 'warning')">
                                <i class="fa-solid fa-message"></i>
                            </button>
                        </div>
                    </div>
                ` : ''}

                <div style="background:var(--bg-alt); border-radius:var(--radius); padding:14px; margin-top:16px;">
                    <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
                        <div style="width:40px; height:40px; border-radius:10px; background:rgba(var(--primary-rgb),0.1); display:flex; align-items:center; justify-content:center; font-size:1.3rem;">${order.restaurant_emoji}</div>
                        <div style="flex:1;">
                            <div style="font-weight:700; font-size:0.9rem;">${order.restaurant_name}</div>
                            <div style="font-size:0.8rem; color:var(--text-muted);">${order.items.length} ລາຍການ • ${fmt.money(order.total)}</div>
                        </div>
                    </div>
                    <div style="border-top:1px dashed var(--border); padding-top:10px; font-size:0.85rem;">
                        <div style="color:var(--text-muted); margin-bottom:4px;"><i class="fa-solid fa-location-dot"></i> ຈັດສົ່ງໄປທີ່</div>
                        <div style="font-weight:500;">${order.delivery_address}</div>
                    </div>
                </div>

                ${['pending', 'confirmed'].includes(order.status) ? `
                    <button class="btn-secondary" style="margin-top:16px; width:100%; color:var(--danger); border-color:var(--danger);" onclick="cancelOrder(${order.id})">
                        <i class="fa-solid fa-xmark"></i> ຍົກເລີກຄຳສັ່ງ
                    </button>
                ` : ''}
            </div>
        </div>
    `;

    // Init map
    initTrackingMap(order.id, {
        restaurant: { lat: order.restaurant_lat, lng: order.restaurant_lng, name: order.restaurant_name, emoji: order.restaurant_emoji },
        destination: { lat: order.delivery_lat, lng: order.delivery_lng, address: order.delivery_address }
    });

    // Auto-update every 5 seconds
    trackingInterval = setInterval(() => updateTracking(order.id), 5000);
    updateTracking(order.id);
}

function initTrackingMap(orderId, data) {
    setTimeout(() => {
        if (trackingMap) { trackingMap.remove(); trackingMap = null; }

        const mapEl = document.getElementById('trackingMap');
        if (!mapEl) return;

        // Center between restaurant and destination
        const centerLat = (data.restaurant.lat + data.destination.lat) / 2;
        const centerLng = (data.restaurant.lng + data.destination.lng) / 2;

        trackingMap = L.map('trackingMap', {
            zoomControl: false,
            attributionControl: false
        }).setView([centerLat, centerLng], 14);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19
        }).addTo(trackingMap);

        // Restaurant marker
        L.marker([data.restaurant.lat, data.restaurant.lng], {
            icon: L.divIcon({
                html: '<i class="fa-solid fa-utensils"></i>',
                className: 'rest-marker-icon',
                iconSize: [36, 36],
                iconAnchor: [18, 36]
            })
        }).addTo(trackingMap).bindPopup(`<b>${data.restaurant.name}</b>`);

        // Destination marker
        L.marker([data.destination.lat, data.destination.lng], {
            icon: L.divIcon({
                html: '<i class="fa-solid fa-house"></i>',
                className: 'dest-marker-icon',
                iconSize: [36, 36],
                iconAnchor: [18, 36]
            })
        }).addTo(trackingMap).bindPopup(`<b>ຈຸດໝາຍ</b><br>${data.destination.address}`);

        // Line
        L.polyline(
            [[data.restaurant.lat, data.restaurant.lng], [data.destination.lat, data.destination.lng]],
            { color: '#f97316', weight: 3, dashArray: '10, 8', opacity: 0.6 }
        ).addTo(trackingMap);

        // Fit bounds
        const bounds = L.latLngBounds([
            [data.restaurant.lat, data.restaurant.lng],
            [data.destination.lat, data.destination.lng]
        ]);
        trackingMap.fitBounds(bounds, { padding: [50, 50] });
    }, 100);
}

async function updateTracking(orderId) {
    try {
        const t = await api(`/api/orders/${orderId}/tracking`);

        // Update courier marker
        if (trackingMap && (t.status === 'on_the_way' || t.status === 'delivered')) {
            const pos = [t.courier.lat, t.courier.lng];
            if (courierMarker) {
                courierMarker.setLatLng(pos);
            } else {
                courierMarker = L.marker(pos, {
                    icon: L.divIcon({
                        html: '🛵',
                        className: 'courier-marker-icon',
                        iconSize: [40, 40],
                        iconAnchor: [20, 20]
                    })
                }).addTo(trackingMap).bindPopup(`<b>${t.courier.name}</b><br>ຄົນຂັບ`);
            }
        }

        // Update ETA
        const remaining = Math.max(0, t.estimatedMin - t.elapsedMin);
        const etaEl = $('#etaTime');
        if (etaEl) {
            if (t.status === 'delivered') etaEl.textContent = 'ສົ່ງແລ້ວ ✓';
            else etaEl.textContent = remaining + ' ນທ';
        }

        // Refresh page if status changed significantly
        const badges = $$('.timeline-item.active');
        if (badges.length && t.status === 'delivered') {
            clearInterval(trackingInterval);
            trackingInterval = null;
            setTimeout(() => renderTracking(orderId), 1000);
        }
    } catch (e) {
        console.error('Tracking update failed', e);
    }
}

window.cancelOrder = async (id) => {
    if (!(await confirm('ຕ້ອງການຍົກເລີກຄຳສັ່ງນີ້ບໍ?'))) return;
    try {
        await api(`/api/orders/${id}/cancel`, { method: 'PUT' });
        toast('ຍົກເລີກສຳເລັດ');
        if (trackingInterval) clearInterval(trackingInterval);
        location.hash = 'orders';
    } catch (e) {
        toast(e.message, 'error');
    }
};

// ============================================
// PAGE: ADDRESSES
// ============================================
async function renderAddresses() {
    const addresses = await api('/api/addresses');

    $('#app').innerHTML = `
        <div class="page">
            <div class="topbar">
                <div class="topbar-back" onclick="history.back()"><i class="fa-solid fa-arrow-left"></i></div>
                <div class="topbar-title">ທີ່ຢູ່ຂອງຂ້ອຍ</div>
            </div>

            <div style="padding:20px;">
                ${addresses.length ? addresses.map(a => `
                    <div class="address-select" style="margin-bottom:10px; ${currentAddress?.id === a.id ? 'border-color:var(--primary);' : ''}">
                        <div class="address-icon"><i class="fa-solid fa-${a.label === 'ບ້ານ' ? 'house' : (a.label === 'ບໍລິສັດ' ? 'briefcase' : 'location-dot')}"></i></div>
                        <div class="address-info" onclick="currentAddress = ${JSON.stringify(a).replace(/"/g,'&quot;')}; toast('ເລືອກທີ່ຢູ່ແລ້ວ');">
                            <div class="address-label">${a.label} ${a.is_default ? '<span style="color:var(--primary); font-size:0.7rem;">• ຫຼັກ</span>' : ''}</div>
                            <div class="address-text">${a.address}</div>
                        </div>
                        <button class="action-btn delete" style="width:32px; height:32px; border-radius:8px; background:rgba(239,68,68,0.1); color:var(--danger); display:flex; align-items:center; justify-content:center;" onclick="deleteAddress(${a.id})">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                `).join('') : `
                    <div class="empty">
                        <div class="empty-emoji">📍</div>
                        <h3>ຍັງບໍ່ມີທີ່ຢູ່</h3>
                    </div>
                `}

                <div id="mapPicker" style="height:250px; margin-top:16px; border-radius:16px; overflow:hidden;"></div>

                <form id="addAddressForm" style="margin-top:16px;">
                    <div class="input-group">
                        <input type="text" name="label" placeholder="ຊື່ (ບ້ານ, ບໍລິສັດ, ອື່ນໆ)" required>
                    </div>
                    <div class="input-group">
                        <input type="text" name="address" placeholder="ທີ່ຢູ່ ຫຼື ຄຳສະແດງ" required>
                    </div>
                    <input type="hidden" name="lat" id="pickerLat" value="17.9757">
                    <input type="hidden" name="lng" id="pickerLng" value="102.6331">
                    <p style="text-align:center; font-size:0.8rem; color:var(--text-muted); margin-bottom:12px;">
                        <i class="fa-solid fa-info-circle"></i> ແຕະທີ່ແຜນທີ່ຂ້າງເທິງເພື່ອປັກໝຸດ
                    </p>
                    <button type="submit" class="btn-primary btn-full">
                        <i class="fa-solid fa-plus"></i> ເພີ່ມທີ່ຢູ່
                    </button>
                </form>
            </div>
        </div>
    `;

    // Init picker map
    setTimeout(() => {
        const pickerMap = L.map('mapPicker', { zoomControl: false }).setView([17.9757, 102.6331], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(pickerMap);

        let pickerMarker = L.marker([17.9757, 102.6331], {
            icon: L.divIcon({
                html: '<i class="fa-solid fa-map-pin"></i>',
                className: 'dest-marker-icon',
                iconSize: [36, 36],
                iconAnchor: [18, 36]
            })
        }).addTo(pickerMap);

        pickerMap.on('click', (e) => {
            pickerMarker.setLatLng(e.latlng);
            $('#pickerLat').value = e.latlng.lat.toFixed(6);
            $('#pickerLng').value = e.latlng.lng.toFixed(6);
        });
    }, 100);

    $('#addAddressForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target));
        data.lat = parseFloat(data.lat);
        data.lng = parseFloat(data.lng);
        try {
            await api('/api/addresses', { method: 'POST', body: JSON.stringify(data) });
            toast('ເພີ່ມທີ່ຢູ່ສຳເລັດ');
            renderAddresses();
        } catch (err) {
            toast(err.message, 'error');
        }
    });
}

window.deleteAddress = async (id) => {
    if (!(await confirm('ຕ້ອງການລົບທີ່ຢູ່ນີ້ບໍ?'))) return;
    try {
        await api(`/api/addresses/${id}`, { method: 'DELETE' });
        toast('ລົບສຳເລັດ');
        if (currentAddress?.id === id) currentAddress = null;
        renderAddresses();
    } catch (e) {
        toast(e.message, 'error');
    }
};

// ============================================
// PAGE: PROFILE
// ============================================
async function renderProfile() {
    const orders = await api('/api/orders');

    $('#app').innerHTML = `
        <div class="page">
            <div class="profile-header">
                <div class="profile-avatar">${currentUser.name.charAt(0).toUpperCase()}</div>
                <div class="profile-name">${currentUser.name}</div>
                <div class="profile-email">${currentUser.email}</div>
            </div>

            <div style="display:flex; gap:12px; margin:20px; margin-top:-30px; position:relative; z-index:2;">
                <div style="flex:1; background:var(--bg-card); border-radius:var(--radius); padding:16px; text-align:center; box-shadow:var(--shadow);">
                    <div style="font-size:1.5rem; font-weight:800; color:var(--primary);">${orders.length}</div>
                    <div style="font-size:0.8rem; color:var(--text-muted);">ຄຳສັ່ງທັງໝົດ</div>
                </div>
                <div style="flex:1; background:var(--bg-card); border-radius:var(--radius); padding:16px; text-align:center; box-shadow:var(--shadow);">
                    <div style="font-size:1.5rem; font-weight:800; color:var(--primary);">${orders.filter(o => o.status === 'delivered').length}</div>
                    <div style="font-size:0.8rem; color:var(--text-muted);">ສຳເລັດ</div>
                </div>
            </div>

            <div class="profile-menu">
                <a href="#address" class="profile-menu-item">
                    <div class="profile-menu-icon"><i class="fa-solid fa-location-dot"></i></div>
                    <div class="profile-menu-text">ທີ່ຢູ່ຂອງຂ້ອຍ</div>
                    <i class="fa-solid fa-chevron-right profile-menu-arrow"></i>
                </a>
                <a href="#orders" class="profile-menu-item">
                    <div class="profile-menu-icon"><i class="fa-solid fa-receipt"></i></div>
                    <div class="profile-menu-text">ປະຫວັດຄຳສັ່ງ</div>
                    <i class="fa-solid fa-chevron-right profile-menu-arrow"></i>
                </a>
                <div class="profile-menu-item" onclick="editProfile()">
                    <div class="profile-menu-icon"><i class="fa-solid fa-user-pen"></i></div>
                    <div class="profile-menu-text">ແກ້ໄຂໂປຣໄຟລ໌</div>
                    <i class="fa-solid fa-chevron-right profile-menu-arrow"></i>
                </div>
                <div class="profile-menu-item" onclick="toast('ຟີເຈີຈະມາໄວໆນີ້', 'warning')">
                    <div class="profile-menu-icon"><i class="fa-solid fa-heart"></i></div>
                    <div class="profile-menu-text">ຮ້ານທີ່ມັກ</div>
                    <i class="fa-solid fa-chevron-right profile-menu-arrow"></i>
                </div>
                <div class="profile-menu-item" onclick="toast('ຟີເຈີຈະມາໄວໆນີ້', 'warning')">
                    <div class="profile-menu-icon"><i class="fa-solid fa-tag"></i></div>
                    <div class="profile-menu-text">ຄູປອງ ແລະ ໂປຣໂມຊັນ</div>
                    <i class="fa-solid fa-chevron-right profile-menu-arrow"></i>
                </div>
                <div class="profile-menu-item" onclick="toast('ຟີເຈີຈະມາໄວໆນີ້', 'warning')">
                    <div class="profile-menu-icon"><i class="fa-solid fa-headset"></i></div>
                    <div class="profile-menu-text">ຊ່ວຍເຫຼືອ</div>
                    <i class="fa-solid fa-chevron-right profile-menu-arrow"></i>
                </div>
                <div class="profile-menu-item" onclick="doLogout()">
                    <div class="profile-menu-icon" style="background:rgba(239,68,68,0.1); color:var(--danger);"><i class="fa-solid fa-right-from-bracket"></i></div>
                    <div class="profile-menu-text" style="color:var(--danger);">ອອກຈາກລະບົບ</div>
                </div>
            </div>

            <div style="text-align:center; color:var(--text-muted); font-size:0.8rem; padding:20px;">
                FoodGo v1.0.0
            </div>
        </div>
    `;
}

window.editProfile = () => {
    sheet.open({
        title: 'ແກ້ໄຂໂປຣໄຟລ໌',
        body: `
            <form id="profileForm" style="padding:8px 0;">
                <div class="input-group">
                    <input type="text" name="name" value="${currentUser.name}" placeholder="ຊື່" required>
                </div>
                <div class="input-group">
                    <input type="tel" name="phone" value="${currentUser.phone || ''}" placeholder="ເບີໂທ">
                </div>
            </form>
        `,
        footer: `
            <button class="btn-secondary" style="flex:1;" onclick="sheet.close()">ຍົກເລີກ</button>
            <button class="btn-primary" style="flex:1;" onclick="saveProfile()"><i class="fa-solid fa-save"></i> ບັນທຶກ</button>
        `
    });
};

window.saveProfile = async () => {
    const data = Object.fromEntries(new FormData($('#profileForm')));
    try {
        await api('/api/auth/me', { method: 'PUT', body: JSON.stringify(data) });
        currentUser.name = data.name;
        currentUser.phone = data.phone;
        toast('ບັນທຶກສຳເລັດ');
        sheet.close();
        renderProfile();
    } catch (e) { toast(e.message, 'error'); }
};

window.doLogout = async () => {
    if (!(await confirm('ຕ້ອງການອອກຈາກລະບົບບໍ?'))) return;
    await api('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
};

// ============ INIT ============
(async () => {
    await initUser();
    updateCartBadge();
    route();
})();
