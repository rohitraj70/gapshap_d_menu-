# Gapshap Cafe — QR Smart Menu

A mobile-first digital menu for Gapshap Cafe, built on the MERN stack. Customers scan a table QR code, browse the menu, build a "My Selection" list, and show it at the counter — no online payment, no customer login. The owner manages the whole menu from a JWT-protected admin panel.

## Stack

- **Frontend:** React (Vite) + Tailwind CSS + Framer Motion + Lucide icons
- **Backend:** Node.js + Express + Web Push for installed-app order alerts
- **Database:** MongoDB + Mongoose
- **Auth:** JWT (admin only)
- **Images:** Cloudinary

## Project structure

```
gapshap-cafe/
├── server/            Express API
│   ├── config/db.js
│   ├── models/         User, Category, MenuItem, Order
│   ├── controllers/    auth, category, menu, order
│   ├── routes/         auth, category, menu, orders
│   ├── middleware/      JWT protect, error handler
│   ├── utils/           cloudinary, token
│   ├── seed/createAdmin.js   one-time admin creation script
│   └── server.js
├── client/            React app
│   └── src/
│       ├── components/   Navbar, SearchBar, CategoryTabs, FoodCard, FavoriteButton, AdminSidebar, ...
│       ├── pages/         Home, FoodDetails, Favorites, OrderCheckout, OrderStatus, admin/*
│       ├── context/       FavoritesContext (localStorage), AuthContext (JWT)
│       └── services/api.js
├── render.yaml         Render deploy blueprint for the API
└── README.md
```

## Local setup

### 1. Backend

```bash
cd server
cp .env.example .env   # fill in MONGO_URI, JWT_SECRET, Cloudinary keys
npm install
npm run dev             # http://localhost:5001
```

Create your first admin user (there's no public sign-up UI on purpose):

```bash
node seed/createAdmin.js
```

### 2. Frontend

```bash
cd client
cp .env.example .env   # VITE_API_URL=http://localhost:5001/api
npm install
npm run dev             # http://localhost:5173
```

Visit `http://localhost:5173` for the customer menu and `http://localhost:5173/admin/login` for the admin panel.

## API reference

### Public
| Method | Route | Description |
|---|---|---|
| GET | `/api/categories` | List categories |
| GET | `/api/menu` | List menu items — supports `?search=`, `?category=`, `?featured=`, `?available=` |
| GET | `/api/menu/:id` | Single menu item |
| GET | `/api/menu/category/:categoryId` | Items in a category |
| POST | `/api/orders` | Submit a customer order with name, phone/address or table info and order items |
| GET | `/api/orders/:id` | Fetch a submitted order to check its current status |

### Admin (Bearer token required)
| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/login` | Get a JWT |
| GET | `/api/auth/me` | Current admin profile |
| GET | `/api/orders` | View all submitted orders |
| PUT | `/api/orders/:id/status` | Confirm or decline an order |
| POST / PUT / DELETE | `/api/categories(/:id)` | Manage categories |
| POST / PUT / DELETE | `/api/menu(/:id)` | Manage menu items (multipart form for image upload) |

## Order flow

Customers can now place real orders from the app instead of only showing a list at the counter.

- If the customer is ordering outside the cafe: they enter name, phone number, and address.
- If they are in the cafe: they enter name and the table number from the QR code.
- A submitted order appears in the admin Orders screen with all item details.
- The admin can confirm or decline the order.
- The customer can then view the final status on the order-status page.

## How favorites work

The customer's "My Selection" list lives in `localStorage` via `FavoritesContext`, and the final checkout flow turns that selection into a saved order record in MongoDB. The floating button, badge count, and estimated total stay in sync across the cart experience.

## Deployment

- **Frontend → Vercel:** import the `client/` folder as the project root, set `VITE_API_URL` to your deployed API URL. `vercel.json` handles SPA routing so deep links like `/food/:id` work on refresh.
- **Backend → Render:** `render.yaml` at the repo root defines a Node web service rooted at `server/`. Set `MONGO_URI`, `JWT_SECRET`, `CLOUDINARY_*`, and `CLIENT_URL` (your Vercel URL) as environment variables in the Render dashboard.
- **Telegram order alerts:** set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in the Render backend environment. Create the bot with BotFather, start a chat with it (or add it to the group), and use that chat's ID. The server logs a configuration warning or Telegram API error if an order alert cannot be sent. For multiple destinations, use matching `TELEGRAM_BOT_TOKEN_1` / `TELEGRAM_CHAT_ID_1` pairs, or comma-separated `TELEGRAM_BOT_TOKENS` / `TELEGRAM_CHAT_IDS` lists.
- **Android order notifications:** run `cd server && npm install && npx web-push generate-vapid-keys` once. Add the generated public and private keys to Render as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, and set `VAPID_SUBJECT` to a contact such as `mailto:owner@yourdomain.com`. Keep the same key pair between deployments and never expose the private key to the client. After deploying the API, Android users can enable notifications from an order-status page in the installed app; they must grant notification permission. The regular website does not show this option.
- **Database → MongoDB Atlas:** create a free cluster, add your Render service's IP (or `0.0.0.0/0` for simplicity) to the network access list, and use the connection string as `MONGO_URI`.
- **Images → Cloudinary:** create a free account, grab your cloud name/API key/secret from the dashboard, and set them as backend env vars — uploads go straight from the admin panel to Cloudinary via `multer-storage-cloudinary`.

## Design tokens

| Token | Value |
|---|---|
| Background | `#FFF8F0` |
| Primary brown | `#6F4E37` |
| Accent orange | `#E67E22` |
| Display font | Fraunces |
| Body font | Manrope |
