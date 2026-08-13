from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import base64
import hashlib
import hmac
import logging
import os
import re
import unicodedata
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional

import bcrypt
import httpx
import jwt
from fastapi import APIRouter, Depends, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api = APIRouter(prefix="/api")

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
QP_API_KEY = os.environ.get("QUICKPAY_API_KEY", "")
QP_PRIVATE_KEY = os.environ.get("QUICKPAY_PRIVATE_KEY", "")
QP_VERSION = os.environ.get("QUICKPAY_API_VERSION", "v10")
QP_BASE = os.environ.get("QUICKPAY_BASE_URL", "https://api.quickpay.net")
PUBLIC_URL = os.environ.get("PUBLIC_URL", "").rstrip("/")

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def new_id():
    return uuid.uuid4().hex[:12]


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    repl = {"æ": "ae", "ø": "oe", "å": "aa"}
    for k, v in repl.items():
        text = text.replace(k, v)
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or new_id()


def to_ore(value) -> int:
    return int((Decimal(str(value)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


# ---------- Auth ----------

def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(pw: str, hashed: str) -> bool:
    return bcrypt.checkpw(pw.encode("utf-8"), hashed.encode("utf-8"))


def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_admin(request: Request):
    auth = request.headers.get("Authorization", "")
    token = auth[7:] if auth.startswith("Bearer ") else request.cookies.get("access_token")
    if not token:
        raise HTTPException(401, "Ikke logget ind")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Ugyldig token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(401, "Bruger ikke fundet")
    return user


class LoginIn(BaseModel):
    email: str
    password: str


@api.post("/auth/login")
async def login(payload: LoginIn, request: Request):
    email = payload.email.lower().strip()
    identifier = f"{request.client.host}:{email}"
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("count", 0) >= 5:
        locked_until = attempt.get("locked_until")
        if locked_until and locked_until > now_iso():
            raise HTTPException(429, "For mange forsøg. Prøv igen om 15 minutter.")
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {
                "$inc": {"count": 1},
                "$set": {"locked_until": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()},
            },
            upsert=True,
        )
        raise HTTPException(401, "Forkert e-mail eller adgangskode")
    await db.login_attempts.delete_one({"identifier": identifier})
    token = create_token(user["id"], user["email"])
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "name": user.get("name", "Admin")}}


@api.get("/auth/me")
async def me(admin=Depends(get_admin)):
    return admin


# ---------- Products ----------

class ProductIn(BaseModel):
    name: str
    slug: Optional[str] = None
    description: str = ""
    price: float = 0
    sale_price: Optional[float] = None
    stock: int = 0
    category: str = ""
    images: List[str] = []
    featured: bool = False
    active: bool = True


def product_out(p):
    p.pop("_id", None)
    return p


@api.get("/products")
async def list_products(category: Optional[str] = None, featured: Optional[bool] = None, q: Optional[str] = None):
    query = {"active": True}
    if category:
        query["category"] = category
    if featured:
        query["featured"] = True
    if q:
        query["name"] = {"$regex": q, "$options": "i"}
    products = await db.products.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return products


