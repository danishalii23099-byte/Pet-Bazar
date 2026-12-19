"""
PetBazaar - National Pet Buying & Selling Marketplace (India)
Flask REST API backend with JWT authentication and role-based authorization.

Roles:  admin    - manage users and all listings
        seller   - create and manage own listings ("user" account)
        customer - browse, save favourites, contact sellers

Run:
    pip install -r requirements.txt
    python app.py
API base: http://localhost:5000/api
"""
import json
import os
import re
import sqlite3
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import Flask, g, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "petbazaar.db")
SEED_PATH = os.path.join(BASE_DIR, "seed_data.json")
JWT_SECRET = os.environ.get("JWT_SECRET", "petbazaar-dev-secret-change-in-production")
TOKEN_TTL_DAYS = 7
PAYMENT_MODE = os.environ.get("PETBAZAAR_PAYMENT_MODE", "test").strip().lower()
JAZZCASH_TEST_ENABLED = PAYMENT_MODE == "test"

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})
FRONTEND_DIST = os.environ.get(
    "PETBAZAAR_FRONTEND_DIST",
    os.path.join(BASE_DIR, "frontend-dist"),
)


# ---------------------------------------------------------------- database --
def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    phone         TEXT    NOT NULL DEFAULT '',
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL CHECK (role IN ('admin','seller','customer')),
    created_at    TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS listings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT    NOT NULL,
    category    TEXT    NOT NULL CHECK (category IN ('dog','cat','bird','fish','small-pet','reptile')),
    breed       TEXT    NOT NULL,
    age_months  INTEGER NOT NULL CHECK (age_months >= 0),
    gender      TEXT    NOT NULL CHECK (gender IN ('male','female')),
    price       INTEGER NOT NULL CHECK (price >= 0),
    purpose     TEXT    NOT NULL DEFAULT 'sale' CHECK (purpose IN ('sale','adoption')),
    description TEXT    NOT NULL,
    vaccinated  INTEGER NOT NULL DEFAULT 0,
    certified   INTEGER NOT NULL DEFAULT 0,
    state       TEXT    NOT NULL,
    city        TEXT    NOT NULL,
    country     TEXT    NOT NULL DEFAULT 'IN' CHECK (country IN ('IN','PK')),
    seller_name TEXT    NOT NULL,
    seller_phone TEXT   NOT NULL,
    image       TEXT    NOT NULL,
    created_at  TEXT    NOT NULL,
    seller_id   INTEGER REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS favorites (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, listing_id)
);

CREATE TABLE IF NOT EXISTS orders (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id       INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    buyer_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    buyer_name       TEXT    NOT NULL,
    buyer_phone      TEXT    NOT NULL,
    delivery_address TEXT    NOT NULL,
    payment_method   TEXT    NOT NULL CHECK (payment_method IN ('cod','jazzcash','razorpay')),
    payment_status   TEXT    NOT NULL CHECK (payment_status IN ('cod','pending','paid')),
    order_status     TEXT    NOT NULL CHECK (order_status IN ('awaiting_payment','confirmed','cancelled')),
    subtotal         INTEGER NOT NULL,
    discount         INTEGER NOT NULL,
    total            INTEGER NOT NULL,
    coupon_code      TEXT    NOT NULL DEFAULT '',
    razorpay_order_id TEXT UNIQUE,
    created_at       TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category);
