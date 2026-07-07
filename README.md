# 🍜 FoodGo - Food Delivery Mobile App

ແອັບສັ່ງອາຫານມືຖືພ້ອມ **ຕິດຕາມແຜນທີ່ສົດ** — Node.js + Express + SQLite + Leaflet

## ✨ ຄຸນສົມບັດ

- 🔐 **Auth** - Login/Register/Logout, JWT (30 ວັນ)
- 🏠 **ໜ້າຫຼັກ** - Categories, promo banners, ຮ້ານແນະນຳ, ຮ້ານທັງໝົດ
- 🔍 **ຄົ້ນຫາ** - ໂດຍຊື່ຮ້ານ ຫຼື ໝວດ, sort by rating/delivery time/fee
- 🍽 **ເມນູຮ້ານ** - Menu grouped by category, sticky category nav, popular badge
- 🛒 **ກະຕ່າ** - ເພີ່ມ/ລົບ/ປັບຈຳນວນ, ຈຳຢູ່ localStorage, ຈຳ ຄຳສັ່ງ 1 ຮ້ານຕໍ່ຄັ້ງ
- 📍 **ຢືນຢັນຄຳສັ່ງ** - Address picker, 3 payment methods (Cash/BCEL One/ONE Pay), notes
- 🗺 **ຕິດຕາມແຜນທີ່ສົດ** - Leaflet map with:
  - 🍴 Restaurant marker
  - 🏠 Destination marker
  - 🛵 **Courier ເຄື່ອນໄຫວ real-time!**
  - Timeline: ຮັບຄຳສັ່ງ → ກຳລັງເຮັດ → ຄົນຂັບກຳລັງມາ → ສົ່ງແລ້ວ
- 📋 **ປະຫວັດ** - Tab active/past, ລາຍລະອຽດຄຳສັ່ງ
- 👤 **ໂປຣໄຟລ໌** - ແກ້ໄຂຂໍ້ມູນ, ຈັດການທີ່ຢູ່
- 📍 **ທີ່ຢູ່** - CRUD ພ້ອມ **map picker** (ແຕະຈຸດຢູ່ແຜນທີ່)
- 📱 **Mobile-first** - Phone frame ຢູ່ desktop, native-like feel
- ⚡ **ບໍ່ຕ້ອງ compile** - node:sqlite built-in

## 🎨 Highlight: Live Map Tracking

ລະບົບຈຳລອງການເຄື່ອນຍ້າຍຂອງຄົນຂັບ:
- ຄຳສັ່ງໃໝ່ → `confirmed` (0-3 ນທ)
- ຮ້ານກຽມ → `preparing` (3-8 ນທ)
- ຄົນຂັບອອກ → `on_the_way` (ຫຼັງ 8 ນທ, ຄົນຂັບເຄື່ອນທີ່ຈາກຮ້ານ → ບ້ານໃນ 17 ນທ)
- ສົ່ງແລ້ວ → `delivered`

ຕຳແໜ່ງຄົນຂັບຄິດຄຳນວນຈາກ **linear interpolation** ລະຫວ່າງພິກັດຮ້ານ ແລະ ພິກັດປາຍທາງ ອັບເດດທຸກ 5 ວິນາທີ

## 🚀 ວິທີໃຊ້

**ຕ້ອງມີ Node.js 22.5+ ຫຼື 24+**

```bash
cd food
npm install
npm start
```

ເປີດ **http://localhost:3000** → Login `demo@food.com` / `demo123`

> Database `food.db` ຈະຖືກສ້າງອັດຕະໂນມັດ:
> - 2 users, 8 categories, **12 restaurants**, **60+ menu items**
> - 3 sample orders (1 preparing, 2 delivered)
> - 2 saved addresses ໃນ Vientiane
> - ພິກັດຮ້ານແລະທີ່ຢູ່ຈິງໃນວຽງຈັນ

## 📁 ໂຄງສ້າງ

```
food/
├── server.js           # Express + 25+ APIs
├── database.js         # Schema + rich seed
├── package.json
├── food.db             # Auto-created
└── public/
    ├── login.html      # Auth (login/register tabs)
    ├── index.html      # SPA shell
    ├── css/style.css   # Mobile-first design
    └── js/app.js       # Router + 8 pages
```

## 🔌 API Endpoints

### Auth
- `POST /api/auth/login` `POST /api/auth/register` `POST /api/auth/logout`
- `GET/PUT /api/auth/me`

### Public
- `GET /api/categories`
- `GET /api/restaurants` (search, cuisine, promoted, sort)
- `GET /api/restaurants/:id`
- `GET /api/restaurants/:id/menu`

### User Data
- `GET/POST /api/addresses` + `DELETE /api/addresses/:id`
- `GET /api/orders` (?status=active|past)
- `GET /api/orders/:id`
- `POST /api/orders`
- `PUT /api/orders/:id/cancel`
- `GET /api/orders/:id/tracking` ← Live courier position!

## 📊 Database Schema

```
users           - customers
addresses       - saved addresses ພ້ອມ lat/lng
categories      - cuisine types (icon + color)
restaurants     - lat/lng, delivery info, rating
menu_items      - grouped by category, popular flag
orders          - full details + courier info
order_items     - line items
```

## 🌏 ວິທີເອົາໄປໃສ່ Portfolio

1. Deploy ຟຣີໃສ່ **Railway/Render/Fly.io**
2. Push ຂຶ້ນ GitHub
3. **ຖ່າຍ mobile screenshot** — ໂຫຼດຢູ່ໂທລະສັບ ຫຼື DevTools mobile view
4. ໃສ່ໃນ Portfolio ພາຍໃຕ້ຫົວຂໍ້ **"Food Delivery App"** — ໃຊ້ຮູບ mockup phone

## 🎯 ໃຊ້ Leaflet ບໍ່ຕ້ອງ API Key

Leaflet + OpenStreetMap ຟຣີ 100%, ບໍ່ຄືກັບ Google Maps ທີ່ຕ້ອງ API key ແລະ credit card

## 🔒 Production Notes

- ປ່ຽນ `JWT_SECRET`
- ເປີດ HTTPS
- Rate limit ຢູ່ login/register
- ໃນຄວາມເປັນຈິງ: courier ຕຳແໜ່ງຄວນມາຈາກ WebSocket/GPS ຂອງ driver app
- Payment integration (BCEL One / ONE Pay APIs)

---

Made with 🍜 in Laos