@api.get("/products/{slug}")
async def get_product(slug: str):
    p = await db.products.find_one({"slug": slug, "active": True}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Produkt ikke fundet")
    return p


@api.get("/admin/products")
async def admin_list_products(admin=Depends(get_admin)):
    return await db.products.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api.post("/admin/products")
async def create_product(payload: ProductIn, admin=Depends(get_admin)):
    slug = slugify(payload.slug or payload.name)
    if await db.products.find_one({"slug": slug}):
        slug = f"{slug}-{new_id()[:4]}"
    doc = payload.model_dump()
    doc.update({"id": new_id(), "slug": slug, "created_at": now_iso(), "updated_at": now_iso()})
    await db.products.insert_one(doc)
    return product_out(doc)


@api.put("/admin/products/{pid}")
async def update_product(pid: str, payload: ProductIn, admin=Depends(get_admin)):
    doc = payload.model_dump()
    doc["updated_at"] = now_iso()
    if payload.slug:
        doc["slug"] = slugify(payload.slug)
    result = await db.products.update_one({"id": pid}, {"$set": doc})
    if result.matched_count == 0:
        raise HTTPException(404, "Produkt ikke fundet")
    return await db.products.find_one({"id": pid}, {"_id": 0})


@api.delete("/admin/products/{pid}")
async def delete_product(pid: str, admin=Depends(get_admin)):
    result = await db.products.delete_one({"id": pid})
    if result.deleted_count == 0:
        raise HTTPException(404, "Produkt ikke fundet")
    return {"ok": True}


# ---------- Categories ----------

class CategoryIn(BaseModel):
    name: str


@api.get("/categories")
async def list_categories():
    return await db.categories.find({}, {"_id": 0}).sort("name", 1).to_list(200)


@api.post("/admin/categories")
async def create_category(payload: CategoryIn, admin=Depends(get_admin)):
    slug = slugify(payload.name)
    if await db.categories.find_one({"slug": slug}):
        raise HTTPException(400, "Kategorien findes allerede")
    doc = {"id": new_id(), "name": payload.name, "slug": slug}
    await db.categories.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/admin/categories/{cid}")
async def delete_category(cid: str, admin=Depends(get_admin)):
    await db.categories.delete_one({"id": cid})
    return {"ok": True}


# ---------- Settings ----------

DEFAULT_SETTINGS = {
    "id": "settings",
    "shop_name": "Darius Moon",
    "contact_email": "akarimabad@gmail.com",
    "shipping_price": 49.0,
    "free_shipping_over": 499.0,
    "announcement": "",
}


class SettingsIn(BaseModel):
    shop_name: str = "Darius Moon"
    contact_email: str = ""
    shipping_price: float = 49.0
    free_shipping_over: float = 499.0
    announcement: str = ""


async def get_settings():
    s = await db.settings.find_one({"id": "settings"}, {"_id": 0})
    return s or DEFAULT_SETTINGS


@api.get("/settings/public")
async def public_settings():
    s = await get_settings()
    return {
        "shop_name": s["shop_name"],
        "contact_email": s.get("contact_email", ""),
        "shipping_price": s.get("shipping_price", 49.0),
        "free_shipping_over": s.get("free_shipping_over", 499.0),
        "announcement": s.get("announcement", ""),
        "quickpay_enabled": bool(QP_API_KEY),
    }


@api.get("/admin/settings")
async def admin_get_settings(admin=Depends(get_admin)):
    s = await get_settings()
    s["quickpay_enabled"] = bool(QP_API_KEY)
    return s


@api.put("/admin/settings")
async def admin_update_settings(payload: SettingsIn, admin=Depends(get_admin)):
    doc = payload.model_dump()
    doc["id"] = "settings"
    await db.settings.update_one({"id": "settings"}, {"$set": doc}, upsert=True)
    return doc


# ---------- Media upload ----------

@api.post("/admin/upload")
async def upload_media(file: UploadFile = File(...), admin=Depends(get_admin)):
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "Filen er for stor (max 5 MB)")
    mid = new_id()
    await db.media.insert_one(
        {"id": mid, "content_type": file.content_type or "image/jpeg", "data": base64.b64encode(data).decode(), "created_at": now_iso()}
    )
    return {"url": f"/api/media/{mid}"}


@api.get("/media/{mid}")
async def get_media(mid: str):
    m = await db.media.find_one({"id": mid})
    if not m:
        raise HTTPException(404, "Ikke fundet")
    return Response(content=base64.b64decode(m["data"]), media_type=m["content_type"])


# ---------- Orders & QuickPay ----------

ORDER_STATUSES = ["pending", "paid", "shipped", "completed", "cancelled", "payment_failed"]


class CartItem(BaseModel):
    product_id: str
    quantity: int = Field(ge=1, le=99)


class Customer(BaseModel):
    name: str
    email: str
    phone: str = ""
    address: str
    postal_code: str
    city: str


class CheckoutIn(BaseModel):
    customer: Customer
    items: List[CartItem] = Field(min_length=1)


async def qp_request(method: str, path: str, body=None):
    async with httpx.AsyncClient(timeout=20) as http:
        r = await http.request(
            method,
            QP_BASE + path,
            auth=("", QP_API_KEY),
            headers={
                "Accept": "application/json",
                "Accept-Version": QP_VERSION,
                "Content-Type": "application/json",
            },
            json=body,
        )
    if r.status_code >= 400:
        logger.error("QuickPay error %s: %s", r.status_code, r.text)
        raise HTTPException(502, "QuickPay-anmodning fejlede")
    return r.json()