CREATE INDEX IF NOT EXISTS idx_listings_state    ON listings(state);
CREATE INDEX IF NOT EXISTS idx_listings_city     ON listings(city);
CREATE INDEX IF NOT EXISTS idx_listings_price    ON listings(price);
CREATE INDEX IF NOT EXISTS idx_listings_seller   ON listings(seller_id);
"""

DEMO_USERS = [
    # role, name, email, phone, password
    ("admin", "PetBazaar Admin", "admin@petbazaar.in", "+91 90000 00001", "admin123"),
    ("seller", "Sunrise Kennels", "seller@petbazaar.in", "+91 98200 12345", "seller123"),
    ("customer", "Aarav Sharma", "customer@petbazaar.in", "+91 98111 22334", "customer123"),
]


def init_db():
    db = sqlite3.connect(DB_PATH)
    db.executescript(SCHEMA)
    db.row_factory = sqlite3.Row

    # Migration for databases created before seller_id existed
    cols = {r["name"] for r in db.execute("PRAGMA table_info(listings)")}
    if "seller_id" not in cols:
        db.execute("ALTER TABLE listings ADD COLUMN seller_id INTEGER REFERENCES users(id)")
    if "country" not in cols:
        db.execute(
            "ALTER TABLE listings ADD COLUMN country TEXT NOT NULL DEFAULT 'IN' "
            "CHECK (country IN ('IN','PK'))"
        )
    db.execute(
        """UPDATE listings SET country='PK'
           WHERE lower(city) IN (
               'abbottabad','bahawalpur','faisalabad','gilgit','gujranwala',
               'gujrat','hyderabad (pakistan)','islamabad','karachi','lahore',
               'larkana','mardan','mingora','multan','muzaffarabad','peshawar',
               'quetta','rawalpindi','sargodha','sialkot','skardu','sukkur'
           )"""
    )
    db.commit()

    # Keep historical Razorpay rows readable while excluding that provider from new orders.
    order_sql = db.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='orders'"
    ).fetchone()["sql"]
    if "'jazzcash'" not in order_sql:
        db.execute("PRAGMA foreign_keys = OFF")
        db.execute("BEGIN IMMEDIATE")
        db.execute(
            """CREATE TABLE orders_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
                buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                buyer_name TEXT NOT NULL,
                buyer_phone TEXT NOT NULL,
                delivery_address TEXT NOT NULL,
                payment_method TEXT NOT NULL CHECK (payment_method IN ('cod','jazzcash','razorpay')),
                payment_status TEXT NOT NULL CHECK (payment_status IN ('cod','pending','paid')),
                order_status TEXT NOT NULL CHECK (order_status IN ('awaiting_payment','confirmed','cancelled')),
                subtotal INTEGER NOT NULL,
                discount INTEGER NOT NULL,
                total INTEGER NOT NULL,
                coupon_code TEXT NOT NULL DEFAULT '',
                razorpay_order_id TEXT UNIQUE,
                created_at TEXT NOT NULL
            )"""
        )
        db.execute(
            """INSERT INTO orders_new
               (id, listing_id, buyer_id, buyer_name, buyer_phone, delivery_address,
                payment_method, payment_status, order_status, subtotal, discount,
                total, coupon_code, razorpay_order_id, created_at)
               SELECT id, listing_id, buyer_id, buyer_name, buyer_phone, delivery_address,
                      payment_method, payment_status, order_status, subtotal, discount,
                      total, coupon_code, razorpay_order_id, created_at
               FROM orders"""
        )
        db.execute("DROP TABLE orders")
        db.execute("ALTER TABLE orders_new RENAME TO orders")
        db.commit()
        db.execute("PRAGMA foreign_keys = ON")

    # Seed demo accounts
    n_users = db.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"]
    seller_id = None
    if n_users == 0:
        for role, name, email, phone, password in DEMO_USERS:
            cur = db.execute(
                """INSERT INTO users (name, email, phone, password_hash, role, created_at)
                   VALUES (?,?,?,?,?,?)""",
                (name, email, phone, generate_password_hash(password), role,
                 datetime.now(timezone.utc).isoformat(timespec="seconds")),
            )
            if role == "seller":
                seller_id = cur.lastrowid

    # Seed listings
    n_listings = db.execute("SELECT COUNT(*) AS n FROM listings").fetchone()["n"]
    if n_listings == 0 and os.path.exists(SEED_PATH):
        with open(SEED_PATH, encoding="utf-8") as fh:
            seed = json.load(fh)
        if seller_id is None:
            seller_id = db.execute(
                "SELECT id FROM users WHERE role='seller' LIMIT 1").fetchone()
            seller_id = seller_id["id"] if seller_id else None
        for item in seed:
            item = {**item, "seller_id": seller_id}
            db.execute(
                """INSERT INTO listings
                   (title, category, breed, age_months, gender, price, purpose,
                    description, vaccinated, certified, state, city, country,
                    seller_name, seller_phone, image, created_at, seller_id)
                   VALUES (:title,:category,:breed,:age_months,:gender,:price,:purpose,
                           :description,:vaccinated,:certified,:state,:city,:country,
                           :seller_name,:seller_phone,:image,:created_at,:seller_id)""",
                {**item, "country": item.get("country", "IN")},
            )
    db.commit()
    db.close()


def row_to_dict(row):
    d = dict(row)
    d["vaccinated"] = bool(d["vaccinated"])
    d["certified"] = bool(d["certified"])
    if "available" in d:
        d["available"] = bool(d["available"])
    return d


def user_public(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "phone": row["phone"],
        "role": row["role"],
        "created_at": row["created_at"],
    }


# ------------------------------------------------------------ authentication --
def make_token(user):
    payload = {
        "sub": str(user["id"]),
        "role": user["role"],
        "exp": datetime.now(timezone.utc) + timedelta(days=TOKEN_TTL_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def auth_required(*roles):
    """Decorator: requires a valid Bearer token; optionally one of `roles`."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            header = request.headers.get("Authorization", "")
            token = header[7:] if header.startswith("Bearer ") else None
            if not token:
                return jsonify({"error": "Please log in to continue"}), 401
            try:
                payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            except jwt.ExpiredSignatureError:
                return jsonify({"error": "Session expired, please log in again"}), 401
            except jwt.InvalidTokenError:
                return jsonify({"error": "Invalid session token"}), 401
            user = get_db().execute(
                "SELECT * FROM users WHERE id = ?", (int(payload["sub"]),)).fetchone()
            if user is None:
                return jsonify({"error": "This account no longer exists"}), 401
            if roles and user["role"] not in roles:
                return jsonify({"error": "You do not have permission to do that"}), 403
            g.user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator


