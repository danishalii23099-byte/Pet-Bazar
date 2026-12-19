# 🐾 PetBazaar — National Pet Buying / Selling Marketplace

A full-stack pet marketplace web application for India and Pakistan. Buy, sell and adopt pets
across cities — with search, rich filtering, listing detail pages and a
seller posting form.

**Stack:** React 18 (Vite) + Flask (Python 3) REST API + SQLite + plain CSS design system.

---

## Features

- **Home page** — hero search, live category counts, fresh listings, how-it-works, safety guidelines
- **Browse page** — filter by keyword, country, city, breed, purpose (buy / adopt), local-currency price range, vaccinated-only; sort by price or newest
- **Listing detail** — photo, badges (For Sale / For Adoption / Verified Seller / Vaccinated), full facts table, seller contact reveal, safety tips
- **Single-item customer cart** — add a listing, then place a Cash on Delivery order or use the simulated JazzCash test checkout; the `PETBAZAAR10` code gives 10% off
- **Local currencies** — India listings use INR and Pakistan listings use PKR
- **Post a listing** — validated form (client + server), posts straight to the API and redirects to the new listing
- **REST API** — `GET /api/pets` (search/filter/sort), `GET /api/pets/<id>`, `POST /api/pets`, `GET /api/meta`, `GET /api/health`
- **Seed data** — 18 realistic listings (dogs, cats, birds, fish, small pets, reptiles) across 18 Indian cities with real photos in `frontend/public/pets/`

## Authentication & roles

JWT-based login (`Authorization: Bearer <token>`, 7-day expiry) with three roles:

| Role | Can do |
|---|---|
| **admin** | Admin dashboard: stats, manage user accounts, edit/delete any listing |
| **seller** (user) | Post listings, edit/delete own listings, "My listings" page |
| **customer** | Browse, save/remove favourites, add one listing to cart, place COD orders or use the simulated JazzCash test checkout |

Seeded demo accounts (created automatically on first run):

| Role | Email | Password |
|---|---|---|
| admin | `admin@petbazaar.in` | `admin123` |
| seller | `seller@petbazaar.in` | `seller123` |
| customer | `customer@petbazaar.in` | `customer123` |

Authorization is enforced on the server (`@auth_required(...roles)` decorator) and
mirrored in the UI with route guards: `/post` and `/my-listings` require seller/admin,
`/admin` requires admin, `/favorites` requires any logged-in user, and `/cart` requires
a customer account. Admin accounts
cannot be self-registered. Passwords are hashed with Werkzeug's PBKDF2.

Auth endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`,
`PUT /api/auth/profile`; favourites: `GET /api/favorites`, `POST /api/favorites/<id>`
(toggle); admin: `GET /api/admin/stats`, `GET /api/admin/users`,
`DELETE /api/admin/users/<id>` (cascades to their listings); ownership:
`PUT /api/pets/<id>`, `DELETE /api/pets/<id>` (owner seller or admin).

## Project structure

```
petbazaar/
├── backend/
│   ├── app.py            # Flask app, SQLite schema, REST endpoints
│   ├── seed_data.json    # 18 seeded listings
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js    # dev proxy: /api -> Flask :5000
    ├── public/pets/      # listing photos + fallback SVG
    └── src/
        ├── main.jsx      # entry, router
        ├── App.jsx       # layout + routes
        ├── api.js        # API client + formatting helpers
        ├── cart.jsx      # Customer single-item cart state
        ├── styles.css    # warm coral/cream design system
        ├── components/   # Navbar, Footer, PetCard
        └── pages/        # Home, Browse, PetDetail, Cart, PostListing
```

## Getting started

### Prerequisites
- Python 3.9+
- Node.js 18 LTS or 20+ (required by the locked Vite 5 version)

Open **two terminals** in the project folder. Install dependencies once, then use the run command whenever you want to start the app.

### 1. Backend (port 5000)

In the first terminal, from the project folder:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

The first two commands create the virtual environment and install dependencies; run them only once. To start the backend again later, open a terminal in the project folder and run:

```powershell
cd backend
.\.venv\Scripts\python.exe app.py
```

The SQLite database (`petbazaar.db`) is created and seeded automatically on
first run. Delete the file to reset to seed data.

Restart the backend after updating the app. Startup migrations add listing
country data (tagging known Pakistan cities as PKR, with other existing rows
remaining INR) and preserve existing orders while updating the payment schema.

Checkout offers Cash on Delivery and a simulated JazzCash test flow. The test flow does not connect to JazzCash or charge money; it only exercises the local pending-to-paid order status transition. Set `PETBAZAAR_PAYMENT_MODE=disabled` to hide and disable the test option. No live online payments are supported.

Checkout is a marketplace demo: order and payment status are stored locally,
but sellers are not automatically notified. Buyers must contact the seller to
confirm pickup or delivery details before proceeding.

### 2. Frontend (port 3000)

In the second terminal, from the project folder:

```powershell
cd frontend
npm install
npm run dev
```

`npm install` is needed only the first time (or after dependencies change). To start the frontend again later, run:

```powershell
cd frontend
npm run dev
```

Open **http://localhost:3000**. The Vite dev server proxies `/api/*` requests to the backend on port 5000, so keep both terminals running.

### Production build (optional)

```bash
cd frontend
npm run build       # outputs dist/
npm run preview
```

For a single-origin deployment, serve `dist/` from Flask (e.g. with
`send_from_directory`) or point Nginx at `dist/` and `gunicorn app:app` for the API.

## API reference (summary)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/pets` | List/search. Params: `q, category, breed, country, city, purpose, min_price, max_price, vaccinated, sort` |
| GET | `/api/pets/<id>` | Single listing |
| POST | `/api/pets` | Create listing (JSON body) |
| GET | `/api/meta` | Categories, cities, breeds, price bounds, counts |
| GET | `/api/checkout/config` | Checkout availability and whether the JazzCash test option is enabled |
| POST | `/api/orders` | Place a COD or JazzCash test order (customer token required) |
| POST | `/api/orders/<id>/test-payment` | Simulate successful payment for a pending JazzCash test order |
| GET | `/api/health` | Liveness check |

Example:

```bash
curl "http://localhost:5000/api/pets?category=dog&city=Mumbai&sort=price_asc"
```

## Design system

Friendly warm theme — cream background (`#FFF9F2`), coral accents
(`#FF7A45` / `#E85D2A`), deep brown text (`#3D2C23`), rounded cards and soft
shadows. All styles live in `frontend/src/styles.css` with responsive
breakpoints at 980px and 640px.