@api.post("/checkout")
async def create_checkout(payload: CheckoutIn):
    items = []
    subtotal = 0.0
    for item in payload.items:
        p = await db.products.find_one({"id": item.product_id, "active": True}, {"_id": 0})
        if not p:
            raise HTTPException(400, "Ukendt produkt i kurven")
        price = p.get("sale_price") or p["price"]
        subtotal += price * item.quantity
        items.append({"product_id": p["id"], "name": p["name"], "price": price, "quantity": item.quantity})

    settings = await get_settings()
    free_over = settings.get("free_shipping_over", 499.0)
    shipping = 0.0 if subtotal >= free_over else settings.get("shipping_price", 49.0)
    total = subtotal + shipping

    count = await db.orders.count_documents({})
    order_number = f"DM-{1001 + count}"
    order = {
        "id": new_id(),
        "order_number": order_number,
        "customer": payload.customer.model_dump(),
        "items": items,
        "subtotal": round(subtotal, 2),
        "shipping": round(shipping, 2),
        "total": round(total, 2),
        "currency": "DKK",
        "status": "pending",
        "quickpay_id": None,
        "created_at": now_iso(),
    }
    await db.orders.insert_one(order)

    if not QP_API_KEY:
        raise HTTPException(503, "QuickPay er ikke konfigureret endnu. Tilføj API-nøgler i backendens .env-fil.")

    payment = await qp_request("POST", "/payments", {"order_id": order_number, "currency": "DKK"})
    payment_id = payment["id"]
    link = await qp_request(
        "PUT",
        f"/payments/{payment_id}/link",
        {
            "amount": to_ore(total),
            "language": "da",
            "continue_url": f"{PUBLIC_URL}/tak/{order['id']}",
            "cancel_url": f"{PUBLIC_URL}/checkout",
            "callback_url": f"{PUBLIC_URL}/api/quickpay/callback",
            "auto_capture": True,
        },
    )
    await db.orders.update_one({"id": order["id"]}, {"$set": {"quickpay_id": payment_id}})
    return {"order_id": order["id"], "payment_url": link["url"]}


@api.get("/orders/{order_id}/status")
async def order_status(order_id: str):
    order = await db.orders.find_one({"id": order_id}, {"_id": 0, "customer.address": 0})
    if not order:
        raise HTTPException(404, "Ordre ikke fundet")
    if order.get("quickpay_id") and QP_API_KEY and order["status"] == "pending":
        try:
            payment = await qp_request("GET", f"/payments/{order['quickpay_id']}")
            if payment.get("accepted") is True:
                await db.orders.update_one({"id": order_id}, {"$set": {"status": "paid"}})
                order["status"] = "paid"
        except HTTPException:
            pass
    return {"order_id": order["id"], "order_number": order["order_number"], "status": order["status"], "total": order["total"]}


@api.post("/quickpay/callback")
async def quickpay_callback(request: Request):
    raw = await request.body()
    received = request.headers.get("QuickPay-Checksum-Sha256", "")
    expected = hmac.new(QP_PRIVATE_KEY.encode(), raw, hashlib.sha256).hexdigest()
    if not received or not hmac.compare_digest(received.lower(), expected.lower()):
        raise HTTPException(400, "Ugyldig signatur")
    if request.headers.get("QuickPay-Resource-Type") != "Payment":
        return {"ignored": True}
    payment = await request.json()
    order_number = payment.get("order_id")
    if not order_number or payment.get("currency") != "DKK":
        raise HTTPException(400, "Ugyldig payload")
    order = await db.orders.find_one({"order_number": order_number})
    if not order or order.get("quickpay_id") != payment.get("id"):
        raise HTTPException(400, "Ordre/betaling matcher ikke")
    if payment.get("accepted") is True:
        if order["status"] != "paid":
            for item in order["items"]:
                await db.products.update_one({"id": item["product_id"]}, {"$inc": {"stock": -item["quantity"]}})
        await db.orders.update_one({"order_number": order_number}, {"$set": {"status": "paid"}})
    else:
        await db.orders.update_one({"order_number": order_number}, {"$set": {"status": "payment_failed"}})
    return {"ok": True}


@api.get("/admin/orders")
async def admin_list_orders(admin=Depends(get_admin)):
    return await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)


class OrderStatusIn(BaseModel):
    status: str


@api.patch("/admin/orders/{oid}/status")
async def admin_update_order_status(oid: str, payload: OrderStatusIn, admin=Depends(get_admin)):
    if payload.status not in ORDER_STATUSES:
        raise HTTPException(400, "Ugyldig status")
    result = await db.orders.update_one({"id": oid}, {"$set": {"status": payload.status}})
    if result.matched_count == 0:
        raise HTTPException(404, "Ordre ikke fundet")
    return await db.orders.find_one({"id": oid}, {"_id": 0})


@api.delete("/admin/orders/{oid}")
async def admin_delete_order(oid: str, admin=Depends(get_admin)):
    await db.orders.delete_one({"id": oid})
    return {"ok": True}


# ---------- Contact messages ----------

class ContactIn(BaseModel):
    name: str
    email: str
    message: str