# -------------------------------------------------------------------- auth --
EMAIL_RE = re.compile(r"^[\w.+-]+@[\w-]+\.[\w.-]+$")


@app.post("/api/auth/register")
def register():
    """Public registration. New accounts can be seller or customer only."""
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    phone = str(data.get("phone", "")).strip()
    password = str(data.get("password", ""))
    role = str(data.get("role", "customer")).strip()

    errors = []
    if len(name) < 2:
        errors.append("Name is required")
    if not EMAIL_RE.match(email):
        errors.append("A valid email is required")
    if len(password) < 6:
        errors.append("Password must be at least 6 characters")
    if role not in ("seller", "customer"):
        errors.append("Role must be seller or customer")
    if errors:
        return jsonify({"error": "; ".join(errors)}), 400

    db = get_db()
    if db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        return jsonify({"error": "An account with this email already exists"}), 409

    cur = db.execute(
        """INSERT INTO users (name, email, phone, password_hash, role, created_at)
           VALUES (?,?,?,?,?,?)""",
        (name, email, phone, generate_password_hash(password), role,
         datetime.now(timezone.utc).isoformat(timespec="seconds")),
    )
    db.commit()
    user = db.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({"token": make_token(user), "user": user_public(user)}), 201


@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    user = get_db().execute(
        "SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if user is None or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Incorrect email or password"}), 401
    return jsonify({"token": make_token(user), "user": user_public(user)})


@app.get("/api/auth/me")
@auth_required()
def me():
    return jsonify({"user": user_public(g.user)})


@app.put("/api/auth/profile")
@auth_required()
def update_profile():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", g.user["name"])).strip()
    phone = str(data.get("phone", g.user["phone"])).strip()
    password = str(data.get("password", ""))
    if len(name) < 2:
        return jsonify({"error": "Name is required"}), 400
    new_hash = g.user["password_hash"]
    if password:
        if len(password) < 6:
            return jsonify({"error": "Password must be at least 6 characters"}), 400
        new_hash = generate_password_hash(password)
    db = get_db()
    db.execute("UPDATE users SET name = ?, phone = ?, password_hash = ? WHERE id = ?",
               (name, phone, new_hash, g.user["id"]))
    db.commit()
    user = db.execute("SELECT * FROM users WHERE id = ?", (g.user["id"],)).fetchone()
    return jsonify({"user": user_public(user)})