@api.post("/contact")
async def submit_contact(payload: ContactIn):
    doc = payload.model_dump()
    doc.update({"id": new_id(), "read": False, "created_at": now_iso()})
    await db.messages.insert_one(doc)
    doc.pop("_id", None)
    return {"ok": True}


@api.get("/admin/messages")
async def admin_list_messages(admin=Depends(get_admin)):
    return await db.messages.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.patch("/admin/messages/{mid}/read")
async def admin_mark_read(mid: str, admin=Depends(get_admin)):
    await db.messages.update_one({"id": mid}, {"$set": {"read": True}})
    return {"ok": True}


@api.delete("/admin/messages/{mid}")
async def admin_delete_message(mid: str, admin=Depends(get_admin)):
    await db.messages.delete_one({"id": mid})
    return {"ok": True}


# ---------- Pages (drag & drop builder) ----------

class PageIn(BaseModel):
    title: str
    slug: Optional[str] = None
    html: str = ""
    css: str = ""
    published: bool = True
    in_menu: bool = False


@api.get("/pages")
async def public_pages():
    return await db.pages.find({"published": True}, {"_id": 0, "html": 0, "css": 0}).to_list(100)


@api.get("/pages/{slug}")
async def public_page(slug: str):
    p = await db.pages.find_one({"slug": slug, "published": True}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Side ikke fundet")
    return p


@api.get("/admin/pages")
async def admin_list_pages(admin=Depends(get_admin)):
    return await db.pages.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api.get("/admin/pages/{pid}")
async def admin_get_page(pid: str, admin=Depends(get_admin)):
    p = await db.pages.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Side ikke fundet")
    return p


@api.post("/admin/pages")
async def admin_create_page(payload: PageIn, admin=Depends(get_admin)):
    slug = slugify(payload.slug or payload.title)
    if await db.pages.find_one({"slug": slug}):
        slug = f"{slug}-{new_id()[:4]}"
    doc = payload.model_dump()
    doc.update({"id": new_id(), "slug": slug, "created_at": now_iso(), "updated_at": now_iso()})
    await db.pages.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/pages/{pid}")
async def admin_update_page(pid: str, payload: PageIn, admin=Depends(get_admin)):
    doc = payload.model_dump()
    doc["updated_at"] = now_iso()
    if payload.slug:
        doc["slug"] = slugify(payload.slug)
    result = await db.pages.update_one({"id": pid}, {"$set": doc})
    if result.matched_count == 0:
        raise HTTPException(404, "Side ikke fundet")
    return await db.pages.find_one({"id": pid}, {"_id": 0})


@api.delete("/admin/pages/{pid}")
async def admin_delete_page(pid: str, admin=Depends(get_admin)):
    await db.pages.delete_one({"id": pid})
    return {"ok": True}


# ---------- Dashboard stats ----------

@api.get("/admin/stats")
async def admin_stats(admin=Depends(get_admin)):
    paid_orders = await db.orders.find({"status": {"$in": ["paid", "shipped", "completed"]}}, {"_id": 0}).to_list(5000)
    revenue = sum(o.get("total", 0) for o in paid_orders)
    return {
        "orders_total": await db.orders.count_documents({}),
        "orders_paid": len(paid_orders),
        "revenue": round(revenue, 2),
        "products": await db.products.count_documents({}),
        "unread_messages": await db.messages.count_documents({"read": False}),
        "pages": await db.pages.count_documents({}),
        "recent_orders": await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(5),
    }


# ---------- Seed ----------

SAMPLE_PRODUCTS = [
    {
        "name": "Keramikvase 'Luna'",
        "description": "Håndlavet keramikvase i bløde, organiske former. Brændt i stentøj med mat glasur. Højde 24 cm. Hver vase er unik.",
        "price": 449.0, "stock": 12, "category": "vaser", "featured": True,
        "images": ["https://images.unsplash.com/photo-1615891618972-799500c621b9?w=800&q=80"],
    },
    {
        "name": "Vase 'Aurora' med blomster",
        "description": "Hvid vase med bløde rosa toner. Perfekt til friske blomster eller som skulpturelt element i sig selv. Højde 20 cm.",
        "price": 329.0, "stock": 8, "category": "vaser", "featured": True,
        "images": ["https://images.unsplash.com/photo-1644682973669-c81e90336245?w=800&q=80"],
    },
    {
        "name": "Skulpturel vase 'Terra'",
        "description": "Nutidig keramikvase i jordfarver. Skabt til at stå alene som et kunstværk på reolen. Højde 30 cm.",
        "price": 549.0, "sale_price": 449.0, "stock": 5, "category": "keramik", "featured": True,
        "images": ["https://images.pexels.com/photos/19341648/pexels-photo-19341648.jpeg?w=800&q=80"],
    },
    {
        "name": "Vasesæt 'Nordlys' (3 stk.)",
        "description": "Minimalistisk sæt af tre keramikvaser i nuancerede neutrale toner. Smukke sammen eller hver for sig.",
        "price": 699.0, "stock": 10, "category": "interior", "featured": False,
        "images": ["https://images.pexels.com/photos/13907998/pexels-photo-13907998.jpeg?w=800&q=80"],
    },
]

SAMPLE_CATEGORIES = [
    {"name": "Vaser", "slug": "vaser"},
    {"name": "Keramik", "slug": "keramik"},
    {"name": "Interiør", "slug": "interior"},
]

SAMPLE_PAGES = [
    {
        "title": "Om Darius Moon",
        "slug": "om-os",
        "html": '<section style="max-width:760px;margin:0 auto;padding:4rem 1.5rem;font-family:Manrope,sans-serif;color:#1C1917;"><h1 style="font-family:\'Playfair Display\',serif;font-size:2.5rem;font-weight:400;margin-bottom:1.5rem;">Om Darius Moon</h1><p style="line-height:1.8;color:#57534E;margin-bottom:1rem;">Darius Moon er en lille dansk webshop med kuraterede produkter til hjemmet. Vi tror på kvalitet frem for kvantitet, og hvert produkt er udvalgt med omhu.</p><p style="line-height:1.8;color:#57534E;">Har du spørgsmål, er du altid velkommen til at skrive via vores kontaktformular.</p></section>',
        "css": "",
        "published": True, "in_menu": True,
    },
    {
        "title": "Handelsbetingelser",
        "slug": "handelsbetingelser",
        "html": '<section style="max-width:760px;margin:0 auto;padding:4rem 1.5rem;font-family:Manrope,sans-serif;color:#1C1917;"><h1 style="font-family:\'Playfair Display\',serif;font-size:2.5rem;font-weight:400;margin-bottom:1.5rem;">Handelsbetingelser</h1><h2 style="font-size:1.25rem;margin:1.5rem 0 0.5rem;">Betaling</h2><p style="line-height:1.8;color:#57534E;">Vi modtager betaling via QuickPay med Dankort, Visa og Mastercard. Beløbet hæves ved afsendelse.</p><h2 style="font-size:1.25rem;margin:1.5rem 0 0.5rem;">Levering</h2><p style="line-height:1.8;color:#57534E;">Vi sender med PostNord inden for 1-3 hverdage. Fri fragt ved køb over 499 kr.</p><h2 style="font-size:1.25rem;margin:1.5rem 0 0.5rem;">Fortrydelsesret</h2><p style="line-height:1.8;color:#57534E;">Du har 14 dages fortrydelsesret fra modtagelsen af varen.</p></section>',
        "css": "",
        "published": True, "in_menu": True,
    },
]


async def seed():
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.products.create_index("slug", unique=True)
    await db.pages.create_index("slug", unique=True)
    await db.orders.create_index("order_number", unique=True)

    email = ADMIN_EMAIL.lower()
    existing = await db.users.find_one({"email": email})
    if not existing:
        await db.users.insert_one(
            {
                "id": new_id(),
                "email": email,
                "name": "Admin",
                "role": "admin",
                "password_hash": hash_password(ADMIN_PASSWORD),
                "created_at": now_iso(),
            }
        )
    elif not verify_password(ADMIN_PASSWORD, existing["password_hash"]):
        await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}})

    if await db.settings.count_documents({}) == 0:
        await db.settings.insert_one(dict(DEFAULT_SETTINGS))

    if await db.categories.count_documents({}) == 0:
        for c in SAMPLE_CATEGORIES:
            await db.categories.insert_one({"id": new_id(), **c})

    if await db.products.count_documents({}) == 0:
        for p in SAMPLE_PRODUCTS:
            doc = {"id": new_id(), "slug": slugify(p["name"]), "sale_price": None, "active": True,
                   "created_at": now_iso(), "updated_at": now_iso(), **p}
            await db.products.insert_one(doc)

    if await db.pages.count_documents({}) == 0:
        for p in SAMPLE_PAGES:
            doc = {"id": new_id(), "created_at": now_iso(), "updated_at": now_iso(), **p}
            await db.pages.insert_one(doc)


@app.on_event("startup")
async def startup():
    await seed()


@app.on_event("shutdown")
async def shutdown():
    client.close()


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