# -------------------------------------------------------------------- meta --
@app.get("/api/meta")
def meta():
    db = get_db()
    expires_before = (datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat(
        timespec="seconds")
    available_filter = """NOT EXISTS (
        SELECT 1 FROM orders o WHERE o.listing_id = listings.id
        AND (o.order_status = 'confirmed'
             OR (o.order_status = 'awaiting_payment' AND o.created_at >= ?))
    )"""
    categories = [r["category"] for r in db.execute(
        f"SELECT DISTINCT category FROM listings WHERE {available_filter} ORDER BY category",
        (expires_before,))]
    states = [r["state"] for r in db.execute(
        f"SELECT DISTINCT state FROM listings WHERE {available_filter} ORDER BY state",
        (expires_before,))]
    cities = [r["city"] for r in db.execute(
        f"SELECT DISTINCT city FROM listings WHERE {available_filter} ORDER BY city",
        (expires_before,))]
    breeds = [r["breed"] for r in db.execute(
        f"SELECT DISTINCT breed FROM listings WHERE {available_filter} ORDER BY breed",
        (expires_before,))]
    bounds = db.execute(
        f"""SELECT MIN(price) AS min_p, MAX(price) AS max_p FROM listings
            WHERE {available_filter}""",
        (expires_before,),
    ).fetchone()
    counts = {
        r["category"]: r["n"]
        for r in db.execute(
            f"""SELECT category, COUNT(*) AS n FROM listings
                WHERE {available_filter} GROUP BY category""",
            (expires_before,),
        )
    }
    return jsonify({
        "categories": categories,
        "states": states,
        "cities": cities,
        "breeds": breeds,
        "price_min": bounds["min_p"] or 0,
        "price_max": bounds["max_p"] or 100000,
        "counts": counts,
    })


# ---------------------------------------------------------------- listings --
@app.get("/api/pets")
def list_pets():
    """Search + filter + sort listings.

    Query params: q, category, breed, city, purpose,
                  min_price, max_price, vaccinated, sort (newest|price_asc|price_desc),
                  mine=1 (requires seller/admin token)
    """
    db = get_db()
    expires_before = (datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat(
        timespec="seconds")
    query = """SELECT l.* FROM listings l WHERE NOT EXISTS (
                   SELECT 1 FROM orders o WHERE o.listing_id = l.id
                   AND (o.order_status = 'confirmed'
                        OR (o.order_status = 'awaiting_payment' AND o.created_at >= ?))
               )"""
    params = [expires_before]

    if request.args.get("mine") == "1":
        header = request.headers.get("Authorization", "")
        token = header[7:] if header.startswith("Bearer ") else None
        if token:
            try:
                payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
                if payload.get("role") in ("seller", "admin"):
                    query += " AND seller_id = ?"
                    params.append(int(payload["sub"]))
            except jwt.InvalidTokenError:
                pass

    if q := request.args.get("q", "").strip():
        query += " AND (title LIKE ? OR breed LIKE ? OR description LIKE ? OR city LIKE ? OR state LIKE ?)"
        like = f"%{q}%"
        params += [like, like, like, like, like]
    if category := request.args.get("category", "").strip():
        query += " AND category = ?"
        params.append(category)
    if breed := request.args.get("breed", "").strip():
        query += " AND breed = ?"
        params.append(breed)
    if state := request.args.get("state", "").strip():
        query += " AND state = ?"
        params.append(state)
    if city := request.args.get("city", "").strip():
        query += " AND city = ?"
        params.append(city)
    if country := request.args.get("country", "").strip().upper():
        if country not in ("IN", "PK"):
            return jsonify({"error": "Country must be IN or PK"}), 400
        query += " AND country = ?"
        params.append(country)
    if purpose := request.args.get("purpose", "").strip():
        query += " AND purpose = ?"
        params.append(purpose)
    if min_price := request.args.get("min_price", "").strip():
        query += " AND price >= ?"
        params.append(int(min_price))
    if max_price := request.args.get("max_price", "").strip():
        query += " AND price <= ?"
        params.append(int(max_price))
    if request.args.get("vaccinated") in ("1", "true"):
        query += " AND vaccinated = 1"

    sorts = {
        "price_asc": "price ASC",
        "price_desc": "price DESC",
        "newest": "created_at DESC",
    }
    query += " ORDER BY " + sorts.get(request.args.get("sort", ""), sorts["newest"])
    query += " LIMIT 200"

    rows = db.execute(query, params).fetchall()
    return jsonify({"count": len(rows), "results": [row_to_dict(r) for r in rows]})


@app.get("/api/pets/<int:pet_id>")
def get_pet(pet_id):
    row = get_db().execute(
        """SELECT l.*,
                  NOT EXISTS (
                      SELECT 1 FROM orders o WHERE o.listing_id = l.id
                      AND (o.order_status = 'confirmed'
                           OR (o.order_status = 'awaiting_payment' AND o.created_at >= ?))
                  ) AS available
           FROM listings l WHERE l.id = ?""",
        ((datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat(
            timespec="seconds"), pet_id),
    ).fetchone()
    if row is None:
        return jsonify({"error": "Listing not found"}), 404
    return jsonify(row_to_dict(row))


def validate_listing(data, partial=False):
    """Returns (clean_fields, error_response)."""
    errors = []
    fields = {}

    required = ["title", "category", "breed", "age_months", "gender", "city"]
    if not partial:
        required += ["price"]

    for f in required:
        if not str(data.get(f, "")).strip():
            errors.append(f.replace("_", " ").capitalize() + " is required")
    if errors:
        return None, (jsonify({"error": "; ".join(errors)}), 400)

    fields["title"] = str(data["title"]).strip()
    fields["category"] = str(data["category"]).strip()
    fields["breed"] = str(data["breed"]).strip()
    fields["city"] = str(data["city"]).strip()
    fields["country"] = str(data.get("country", "IN")).strip().upper()

    if fields["category"] not in ("dog", "cat", "bird", "fish", "small-pet", "reptile"):
        return None, (jsonify({"error": "Invalid category"}), 400)
    if fields["country"] not in ("IN", "PK"):
        return None, (jsonify({"error": "Country must be India or Pakistan"}), 400)
    if data.get("gender") not in ("male", "female"):
        return None, (jsonify({"error": "Invalid gender"}), 400)

    purpose = str(data.get("purpose", "sale")).strip()
    if purpose not in ("sale", "adoption"):
        return None, (jsonify({"error": "Invalid purpose"}), 400)
    fields["purpose"] = purpose

    try:
        fields["age_months"] = max(0, int(data["age_months"]))
        fields["price"] = max(0, int(data.get("price", 0) or 0))
    except (TypeError, ValueError):
        return None, (jsonify({"error": "age_months and price must be numbers"}), 400)

    fields["description"] = str(data.get("description", "")).strip()
    fields["vaccinated"] = 1 if data.get("vaccinated") else 0
    fields["certified"] = 1 if data.get("certified") else 0
    return fields, None


@app.post("/api/pets")
@auth_required("seller", "admin")
def create_pet():
    """Create a listing. Sellers and admins only; ownership is recorded."""
    data = request.get_json(silent=True) or {}
    fields, err = validate_listing(data)
    if err:
        return err
    db = get_db()
    cur = db.execute(
        """INSERT INTO listings
           (title, category, breed, age_months, gender, price, purpose,
            description, vaccinated, certified, state, city, country,
            seller_name, seller_phone, image, created_at, seller_id)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            fields["title"], fields["category"], fields["breed"],
            fields["age_months"], data["gender"], fields["price"], fields["purpose"],
            fields["description"], fields["vaccinated"], fields["certified"],
            "", fields["city"], fields["country"],
            str(data.get("seller_name") or g.user["name"]).strip(),
            str(data.get("seller_phone") or g.user["phone"]).strip(),
            str(data.get("image", "/pets/default-pet.svg")),
            datetime.now(timezone.utc).isoformat(timespec="seconds"),
            g.user["id"],
        ),
    )
    db.commit()
    new = db.execute("SELECT * FROM listings WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify(row_to_dict(new)), 201


@app.put("/api/pets/<int:pet_id>")
@auth_required("seller", "admin")
def update_pet(pet_id):
    """Update a listing. Allowed for its owner (seller) or any admin."""
    db = get_db()
    row = db.execute("SELECT * FROM listings WHERE id = ?", (pet_id,)).fetchone()
    if row is None:
        return jsonify({"error": "Listing not found"}), 404
    if row["seller_id"] != g.user["id"] and g.user["role"] != "admin":
        return jsonify({"error": "You can only edit your own listings"}), 403

    data = request.get_json(silent=True) or {}
    fields, err = validate_listing(data, partial=True)
    if err:
        return err
    db.execute(
        """UPDATE listings SET title=?, category=?, breed=?, age_months=?, gender=?,
           price=?, purpose=?, description=?, vaccinated=?, certified=?, city=?, country=?
           WHERE id=?""",
        (
            fields["title"], fields["category"], fields["breed"],
            fields["age_months"], data["gender"], fields["price"], fields["purpose"],
            fields["description"], fields["vaccinated"], fields["certified"],
            fields["city"], fields["country"], pet_id,
        ),
    )
    db.commit()
    updated = db.execute("SELECT * FROM listings WHERE id = ?", (pet_id,)).fetchone()
    return jsonify(row_to_dict(updated))


@app.delete("/api/pets/<int:pet_id>")
@auth_required("seller", "admin")
def delete_pet(pet_id):
    """Delete a listing. Allowed for its owner (seller) or any admin."""
    db = get_db()
    row = db.execute("SELECT * FROM listings WHERE id = ?", (pet_id,)).fetchone()
    if row is None:
        return jsonify({"error": "Listing not found"}), 404
    if row["seller_id"] != g.user["id"] and g.user["role"] != "admin":
        return jsonify({"error": "You can only delete your own listings"}), 403
    db.execute("DELETE FROM listings WHERE id = ?", (pet_id,))
    db.commit()
    return jsonify({"deleted": pet_id})


# --------------------------------------------------------------- favourites --
@app.get("/api/favorites")
@auth_required()
def list_favorites():
    rows = get_db().execute(
        """SELECT l.* FROM favorites f JOIN listings l ON l.id = f.listing_id
           WHERE f.user_id = ? ORDER BY l.created_at DESC""",
        (g.user["id"],),
    ).fetchall()
    return jsonify({"count": len(rows),
                    "results": [row_to_dict(r) for r in rows],
                    "ids": [r["id"] for r in rows]})


@app.post("/api/favorites/<int:pet_id>")
@auth_required()
def toggle_favorite(pet_id):
    """Add/remove a listing from the current user's favourites."""
    db = get_db()
    if db.execute("SELECT 1 FROM listings WHERE id = ?", (pet_id,)).fetchone() is None:
        return jsonify({"error": "Listing not found"}), 404
    existing = db.execute(
        "SELECT 1 FROM favorites WHERE user_id = ? AND listing_id = ?",
        (g.user["id"], pet_id)).fetchone()
    if existing:
        db.execute("DELETE FROM favorites WHERE user_id = ? AND listing_id = ?",
                   (g.user["id"], pet_id))
        favorited = False
    else:
        db.execute("INSERT INTO favorites (user_id, listing_id) VALUES (?,?)",
                   (g.user["id"], pet_id))
        favorited = True
    db.commit()
    return jsonify({"favorited": favorited, "listing_id": pet_id})


# -------------------------------------------------------------------- admin --
@app.get("/api/admin/stats")
@auth_required("admin")
def admin_stats():
    db = get_db()
    users_by_role = {
        r["role"]: r["n"]
        for r in db.execute("SELECT role, COUNT(*) AS n FROM users GROUP BY role")
    }
    listings_by_category = {
        r["category"]: r["n"]
        for r in db.execute("SELECT category, COUNT(*) AS n FROM listings GROUP BY category")
    }
    totals = db.execute(
        """SELECT COUNT(*) AS listings,
                  SUM(CASE WHEN purpose='adoption' THEN 1 ELSE 0 END) AS adoptions,
                  SUM(CASE WHEN purpose='sale' THEN 1 ELSE 0 END) AS sales,
                  SUM(CASE WHEN vaccinated=1 THEN 1 ELSE 0 END) AS vaccinated
           FROM listings""").fetchone()
    recent = db.execute(
        "SELECT * FROM listings ORDER BY created_at DESC LIMIT 8").fetchall()
    return jsonify({
        "users_by_role": users_by_role,
        "users_total": sum(users_by_role.values()),
        "listings_total": totals["listings"],
        "adoptions": totals["adoptions"] or 0,
        "sales": totals["sales"] or 0,
        "vaccinated": totals["vaccinated"] or 0,
        "listings_by_category": listings_by_category,
        "recent_listings": [row_to_dict(r) for r in recent],
    })


@app.get("/api/admin/users")
@auth_required("admin")
def admin_users():
    rows = get_db().execute(
        """SELECT u.*, COUNT(l.id) AS listings
           FROM users u LEFT JOIN listings l ON l.seller_id = u.id
           GROUP BY u.id ORDER BY u.id""").fetchall()
    users = [user_public(r) for r in rows]
    for u, r in zip(users, rows):
        u["listings"] = r["listings"]
    return jsonify({"count": len(users), "results": users})


@app.delete("/api/admin/users/<int:user_id>")
@auth_required("admin")
def admin_delete_user(user_id):
    """Delete a user account and all listings they own. Cannot delete yourself."""
    if user_id == g.user["id"]:
        return jsonify({"error": "You cannot delete your own account"}), 400
    db = get_db()
    row = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        return jsonify({"error": "User not found"}), 404
    db.execute("DELETE FROM listings WHERE seller_id = ?", (user_id,))
    db.execute("DELETE FROM users WHERE id = ?", (user_id,))
    db.commit()
    return jsonify({"deleted": user_id})


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "service": "PetBazaar API"})


@app.get("/api/checkout/config")
def checkout_config():
    return jsonify({
        "cash_on_delivery_enabled": True,
        "online_enabled": JAZZCASH_TEST_ENABLED,
        "online_method": "JazzCash" if JAZZCASH_TEST_ENABLED else None,
        "online_mode": "test" if JAZZCASH_TEST_ENABLED else None,
    })


@app.post("/api/orders")
@auth_required("customer")
def create_order():
    data = request.get_json(silent=True) or {}
    try:
        listing_id = int(data.get("listing_id"))
    except (TypeError, ValueError):
        return jsonify({"error": "A valid listing_id is required"}), 400

    payment_method = str(data.get("payment_method", "")).strip().lower()
    if payment_method not in ("cod", "jazzcash"):
        return jsonify({"error": "Choose Cash on Delivery or JazzCash test checkout"}), 400
    if payment_method == "jazzcash" and not JAZZCASH_TEST_ENABLED:
        return jsonify({"error": "JazzCash test checkout is disabled"}), 400

    buyer_name = str(data.get("buyer_name", "")).strip()
    buyer_phone = str(data.get("buyer_phone", "")).strip()
    delivery_address = str(data.get("delivery_address", "")).strip()
    if len(buyer_name) < 2:
        return jsonify({"error": "Enter your name"}), 400
    if len(buyer_phone) < 7 or len(buyer_phone) > 24:
        return jsonify({"error": "Enter a valid contact number"}), 400
    if len(delivery_address) < 8:
        return jsonify({"error": "Enter a complete delivery or pickup address"}), 400

    coupon_code = str(data.get("coupon_code", "")).strip().upper()
    if coupon_code and coupon_code != "PETBAZAAR10":
        return jsonify({"error": "That launch offer code is not valid"}), 400

    db = get_db()
    now = datetime.now(timezone.utc)
    created_at = now.isoformat(timespec="seconds")
    expires_before = (now - timedelta(minutes=15)).isoformat(timespec="seconds")
    db.execute("BEGIN IMMEDIATE")
    listing = db.execute(
        "SELECT id, price, purpose, seller_id FROM listings WHERE id = ?",
        (listing_id,),
    ).fetchone()
    if listing is None:
        db.rollback()
        return jsonify({"error": "Listing not found"}), 404
    if listing["purpose"] != "sale" or listing["price"] <= 0:
        db.rollback()
        return jsonify({"error": "Checkout is available for paid sale listings only"}), 400
    if listing["seller_id"] == g.user["id"]:
        db.rollback()
        return jsonify({"error": "You cannot order your own listing"}), 400

    db.execute(
        """UPDATE orders SET order_status='cancelled'
           WHERE listing_id=? AND order_status='awaiting_payment' AND created_at < ?""",
        (listing_id, expires_before),
    )
    active = db.execute(
        """SELECT 1 FROM orders WHERE listing_id = ?
           AND order_status IN ('awaiting_payment','confirmed') LIMIT 1""",
        (listing_id,),
    ).fetchone()
    if active:
        db.rollback()
        return jsonify({"error": "This pet already has an active order"}), 409

    subtotal = listing["price"]
    discount = (subtotal + 5) // 10 if coupon_code == "PETBAZAAR10" else 0
    total = subtotal - discount
    payment_status = "cod" if payment_method == "cod" else "pending"
    order_status = "confirmed" if payment_method == "cod" else "awaiting_payment"
    cursor = db.execute(
        """INSERT INTO orders
           (listing_id, buyer_id, buyer_name, buyer_phone, delivery_address,
            payment_method, payment_status, order_status, subtotal, discount,
            total, coupon_code, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            listing_id, g.user["id"], buyer_name, buyer_phone, delivery_address,
            payment_method, payment_status, order_status, subtotal, discount,
            total, coupon_code, created_at,
        ),
    )
    order_id = cursor.lastrowid
    db.commit()

    return jsonify({
        "id": order_id,
        "payment_method": payment_method,
        "payment_status": payment_status,
        "order_status": order_status,
        "subtotal": subtotal,
        "discount": discount,
        "total": total,
        "test_mode": payment_method == "jazzcash",
    }), 201


@app.post("/api/orders/<int:order_id>/test-payment")
@auth_required("customer")
def complete_test_payment(order_id):
    if not JAZZCASH_TEST_ENABLED:
        return jsonify({"error": "JazzCash test checkout is disabled"}), 400

    db = get_db()
    db.execute("BEGIN IMMEDIATE")
    order = db.execute(
        """SELECT id, payment_method, payment_status, order_status, total, created_at
           FROM orders WHERE id = ? AND buyer_id = ?""",
        (order_id, g.user["id"]),
    ).fetchone()
    if order is None:
        db.rollback()
        return jsonify({"error": "Order not found"}), 404
    if order["payment_method"] != "jazzcash":
        db.rollback()
        return jsonify({"error": "This order is not a JazzCash test checkout"}), 400
    if order["payment_status"] == "paid" and order["order_status"] == "confirmed":
        db.commit()
        return jsonify({
            "id": order["id"],
            "payment_method": order["payment_method"],
            "payment_status": order["payment_status"],
            "order_status": order["order_status"],
            "total": order["total"],
            "test_mode": True,
        })
    if order["order_status"] != "awaiting_payment":
        db.rollback()
        return jsonify({"error": "This test payment is no longer available"}), 409

    expires_before = (
        datetime.now(timezone.utc) - timedelta(minutes=15)
    ).isoformat(timespec="seconds")
    if order["created_at"] < expires_before:
        db.execute(
            "UPDATE orders SET order_status='cancelled' WHERE id = ?",
            (order_id,),
        )
        db.commit()
        return jsonify({"error": "This test checkout has expired. Please place a new order."}), 409

    db.execute(
        """UPDATE orders SET payment_status='paid', order_status='confirmed'
           WHERE id = ?""",
        (order_id,),
    )
    db.commit()
    return jsonify({
        "id": order["id"],
        "payment_method": order["payment_method"],
        "payment_status": "paid",
        "order_status": "confirmed",
        "total": order["total"],
        "test_mode": True,
    })


init_db()


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    if os.path.isdir(FRONTEND_DIST):
        file_path = os.path.join(FRONTEND_DIST, path)
        if path and os.path.isfile(file_path):
            return send_from_directory(FRONTEND_DIST, path)
        return send_from_directory(FRONTEND_DIST, "index.html")
    return jsonify({"error": "Frontend build not found"}), 404


if __name__ == "__main__":
    host = os.environ.get("PETBAZAAR_HOST", "0.0.0.0")
    debug = os.environ.get("FLASK_DEBUG", "").lower() in ("1", "true", "yes")
    port = int(os.environ.get("PORT", "5000"))
    app.run(host=host, port=port, debug=debug)
