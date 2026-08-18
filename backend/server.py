from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import asyncio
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
    if payload.get("purpose") or payload.get("type"):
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
    if user.get("totp_enabled"):
        pre_token = jwt.encode(
            {"sub": user["id"], "purpose": "2fa", "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
            JWT_SECRET,
            algorithm=JWT_ALGORITHM,
        )
        return {"requires_2fa": True, "pre_token": pre_token}
    token = create_token(user["id"], user["email"])
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "name": user.get("name", "Admin")}}


@api.get("/auth/me")
async def me(admin=Depends(get_admin)):
    return admin


# ---------- 2FA (admin) ----------

import pyotp


class TwoFACodeIn(BaseModel):
    code: str


@api.get("/admin/2fa/status")
async def twofa_status(admin=Depends(get_admin)):
    user = await db.users.find_one({"id": admin["id"]})
    return {"enabled": bool(user.get("totp_enabled"))}


@api.post("/admin/2fa/setup")
async def twofa_setup(admin=Depends(get_admin)):
    user = await db.users.find_one({"id": admin["id"]})
    if user.get("totp_enabled"):
        raise HTTPException(400, "2FA er allerede aktiveret")
    secret = pyotp.random_base32()
    await db.users.update_one({"id": admin["id"]}, {"$set": {"totp_secret": secret}})
    settings = await get_settings()
    uri = pyotp.totp.TOTP(secret).provisioning_uri(name=admin["email"], issuer_name=settings.get("shop_name", "Darius Moon"))
    return {"secret": secret, "otpauth_url": uri}


@api.post("/admin/2fa/enable")
async def twofa_enable(payload: TwoFACodeIn, admin=Depends(get_admin)):
    user = await db.users.find_one({"id": admin["id"]})
    secret = user.get("totp_secret")
    if not secret:
        raise HTTPException(400, "Start 2FA-opsætningen først")
    if not pyotp.TOTP(secret).verify(payload.code.strip(), valid_window=1):
        raise HTTPException(400, "Forkert kode — prøv igen")
    await db.users.update_one({"id": admin["id"]}, {"$set": {"totp_enabled": True}})
    return {"ok": True}


@api.post("/admin/2fa/disable")
async def twofa_disable(payload: TwoFACodeIn, admin=Depends(get_admin)):
    user = await db.users.find_one({"id": admin["id"]})
    if not user.get("totp_enabled"):
        raise HTTPException(400, "2FA er ikke aktiveret")
    if not pyotp.TOTP(user.get("totp_secret", "")).verify(payload.code.strip(), valid_window=1):
        raise HTTPException(400, "Forkert kode — prøv igen")
    await db.users.update_one({"id": admin["id"]}, {"$set": {"totp_enabled": False, "totp_secret": ""}})
    return {"ok": True}


class Login2FAIn(BaseModel):
    pre_token: str
    code: str


@api.post("/auth/login/2fa")
async def login_2fa(payload: Login2FAIn):
    try:
        data = jwt.decode(payload.pre_token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Ugyldig eller udløbet 2FA-session")
    if data.get("purpose") != "2fa":
        raise HTTPException(401, "Ugyldig token")
    user = await db.users.find_one({"id": data["sub"]})
    if not user or not user.get("totp_enabled"):
        raise HTTPException(401, "Ugyldig forespørgsel")
    if not pyotp.TOTP(user.get("totp_secret", "")).verify(payload.code.strip(), valid_window=1):
        raise HTTPException(401, "Forkert kode — prøv igen")
    token = create_token(user["id"], user["email"])
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "name": user.get("name", "Admin")}}


# ---------- Customer auth (Min konto) ----------


class CustomerRegisterIn(BaseModel):
    name: str
    email: str
    password: str


def create_customer_token(account_id: str) -> str:
    return jwt.encode(
        {"sub": account_id, "type": "customer", "exp": datetime.now(timezone.utc) + timedelta(days=7)},
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )


async def get_customer(request: Request):
    auth = request.headers.get("Authorization", "")
    token = auth[7:] if auth.startswith("Bearer ") else ""
    if not token:
        raise HTTPException(401, "Ikke logget ind")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Ugyldig token")
    if payload.get("type") != "customer":
        raise HTTPException(401, "Ikke en kunde-token")
    account = await db.customer_accounts.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not account:
        raise HTTPException(401, "Konto ikke fundet")
    return account


async def try_get_customer(request: Request):
    try:
        return await get_customer(request)
    except HTTPException:
        return None


@api.post("/shop/auth/register")
async def customer_register(payload: CustomerRegisterIn):
    email = payload.email.lower().strip()
    local, _, domain = email.partition("@")
    if not local or "." not in domain:
        raise HTTPException(400, "Ugyldig e-mailadresse")
    if len(payload.password) < 8:
        raise HTTPException(400, "Adgangskoden skal være mindst 8 tegn")
    if not payload.name.strip():
        raise HTTPException(400, "Udfyld dit navn")
    if await db.customer_accounts.find_one({"email": email}):
        raise HTTPException(400, "Der findes allerede en konto med denne e-mail")
    doc = {"id": new_id(), "name": payload.name.strip(), "email": email, "password_hash": hash_password(payload.password), "created_at": now_iso()}
    await db.customer_accounts.insert_one(doc)
    return {"token": create_customer_token(doc["id"]), "user": {"id": doc["id"], "name": doc["name"], "email": email}}


@api.post("/shop/auth/login")
async def customer_login(payload: LoginIn, request: Request):
    email = payload.email.lower().strip()
    identifier = f"cust:{request.client.host}:{email}"
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("count", 0) >= 5 and attempt.get("locked_until", "") > now_iso():
        raise HTTPException(429, "For mange forsøg. Prøv igen om 15 minutter.")
    account = await db.customer_accounts.find_one({"email": email})
    if not account or not verify_password(payload.password, account["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"count": 1}, "$set": {"locked_until": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()}},
            upsert=True,
        )
        raise HTTPException(401, "Forkert e-mail eller adgangskode")
    await db.login_attempts.delete_one({"identifier": identifier})
    return {"token": create_customer_token(account["id"]), "user": {"id": account["id"], "name": account["name"], "email": email}}


class ForgotIn(BaseModel):
    email: str


class ResetIn(BaseModel):
    token: str
    password: str


@api.post("/shop/auth/forgot")
async def customer_forgot_password(payload: ForgotIn):
    email = payload.email.lower().strip()
    account = await db.customer_accounts.find_one({"email": email})
    if account:
        import secrets

        token = secrets.token_urlsafe(32)
        await db.password_reset_tokens.insert_one(
            {
                "token": token,
                "email": email,
                "used": False,
                "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat(),
                "created_at": now_iso(),
            }
        )
        settings = await get_settings()
        shop = settings.get("shop_name", "Darius Moon")
        link = f"{PUBLIC_URL}/nulstil-adgangskode?token={token}"
        try:
            await send_email(
                email,
                f"Nulstil din adgangskode — {shop}",
                "<div style='font-family:Arial,sans-serif;max-width:560px;'>"
                "<h2>Nulstil adgangskode</h2>"
                f"<p>Vi har modtaget en anmodning om at nulstille adgangskoden til din konto hos {shop}.</p>"
                f"<p><a href='{link}' style='display:inline-block;background:#1c1917;color:#fff;padding:12px 24px;text-decoration:none;'>Vælg ny adgangskode</a></p>"
                "<p style='color:#78716c;font-size:13px;'>Linket udløber om 30 minutter. Har du ikke bedt om dette, kan du ignorere mailen.</p></div>",
            )
        except Exception:
            logger.exception("Reset-mail fejlede for %s", email)
    return {"ok": True}


@api.post("/shop/auth/reset")
async def customer_reset_password(payload: ResetIn):
    if len(payload.password) < 8:
        raise HTTPException(400, "Adgangskoden skal være mindst 8 tegn")
    doc = await db.password_reset_tokens.find_one({"token": payload.token})
    if not doc or doc.get("used") or doc.get("expires_at", "") < now_iso():
        raise HTTPException(400, "Linket er ugyldigt eller udløbet — bed om et nyt")
    await db.customer_accounts.update_one({"email": doc["email"]}, {"$set": {"password_hash": hash_password(payload.password)}})
    await db.password_reset_tokens.update_one({"token": payload.token}, {"$set": {"used": True}})
    await db.login_attempts.delete_many({"identifier": {"$regex": f":{doc['email']}$"}})
    return {"ok": True}


@api.get("/shop/auth/me")
async def customer_me(account=Depends(get_customer)):
    return account


CUSTOMER_CANCELLABLE = ["pending", "paid", "processing"]


@api.get("/shop/my/courses")
async def customer_my_courses(account=Depends(get_customer)):
    enrollments = await db.enrollments.find(
        {"$or": [{"account_id": account["id"]}, {"email": account["email"]}]}, {"_id": 0}
    ).to_list(100)
    out = []
    for e in enrollments:
        c = await db.courses.find_one({"id": e["course_id"]}, {"_id": 0, "sections": 0})
        if c and c.get("published"):
            out.append({"title": c["title"], "slug": c["slug"], "image": c.get("image", ""), "enrolled_at": e.get("created_at")})
    return out


@api.get("/shop/my/orders")
async def customer_orders(account=Depends(get_customer)):
    return await db.orders.find({"customer.email": account["email"]}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api.get("/shop/my/orders/{oid}")
async def customer_order_detail(oid: str, account=Depends(get_customer)):
    order = await db.orders.find_one({"id": oid, "customer.email": account["email"]}, {"_id": 0})
    if not order:
        raise HTTPException(404, "Ordre ikke fundet")
    return order


@api.post("/shop/my/orders/{oid}/cancel")
async def customer_cancel_order(oid: str, account=Depends(get_customer)):
    order = await db.orders.find_one({"id": oid, "customer.email": account["email"]})
    if not order:
        raise HTTPException(404, "Ordre ikke fundet")
    if order.get("status") not in CUSTOMER_CANCELLABLE:
        raise HTTPException(400, "Ordren kan ikke længere annulleres — den er afsendt eller afsluttet")
    if order.get("quickpay_id") and order.get("status") == "paid":
        try:
            await qp_request("POST", f"/payments/{order['quickpay_id']}/cancel")
        except HTTPException:
            logger.warning("Kunne ikke frigive QuickPay-reservation for %s", order.get("order_number"))
    await db.orders.update_one({"id": oid}, {"$set": {"status": "cancelled", "cancelled_by": "customer", "cancelled_at": now_iso()}})
    try:
        import html as _html

        c = order.get("customer", {})
        await send_admin_notification(
            f"Ordre {order.get('order_number')} annulleret af kunde",
            "<div style='font-family:Arial,sans-serif;max-width:560px;'>"
            f"<h2>Ordre {_html.escape(str(order.get('order_number', '')))} annulleret</h2>"
            f"<p>Kunden {_html.escape(c.get('name', ''))} ({_html.escape(c.get('email', ''))}) har selv annulleret ordren."
            f"<br/>Total: {fmt_dkk(order.get('total', 0))}</p></div>",
        )
    except Exception:
        logger.exception("Admin-notifikation (annullering) fejlede")
    return {"ok": True}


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
    related_ids: List[str] = []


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
    related_ids = p.get("related_ids") or []
    p["related"] = []
    if related_ids:
        p["related"] = await db.products.find({"id": {"$in": related_ids}, "active": True}, {"_id": 0}).to_list(20)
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
    "shipping_home_enabled": True,
    "shipping_home_price": 69.0,
    "shipping_pakkeshop_enabled": True,
    "shipping_pakkeshop_price": 49.0,
    "announcement": "",
    "logo_url": "",
    "favicon_url": "",
    "color_primary": "#292524",
    "color_background": "#FAFAF9",
    "color_text": "#1C1917",
    "color_header": "#FFFFFF",
    "color_footer": "#FFFFFF",
    "contact_phone": "",
    "contact_address": "",
    "contact_postal_code": "",
    "contact_city": "",
    "contact_cvr": "",
    "notify_email": "",
    "meta_description": "",
    "og_image": "",
    "analytics_snippet": "",
    "viabill_pricetag_id": "",
    "social_links": [],
    "giftcard_amounts": [100.0, 250.0, 500.0],
    "logo_height": 32,
    "site_title": "",
    "payment_badges": [],
    "footer_text": "Kuraterede produkter til dit hjem. Kvalitet frem for kvantitet.",
    "footer_bottom": "© {year} {shop_navn} · Betaling via QuickPay",
    "courses_enabled": False,
    "shop_heading": "Shop",
    "shop_intro": "",
    "shop_columns": "4",
    "shop_show_search": True,
    "shop_show_filters": True,
    "shop_show_sort": True,
    "shop_banner_enabled": False,
    "shop_banner_image": "",
    "shop_banner_heading": "",
    "shop_banner_text": "",
    "shop_banner_button_text": "",
    "shop_banner_button_url": "/shop",
}


class SettingsIn(BaseModel):
    shop_name: str = "Darius Moon"
    contact_email: str = ""
    shipping_price: float = 49.0
    free_shipping_over: float = 499.0
    shipping_home_enabled: bool = True
    shipping_home_price: float = 69.0
    shipping_pakkeshop_enabled: bool = True
    shipping_pakkeshop_price: float = 49.0
    announcement: str = ""
    logo_url: str = ""
    favicon_url: str = ""
    color_primary: str = "#292524"
    color_background: str = "#FAFAF9"
    color_text: str = "#1C1917"
    color_header: str = "#FFFFFF"
    color_footer: str = "#FFFFFF"
    contact_phone: str = ""
    contact_address: str = ""
    contact_postal_code: str = ""
    contact_city: str = ""
    contact_cvr: str = ""
    notify_email: str = ""
    meta_description: str = ""
    og_image: str = ""
    analytics_snippet: str = ""
    viabill_pricetag_id: str = ""
    social_links: List[dict] = []
    giftcard_amounts: List[float] = [100.0, 250.0, 500.0]
    logo_height: int = 32
    site_title: str = ""
    payment_badges: List[str] = []
    footer_text: str = ""
    footer_bottom: str = ""
    courses_enabled: bool = False
    shop_heading: str = "Shop"
    shop_intro: str = ""
    shop_columns: str = "4"
    shop_show_search: bool = True
    shop_show_filters: bool = True
    shop_show_sort: bool = True
    shop_banner_enabled: bool = False
    shop_banner_image: str = ""
    shop_banner_heading: str = ""
    shop_banner_text: str = ""
    shop_banner_button_text: str = ""
    shop_banner_button_url: str = "/shop"


async def get_settings():
    s = await db.settings.find_one({"id": "settings"}, {"_id": 0})
    return {**DEFAULT_SETTINGS, **s} if s else dict(DEFAULT_SETTINGS)


@api.get("/settings/public")
async def public_settings():
    s = await get_settings()
    ints = await get_integrations()
    return {
        "shop_name": s["shop_name"],
        "contact_email": s.get("contact_email", ""),
        "shipping_price": s.get("shipping_price", 49.0),
        "free_shipping_over": s.get("free_shipping_over", 499.0),
        "shipping_home_enabled": bool(s.get("shipping_home_enabled", True)),
        "shipping_home_price": s.get("shipping_home_price", 69.0),
        "shipping_pakkeshop_enabled": bool(s.get("shipping_pakkeshop_enabled", True)),
        "shipping_pakkeshop_price": s.get("shipping_pakkeshop_price", 49.0),
        "announcement": s.get("announcement", ""),
        "logo_url": s.get("logo_url", ""),
        "favicon_url": s.get("favicon_url", ""),
        "color_primary": s.get("color_primary", "#292524"),
        "color_background": s.get("color_background", "#FAFAF9"),
        "color_text": s.get("color_text", "#1C1917"),
        "color_header": s.get("color_header", "#FFFFFF"),
        "color_footer": s.get("color_footer", "#FFFFFF"),
        "contact_phone": s.get("contact_phone", ""),
        "contact_address": s.get("contact_address", ""),
        "contact_postal_code": s.get("contact_postal_code", ""),
        "meta_description": s.get("meta_description", ""),
        "og_image": s.get("og_image", ""),
        "analytics_snippet": s.get("analytics_snippet", ""),
        "viabill_pricetag_id": s.get("viabill_pricetag_id", ""),
        "social_links": s.get("social_links", []),
        "giftcard_amounts": s.get("giftcard_amounts", [100.0, 250.0, 500.0]),
        "contact_city": s.get("contact_city", ""),
        "contact_cvr": s.get("contact_cvr", ""),
        "logo_height": s.get("logo_height", 32),
        "site_title": s.get("site_title", ""),
        "payment_badges": s.get("payment_badges", []),
        "footer_text": s.get("footer_text", ""),
        "footer_bottom": s.get("footer_bottom", ""),
        "courses_enabled": bool(s.get("courses_enabled", False)),
        "shop_heading": s.get("shop_heading", "Shop"),
        "shop_intro": s.get("shop_intro", ""),
        "shop_columns": s.get("shop_columns", "4"),
        "shop_show_search": bool(s.get("shop_show_search", True)),
        "shop_show_filters": bool(s.get("shop_show_filters", True)),
        "shop_show_sort": bool(s.get("shop_show_sort", True)),
        "shop_banner_enabled": bool(s.get("shop_banner_enabled", False)),
        "shop_banner_image": s.get("shop_banner_image", ""),
        "shop_banner_heading": s.get("shop_banner_heading", ""),
        "shop_banner_text": s.get("shop_banner_text", ""),
        "shop_banner_button_text": s.get("shop_banner_button_text", ""),
        "shop_banner_button_url": s.get("shop_banner_button_url", "/shop"),
        "quickpay_enabled": bool(ints.get("quickpay_api_key") or QP_API_KEY),
    }


@api.get("/admin/settings")
async def admin_get_settings(admin=Depends(get_admin)):
    s = await get_settings()
    ints = await get_integrations()
    s["quickpay_enabled"] = bool(ints.get("quickpay_api_key") or QP_API_KEY)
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

ORDER_STATUSES = ["pending", "paid", "processing", "shipped", "completed", "cancelled", "refunded", "payment_failed"]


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
    shipping_method: str = "home"
    pakkeshop: Optional[dict] = None
    discount_code: Optional[str] = None
    bundle_id: str = ""
    giftcard_code: str = ""


async def get_qp_keys():
    ints = await get_integrations()
    return (ints.get("quickpay_api_key") or QP_API_KEY, ints.get("quickpay_private_key") or QP_PRIVATE_KEY)


async def qp_request(method: str, path: str, body=None):
    api_key, _ = await get_qp_keys()
    async with httpx.AsyncClient(timeout=20) as http:
        r = await http.request(
            method,
            QP_BASE + path,
            auth=("", api_key),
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


async def next_order_number():
    last = await db.orders.find_one({"order_number": {"$regex": "^DM-"}}, sort=[("order_number", -1)])
    n = 1001
    if last:
        try:
            n = int(str(last.get("order_number", ""))[3:]) + 1
        except ValueError:
            pass
    return f"DM-{n}"


# ---------- Gift cards + Bundles ----------


def new_giftcard_code():
    import secrets

    return "DM-" + "-".join(secrets.token_hex(2).upper() for _ in range(3))


async def send_giftcard_email(gc, settings):
    to = gc.get("recipient_email") or gc.get("buyer_email")
    if not to:
        return
    import html as _html

    shop = settings.get("shop_name", "Darius Moon")
    msg = f"<p style='font-style:italic;color:#57534e;'>\"{_html.escape(gc['message'])}\"</p>" if gc.get("message") else ""
    await send_email(
        to,
        f"Du har fået et gavekort til {shop}",
        "<div style='font-family:Arial,sans-serif;max-width:560px;'>"
        f"<h2>Gavekort til {shop}</h2>"
        f"<p>Fra: {_html.escape(gc.get('sender_name') or 'En der holder af dig')}</p>"
        + msg
        + f"<div style='border:1px solid #d6d3d1;padding:24px;text-align:center;margin:20px 0;'>"
        f"<p style='font-size:13px;color:#78716c;margin:0;'>GAVEKORT-KODE</p>"
        f"<p style='font-size:26px;letter-spacing:2px;font-family:monospace;margin:8px 0;'>{gc['code']}</p>"
        f"<p style='font-size:20px;margin:0;'>Værdi: {fmt_dkk(gc['balance'])}</p></div>"
        f"<p style='font-size:13px;color:#57534e;'>Indløs koden i checkout på {PUBLIC_URL}. Gavekortet kan bruges over flere køb, indtil saldoen er brugt.</p></div>",
    )


class GiftCardPurchaseIn(BaseModel):
    amount: float
    sender_name: str
    sender_email: str
    recipient_name: str = ""
    recipient_email: str = ""
    message: str = ""


@api.post("/giftcards")
async def purchase_giftcard(payload: GiftCardPurchaseIn):
    settings = await get_settings()
    allowed = [float(a) for a in (settings.get("giftcard_amounts") or [100, 250, 500])]
    amount = round(float(payload.amount), 2)
    if amount not in allowed:
        raise HTTPException(400, "Ugyldigt gavekort-beløb")
    if not payload.sender_name.strip():
        raise HTTPException(400, "Udfyld dit navn")
    for em, lbl in ((payload.sender_email, "din e-mail"), (payload.recipient_email, "modtagerens e-mail")):
        if em:
            local, _, domain = em.partition("@")
            if not local or "." not in domain:
                raise HTTPException(400, f"Ugyldig {lbl}")
    order_number = await next_order_number()
    order = {
        "id": new_id(),
        "order_number": order_number,
        "customer": {"name": payload.sender_name.strip(), "email": payload.sender_email.lower().strip(), "phone": "", "address": "-", "postal_code": "0000", "city": "-"},
        "items": [{"product_id": "giftcard", "name": f"Gavekort {fmt_dkk(amount)}", "price": amount, "quantity": 1}],
        "subtotal": amount,
        "discount": 0.0,
        "shipping": 0.0,
        "total": amount,
        "status": "pending",
        "is_giftcard": True,
        "giftcard": {
            "amount": amount,
            "recipient_name": payload.recipient_name.strip(),
            "recipient_email": payload.recipient_email.lower().strip(),
            "message": payload.message.strip(),
        },
        "discount_code": "",
        "course_ids": [],
        "shipping_method": "home",
        "pakkeshop": None,
        "quickpay_id": None,
        "qp_payment_link": None,
        "created_at": now_iso(),
    }
    await db.orders.insert_one(order)
    order.pop("_id", None)
    await db.customers.update_one(
        {"email": order["customer"]["email"]},
        {"$set": {"name": order["customer"]["name"], "email": order["customer"]["email"]}, "$inc": {"orders_count": 1, "total_spent": amount}, "$setOnInsert": {"created_at": now_iso()}},
        upsert=True,
    )
    qp_api_key, _ = await get_qp_keys()
    if not qp_api_key:
        raise HTTPException(400, "QuickPay er ikke konfigureret endnu. Tilføj API-nøgler under Indstillinger → Integrationer.")
    payment = await qp_request("POST", "/payments", {"order_id": order_number, "currency": "DKK"})
    link = await qp_request(
        "PUT",
        f"/payments/{payment['id']}/link",
        {"amount": to_ore(amount), "language": "da", "continue_url": f"{PUBLIC_URL}/tak/{order['id']}", "cancel_url": f"{PUBLIC_URL}/gavekort", "callback_url": f"{PUBLIC_URL}/api/quickpay/callback", "auto_capture": True},
    )
    await db.orders.update_one({"id": order["id"]}, {"$set": {"quickpay_id": payment["id"], "qp_payment_link": link["url"]}})
    return {"payment_url": link["url"]}


@api.post("/giftcards/validate")
async def validate_giftcard(payload: dict):
    code = str(payload.get("code", "")).strip().upper()
    gc = await db.giftcards.find_one({"code": code, "active": True}, {"_id": 0, "redemptions": 0})
    if not gc:
        raise HTTPException(400, "Gavekortet blev ikke fundet eller er deaktiveret")
    return {"code": gc["code"], "balance": gc.get("balance", 0.0)}


@api.get("/admin/giftcards")
async def admin_list_giftcards(admin=Depends(get_admin)):
    return await db.giftcards.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


class GiftCardCreateIn(BaseModel):
    amount: float
    recipient_name: str = ""
    recipient_email: str = ""
    message: str = ""


@api.post("/admin/giftcards")
async def admin_create_giftcard(payload: GiftCardCreateIn, admin=Depends(get_admin)):
    if payload.amount <= 0:
        raise HTTPException(400, "Beløbet skal være over 0 kr.")
    doc = {
        "id": new_id(),
        "code": new_giftcard_code(),
        "initial_amount": round(payload.amount, 2),
        "balance": round(payload.amount, 2),
        "buyer_email": "",
        "sender_name": "Butikken",
        "recipient_name": payload.recipient_name.strip(),
        "recipient_email": payload.recipient_email.lower().strip(),
        "message": payload.message.strip(),
        "active": True,
        "redemptions": [],
        "order_id": None,
        "created_at": now_iso(),
    }
    await db.giftcards.insert_one(doc)
    doc.pop("_id", None)
    if doc["recipient_email"]:
        try:
            settings = await get_settings()
            await send_giftcard_email(doc, settings)
        except Exception:
            logger.exception("Gavekort-mail fejlede")
    return doc


class GiftCardPatchIn(BaseModel):
    active: bool


@api.patch("/admin/giftcards/{gid}")
async def admin_patch_giftcard(gid: str, payload: GiftCardPatchIn, admin=Depends(get_admin)):
    await db.giftcards.update_one({"id": gid}, {"$set": {"active": payload.active}})
    return {"ok": True}


async def ensure_giftcards(order):
    """Opret gavekort for betalte gavekort-ordrer (idempotent)."""
    for item in order.get("items", []):
        if item.get("product_id") != "giftcard":
            continue
        if await db.giftcards.find_one({"order_id": order["id"]}):
            continue
        meta = order.get("giftcard", {})
        amount = item["price"] * item.get("quantity", 1)
        doc = {
            "id": new_id(),
            "code": new_giftcard_code(),
            "initial_amount": amount,
            "balance": amount,
            "buyer_email": order["customer"]["email"],
            "sender_name": order["customer"]["name"],
            "recipient_name": meta.get("recipient_name", ""),
            "recipient_email": meta.get("recipient_email", ""),
            "message": meta.get("message", ""),
            "active": True,
            "redemptions": [],
            "order_id": order["id"],
            "created_at": now_iso(),
        }
        await db.giftcards.insert_one(doc)
        try:
            settings = await get_settings()
            await send_giftcard_email(doc, settings)
        except Exception:
            logger.exception("Gavekort-mail fejlede for ordre %s", order.get("order_number"))


async def redeem_giftcard(order):
    """Træk gavekort-beløb fra saldo ved betalt ordre (idempotent)."""
    code = order.get("giftcard_code")
    amount = order.get("giftcard_amount", 0.0)
    if not code or amount <= 0:
        return
    gc = await db.giftcards.find_one({"code": code})
    if not gc or any(r.get("order_id") == order["id"] for r in gc.get("redemptions", [])):
        return
    new_balance = round(max(0.0, gc.get("balance", 0.0) - amount), 2)
    await db.giftcards.update_one(
        {"code": code},
        {"$set": {"balance": new_balance}, "$push": {"redemptions": {"order_id": order["id"], "amount": amount, "at": now_iso()}}},
    )


class BundleIn(BaseModel):
    title: str
    slug: str = ""
    description: str = ""
    image: str = ""
    product_ids: List[str] = Field(min_length=2)
    price_type: str = "fixed"  # fixed | percent
    bundle_price: float = 0.0
    discount_percent: float = 0.0
    active: bool = True


def compute_bundle_discount(detailed_items, bundle):
    """Returnerer (discount, ok). Kræver at alle pakke-produkter er i kurven (min. 1 stk.)."""
    bset = set(bundle.get("product_ids") or [])
    bundle_items = [i for i in detailed_items if i["product_id"] in bset]
    if not bset or {i["product_id"] for i in bundle_items} != bset:
        return 0.0, False
    bundle_sum = sum(i["price"] for i in bundle_items)
    if bundle.get("price_type") == "percent":
        return round(bundle_sum * bundle.get("discount_percent", 0) / 100, 2), True
    return round(max(0.0, bundle_sum - bundle.get("bundle_price", 0.0)), 2), True


async def bundle_public(b):
    b.pop("_id", None)
    products = await db.products.find({"id": {"$in": b.get("product_ids", [])}, "active": True}, {"_id": 0, "description": 0, "stock": 0}).to_list(50)
    b["products"] = products
    normal = sum((p.get("sale_price") or p["price"]) for p in products)
    b["normal_price"] = round(normal, 2)
    if b.get("price_type") == "percent":
        b["final_price"] = round(normal * (100 - b.get("discount_percent", 0)) / 100, 2)
    else:
        b["final_price"] = round(min(normal, b.get("bundle_price", normal)), 2)
    b["saving"] = round(max(0.0, normal - b["final_price"]), 2)
    return b


@api.get("/bundles")
async def list_bundles():
    if not await db.settings.find_one({"id": "settings", "courses_enabled": True}):
        pass
    bundles = await db.bundles.find({"active": True}).to_list(100)
    return [await bundle_public(b) for b in bundles]


@api.get("/bundles/{slug}")
async def get_bundle(slug: str):
    b = await db.bundles.find_one({"slug": slug, "active": True})
    if not b:
        raise HTTPException(404, "Pakke ikke fundet")
    return await bundle_public(b)


@api.get("/admin/bundles")
async def admin_list_bundles(admin=Depends(get_admin)):
    return await db.bundles.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api.post("/admin/bundles")
async def admin_create_bundle(payload: BundleIn, admin=Depends(get_admin)):
    if payload.price_type == "percent" and not (0 < payload.discount_percent <= 90):
        raise HTTPException(400, "Procentrabat skal være mellem 0 og 90")
    if payload.price_type == "fixed" and payload.bundle_price <= 0:
        raise HTTPException(400, "Pakkepris skal være over 0 kr.")
    count = await db.products.count_documents({"id": {"$in": payload.product_ids}})
    if count != len(set(payload.product_ids)):
        raise HTTPException(400, "Ukendt produkt i pakken")
    doc = payload.model_dump()
    doc["id"] = new_id()
    doc["slug"] = slugify(doc["slug"] or doc["title"])
    doc["created_at"] = now_iso()
    await db.bundles.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/bundles/{bid}")
async def admin_update_bundle(bid: str, payload: BundleIn, admin=Depends(get_admin)):
    data = payload.model_dump()
    data["slug"] = slugify(data["slug"] or data["title"])
    await db.bundles.update_one({"id": bid}, {"$set": data})
    return await db.bundles.find_one({"id": bid}, {"_id": 0})


@api.delete("/admin/bundles/{bid}")
async def admin_delete_bundle(bid: str, admin=Depends(get_admin)):
    await db.bundles.delete_one({"id": bid})
    return {"ok": True}


class CampaignIn(BaseModel):
    name: str
    active: bool = True
    type: str = "buy_x_get_free"  # buy_x_get_free | percent_off
    applies_to: str = "all"  # all | category | products
    category: str = ""
    product_ids: List[str] = []
    buy_quantity: int = Field(default=3, ge=2, le=100)
    free_quantity: int = Field(default=1, ge=1, le=10)
    percent: float = Field(default=0.0, ge=0, le=100)


def campaign_applies(camp, item):
    if camp.get("applies_to") == "category":
        return item.get("category") == camp.get("category")
    if camp.get("applies_to") == "products":
        return item.get("product_id") in (camp.get("product_ids") or [])
    return True


def compute_campaign_discount(detailed_items, campaigns):
    best = (0.0, "")
    for camp in campaigns:
        if not camp.get("active", True):
            continue
        eligible = [i for i in detailed_items if campaign_applies(camp, i)]
        qty = sum(i["quantity"] for i in eligible)
        if camp.get("type") == "percent_off":
            if qty >= camp.get("buy_quantity", 2) and camp.get("percent", 0) > 0:
                amount = sum(i["price"] * i["quantity"] for i in eligible)
                d = round(amount * camp["percent"] / 100, 2)
                if d > best[0]:
                    best = (d, camp["name"])
        else:
            buy = camp.get("buy_quantity", 3)
            free = camp.get("free_quantity", 1)
            sets = qty // buy
            if sets > 0:
                units = sorted(i["price"] for i in eligible for _ in range(i["quantity"]))
                d = round(sum(units[: sets * free]), 2)
                if d > best[0]:
                    best = (d, camp["name"])
    return best


class CampaignCalcIn(BaseModel):
    items: List[CartItem] = Field(min_length=1)
    bundle_id: str = ""


@api.post("/campaigns/calculate")
async def calculate_campaign(payload: CampaignCalcIn):
    detailed = []
    for item in payload.items:
        p = await db.products.find_one({"id": item.product_id, "active": True}, {"_id": 0})
        if not p:
            raise HTTPException(400, "Ukendt produkt i kurven")
        detailed.append({"product_id": p["id"], "name": p["name"], "price": p.get("sale_price") or p["price"], "quantity": item.quantity, "category": p.get("category", "")})
    bundle_discount = 0.0
    bundle_title = ""
    calc_items = detailed
    if payload.bundle_id:
        bundle = await db.bundles.find_one({"id": payload.bundle_id, "active": True})
        if bundle:
            bundle_discount, bundle_ok = compute_bundle_discount(detailed, bundle)
            if bundle_ok:
                bundle_title = bundle["title"]
                calc_items = [i for i in detailed if i["product_id"] not in set(bundle.get("product_ids", []))]
            else:
                bundle_discount = 0.0
    campaigns = await db.campaigns.find({"active": True}, {"_id": 0}).to_list(100)
    discount, name = compute_campaign_discount(calc_items, campaigns)
    return {"discount": discount, "campaign_name": name, "bundle_discount": bundle_discount, "bundle_title": bundle_title, "total_discount": round(discount + bundle_discount, 2)}


@api.get("/admin/campaigns")
async def admin_list_campaigns(admin=Depends(get_admin)):
    return await db.campaigns.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api.post("/admin/campaigns")
async def admin_create_campaign(payload: CampaignIn, admin=Depends(get_admin)):
    doc = payload.model_dump()
    doc.update({"id": new_id(), "created_at": now_iso()})
    await db.campaigns.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/campaigns/{cid}")
async def admin_update_campaign(cid: str, payload: CampaignIn, admin=Depends(get_admin)):
    await db.campaigns.update_one({"id": cid}, {"$set": payload.model_dump()})
    return await db.campaigns.find_one({"id": cid}, {"_id": 0})


@api.delete("/admin/campaigns/{cid}")
async def admin_delete_campaign(cid: str, admin=Depends(get_admin)):
    await db.campaigns.delete_one({"id": cid})
    return {"ok": True}


@api.post("/checkout")
async def create_checkout(payload: CheckoutIn):
    items = []
    detailed = []
    subtotal = 0.0
    for item in payload.items:
        p = await db.products.find_one({"id": item.product_id, "active": True}, {"_id": 0})
        if not p:
            raise HTTPException(400, "Ukendt produkt i kurven")
        price = p.get("sale_price") or p["price"]
        subtotal += price * item.quantity
        items.append({"product_id": p["id"], "name": p["name"], "price": price, "quantity": item.quantity})
        detailed.append({**items[-1], "category": p.get("category", "")})

    bundle_discount = 0.0
    bundle_title = ""
    campaign_items = detailed
    if payload.bundle_id:
        bundle = await db.bundles.find_one({"id": payload.bundle_id, "active": True})
        if not bundle:
            raise HTTPException(400, "Pakken blev ikke fundet")
        bundle_discount, bundle_ok = compute_bundle_discount(detailed, bundle)
        if not bundle_ok:
            raise HTTPException(400, "Kurven mangler produkter fra pakken")
        bundle_title = bundle["title"]
        campaign_items = [i for i in detailed if i["product_id"] not in set(bundle.get("product_ids", []))]

    campaigns = await db.campaigns.find({"active": True}).to_list(100)
    campaign_discount, campaign_name = compute_campaign_discount(campaign_items, campaigns)
    discounted_base = subtotal - bundle_discount - campaign_discount

    discount_code = ""
    discount = 0.0
    if payload.discount_code:
        dc = await get_valid_discount(payload.discount_code, discounted_base)
        discount_code = dc["code"]
        discount = calc_discount(dc, discounted_base)
    total_discount = campaign_discount + discount + bundle_discount

    settings = await get_settings()
    method = payload.shipping_method
    if method not in ("home", "pakkeshop"):
        raise HTTPException(400, "Ukendt leveringsmetode")
    if method == "pakkeshop" and not settings.get("shipping_pakkeshop_enabled", True):
        raise HTTPException(400, "Pakkeshop-levering er ikke tilgængelig")
    if method == "home" and not settings.get("shipping_home_enabled", True):
        raise HTTPException(400, "Hjemmelevering er ikke tilgængelig")
    if method == "pakkeshop" and not payload.pakkeshop:
        raise HTTPException(400, "Vælg en pakkeshop")
    discounted = subtotal - total_discount
    if method == "pakkeshop":
        free_over = settings.get("free_shipping_over", 499.0)
        shipping = 0.0 if discounted >= free_over else settings.get("shipping_pakkeshop_price", 49.0)
    else:
        shipping = settings.get("shipping_home_price", 69.0)
    gift_applied = 0.0
    giftcard_code = ""
    if payload.giftcard_code:
        code = payload.giftcard_code.strip().upper()
        gc = await db.giftcards.find_one({"code": code, "active": True})
        if not gc:
            raise HTTPException(400, "Gavekortet blev ikke fundet eller er deaktiveret")
        gift_applied = round(min(gc.get("balance", 0.0), discounted + shipping), 2)
        if gift_applied <= 0:
            raise HTTPException(400, "Gavekortet er brugt op")
        giftcard_code = code
    total = discounted + shipping - gift_applied

    order_number = await next_order_number()
    order = {
        "id": new_id(),
        "order_number": order_number,
        "customer": payload.customer.model_dump(),
        "items": items,
        "subtotal": round(subtotal, 2),
        "discount_code": discount_code,
        "discount": round(total_discount, 2),
        "campaign_name": campaign_name,
        "campaign_discount": round(campaign_discount, 2),
        "bundle_id": payload.bundle_id or None,
        "bundle_title": bundle_title,
        "bundle_discount": round(bundle_discount, 2),
        "giftcard_code": giftcard_code,
        "giftcard_amount": round(gift_applied, 2),
        "shipping": round(shipping, 2),
        "total": round(total, 2),
        "currency": "DKK",
        "status": "pending",
        "shipping_method": payload.shipping_method,
        "pakkeshop": payload.pakkeshop,
        "quickpay_id": None,
        "created_at": now_iso(),
    }
    await db.orders.insert_one(order)

    cust = payload.customer.model_dump()
    cust["email"] = cust["email"].lower()
    existing_c = await db.customers.find_one({"email": cust["email"]})
    if existing_c:
        await db.customers.update_one(
            {"email": cust["email"]},
            {"$set": cust, "$inc": {"orders_count": 1, "total_spent": round(total, 2)}},
        )
    else:
        await db.customers.insert_one(
            {**cust, "id": new_id(), "orders_count": 1, "total_spent": round(total, 2), "created_at": now_iso()}
        )

    qp_api_key, _ = await get_qp_keys()
    if not qp_api_key:
        raise HTTPException(400, "QuickPay er ikke konfigureret endnu. Tilføj API-nøgler under Indstillinger → Integrationer.")

    payment = await qp_request("POST", "/payments", {"order_id": order_number, "currency": "DKK"})
    payment_id = payment["id"]
    link_body = {
        "amount": to_ore(total),
        "language": "da",
        "continue_url": f"{PUBLIC_URL}/tak/{order['id']}",
        "cancel_url": f"{PUBLIC_URL}/checkout",
        "callback_url": f"{PUBLIC_URL}/api/quickpay/callback",
        "auto_capture": False,
    }
    ints = await get_integrations()
    if ints.get("viabill_enabled"):
        link_body["payment_methods"] = "viabill,creditcard,mobilepay"
    link = await qp_request("PUT", f"/payments/{payment_id}/link", link_body)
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
                if order.get("discount_code"):
                    await db.discount_codes.update_one({"code": order["discount_code"]}, {"$inc": {"used_count": 1}})
                await ensure_enrollments(order)
                await ensure_giftcards(order)
                await redeem_giftcard(order)
                if not order.get("admin_notified"):
                    try:
                        await notify_new_order(order)
                        await db.orders.update_one({"id": order_id}, {"$set": {"admin_notified": True}})
                    except Exception:
                        logger.exception("Admin-notifikation fejlede")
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
            if order.get("discount_code"):
                await db.discount_codes.update_one({"code": order["discount_code"]}, {"$inc": {"used_count": 1}})
            await ensure_enrollments(order)
            await ensure_giftcards(order)
            await redeem_giftcard(order)
            await send_order_status_email({**order, "status": "paid"})
            if not order.get("admin_notified"):
                try:
                    await notify_new_order(order)
                except Exception:
                    logger.exception("Admin-notifikation fejlede")
        await db.orders.update_one({"order_number": order_number}, {"$set": {"status": "paid", "admin_notified": True}})
    else:
        await db.orders.update_one({"order_number": order_number}, {"$set": {"status": "payment_failed"}})
    return {"ok": True}


@api.get("/admin/orders")
async def admin_list_orders(admin=Depends(get_admin)):
    return await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)


class OrderStatusIn(BaseModel):
    status: str


QP_ACTIONS = {"completed": "capture", "cancelled": "cancel", "refunded": "refund"}


@api.patch("/admin/orders/{oid}/status")
async def admin_update_order_status(oid: str, payload: OrderStatusIn, admin=Depends(get_admin)):
    if payload.status not in ORDER_STATUSES:
        raise HTTPException(400, "Ugyldig status")
    order = await db.orders.find_one({"id": oid})
    if not order:
        raise HTTPException(404, "Ordre ikke fundet")
    warning = None
    action = QP_ACTIONS.get(payload.status)
    qp_api_key, _ = await get_qp_keys()
    if action and order.get("quickpay_id") and qp_api_key and order["status"] != payload.status:
        try:
            if action == "capture":
                await qp_request("POST", f"/payments/{order['quickpay_id']}/capture", {"amount": to_ore(order["total"])})
            elif action == "cancel":
                await qp_request("POST", f"/payments/{order['quickpay_id']}/cancel")
            elif action == "refund":
                await qp_request("POST", f"/payments/{order['quickpay_id']}/refund", {"amount": to_ore(order["total"])})
        except Exception:
            warning = f"QuickPay-{action} fejlede — status er opdateret alligevel. Tjek QuickPay Manager."
    await db.orders.update_one({"id": oid}, {"$set": {"status": payload.status}})
    updated = await db.orders.find_one({"id": oid}, {"_id": 0})
    if payload.status == "paid":
        await ensure_enrollments(updated)
        await ensure_giftcards(updated)
        await redeem_giftcard(updated)
    await send_order_status_email(updated)
    if warning:
        updated["warning"] = warning
    return updated


class RefundIn(BaseModel):
    amount: Optional[float] = None  # DKK — tom = fuld total


@api.post("/admin/orders/{oid}/refund")
async def admin_refund_order(oid: str, payload: RefundIn, admin=Depends(get_admin)):
    order = await db.orders.find_one({"id": oid})
    if not order:
        raise HTTPException(404, "Ordre ikke fundet")
    if order.get("status") not in ("paid", "shipped", "completed"):
        raise HTTPException(400, "Kun betalte ordrer kan refunderes")
    if not order.get("quickpay_id"):
        raise HTTPException(400, "Ordren har ingen QuickPay-betaling at refundere")
    amount = payload.amount if payload.amount else order["total"]
    if amount <= 0 or amount > order["total"]:
        raise HTTPException(400, "Ugyldigt beløb")
    qp_api_key, _ = await get_qp_keys()
    if not qp_api_key:
        raise HTTPException(400, "QuickPay er ikke konfigureret")
    try:
        await qp_request("POST", f"/payments/{order['quickpay_id']}/refund", {"amount": to_ore(amount)})
    except HTTPException as e:
        raise HTTPException(502, f"Refusion fejlede hos QuickPay: {e.detail}")
    full = amount >= order["total"]
    await db.orders.update_one(
        {"id": oid},
        {"$set": {"status": "refunded" if full else order["status"], "refunded_at": now_iso(), "refunded_amount": amount, "refund_full": full}},
    )
    updated = await db.orders.find_one({"id": oid}, {"_id": 0})
    if full:
        await send_order_status_email(updated)
    return updated


@api.delete("/admin/orders/{oid}")
async def admin_delete_order(oid: str, admin=Depends(get_admin)):
    await db.orders.delete_one({"id": oid})
    return {"ok": True}


# ---------- GDPR (kundedata) ----------


@api.get("/admin/customers/{email}/export")
async def admin_export_customer(email: str, admin=Depends(get_admin)):
    email = email.lower().strip()
    return {
        "email": email,
        "konto": await db.customer_accounts.find_one({"email": email}, {"_id": 0, "password_hash": 0}),
        "kundeprofil": await db.customers.find_one({"email": email}, {"_id": 0}),
        "ordrer": await db.orders.find({"customer.email": email}, {"_id": 0}).to_list(500),
        "beskeder": await db.messages.find({"email": email}, {"_id": 0}).to_list(200),
        "nyhedsbrev": await db.newsletter_subscribers.find_one({"email": email}, {"_id": 0}),
        "kursus_tilmeldinger": await db.enrollments.find({"email": email}, {"_id": 0}).to_list(200),
        "kursus_kommentarer": await db.course_comments.find({"email": email}, {"_id": 0}).to_list(200),
        "kursus_spoergsmaal": await db.course_qa.find({"email": email}, {"_id": 0}).to_list(200),
        "eksporteret": now_iso(),
    }


@api.post("/admin/customers/{email}/gdpr-delete")
async def admin_gdpr_delete(email: str, admin=Depends(get_admin)):
    email = email.lower().strip()
    await db.customer_accounts.delete_many({"email": email})
    await db.messages.delete_many({"email": email})
    await db.newsletter_subscribers.delete_many({"email": email})
    await db.enrollments.delete_many({"email": email})
    await db.customers.delete_many({"email": email})
    await db.course_comments.delete_many({"email": email})
    await db.course_qa.delete_many({"email": email})
    await db.orders.update_many(
        {"customer.email": email},
        {"$set": {"customer.name": "[Slettet]", "customer.email": "[slettet]", "customer.phone": "", "customer.address": "", "customer.postal_code": "", "customer.city": "", "gdpr_anonymized": True}},
    )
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
    try:
        import html as _html

        await send_admin_notification(
            f"Ny besked fra {payload.name}",
            "<div style='font-family:Arial,sans-serif;max-width:560px;'>"
            f"<h2>Ny kontaktbesked</h2><p><strong>{_html.escape(payload.name)}</strong> ({_html.escape(payload.email)})</p>"
            f"<p>{_html.escape(payload.message).replace(chr(10), '<br/>')}</p></div>",
        )
    except Exception:
        logger.exception("Admin-notifikation fejlede")
    doc.pop("_id", None)
    return {"ok": True}


class NewsletterIn(BaseModel):
    email: str


@api.post("/newsletter")
async def newsletter_subscribe(payload: NewsletterIn):
    email = payload.email.strip().lower()
    local, _, domain = email.partition("@")
    if not local or "." not in domain:
        raise HTTPException(400, "Ugyldig e-mailadresse")
    if not await db.newsletter_subscribers.find_one({"email": email}):
        await db.newsletter_subscribers.insert_one({"id": new_id(), "email": email, "created_at": now_iso()})
    return {"ok": True}


@api.get("/admin/newsletter")
async def admin_list_newsletter(admin=Depends(get_admin)):
    return await db.newsletter_subscribers.find({}, {"_id": 0}).sort("created_at", -1).to_list(5000)


@api.delete("/admin/newsletter/{sid}")
async def admin_delete_newsletter(sid: str, admin=Depends(get_admin)):
    await db.newsletter_subscribers.delete_one({"id": sid})
    return {"ok": True}


@api.get("/sitemap.xml")
async def sitemap():
    from fastapi.responses import Response

    products = await db.products.find({"active": True}, {"_id": 0, "slug": 1}).to_list(5000)
    pages = await db.pages.find({}, {"_id": 0, "slug": 1}).to_list(500)
    urls = ["/", "/shop", "/kontakt", "/kurser"]
    urls += [f"/produkt/{p['slug']}" for p in products]
    urls += [f"/side/{p['slug']}" for p in pages]
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    xml += "".join(f"  <url><loc>{PUBLIC_URL}{u}</loc></url>\n" for u in urls)
    xml += "</urlset>"
    return Response(content=xml, media_type="application/xml")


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


# ---------- Rabatkoder ----------

class DiscountIn(BaseModel):
    code: str
    type: str = "percent"
    value: float = 0
    min_order: float = 0
    usage_limit: Optional[int] = None
    active: bool = True


def discount_out(d):
    d.pop("_id", None)
    return d


@api.get("/admin/discounts")
async def admin_list_discounts(admin=Depends(get_admin)):
    return await db.discount_codes.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/admin/discounts")
async def admin_create_discount(payload: DiscountIn, admin=Depends(get_admin)):
    if payload.type not in ("percent", "fixed"):
        raise HTTPException(400, "Type skal være 'percent' eller 'fixed'")
    code = payload.code.strip().upper()
    if not code:
        raise HTTPException(400, "Kode mangler")
    if await db.discount_codes.find_one({"code": code}):
        raise HTTPException(400, "Rabatkoden findes allerede")
    doc = payload.model_dump()
    doc.update({"id": new_id(), "code": code, "used_count": 0, "created_at": now_iso()})
    await db.discount_codes.insert_one(doc)
    return discount_out(doc)


@api.put("/admin/discounts/{did}")
async def admin_update_discount(did: str, payload: DiscountIn, admin=Depends(get_admin)):
    doc = payload.model_dump()
    doc["code"] = doc["code"].strip().upper()
    result = await db.discount_codes.update_one({"id": did}, {"$set": doc})
    if result.matched_count == 0:
        raise HTTPException(404, "Rabatkode ikke fundet")
    return await db.discount_codes.find_one({"id": did}, {"_id": 0})


@api.delete("/admin/discounts/{did}")
async def admin_delete_discount(did: str, admin=Depends(get_admin)):
    await db.discount_codes.delete_one({"id": did})
    return {"ok": True}


def calc_discount(dc, subtotal):
    if dc["type"] == "percent":
        return round(subtotal * dc["value"] / 100, 2)
    return round(min(dc["value"], subtotal), 2)


async def get_valid_discount(code, subtotal):
    dc = await db.discount_codes.find_one({"code": code.strip().upper()})
    if not dc or not dc.get("active"):
        raise HTTPException(400, "Rabatkoden er ikke gyldig")
    if dc.get("usage_limit") and dc.get("used_count", 0) >= dc["usage_limit"]:
        raise HTTPException(400, "Rabatkoden er opbrugt")
    if subtotal < dc.get("min_order", 0):
        raise HTTPException(400, f"Rabatkoden kræver et min. køb på {dc['min_order']:g} kr.")
    return dc


class DiscountValidateIn(BaseModel):
    code: str
    subtotal: float


@api.post("/discounts/validate")
async def validate_discount(payload: DiscountValidateIn):
    dc = await get_valid_discount(payload.code, payload.subtotal)
    return {"code": dc["code"], "type": dc["type"], "value": dc["value"], "discount": calc_discount(dc, payload.subtotal)}


# ---------- Brugerkartotek (admin-brugere) ----------

class AdminUserIn(BaseModel):
    name: str
    email: str
    password: Optional[str] = None


@api.get("/admin/users")
async def admin_list_users(admin=Depends(get_admin)):
    return await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(100)


@api.post("/admin/users")
async def admin_create_user(payload: AdminUserIn, admin=Depends(get_admin)):
    email = payload.email.lower().strip()
    if not email or not payload.name.strip():
        raise HTTPException(400, "Navn og e-mail er påkrævet")
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "E-mailen er allerede i brug")
    if not payload.password or len(payload.password) < 8:
        raise HTTPException(400, "Adgangskoden skal være mindst 8 tegn")
    doc = {
        "id": new_id(),
        "name": payload.name.strip(),
        "email": email,
        "role": "admin",
        "password_hash": hash_password(payload.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    return {"id": doc["id"], "name": doc["name"], "email": doc["email"], "created_at": doc["created_at"]}


@api.put("/admin/users/{uid}")
async def admin_update_user(uid: str, payload: AdminUserIn, admin=Depends(get_admin)):
    user = await db.users.find_one({"id": uid})
    if not user:
        raise HTTPException(404, "Bruger ikke fundet")
    email = payload.email.lower().strip()
    if await db.users.find_one({"email": email, "id": {"$ne": uid}}):
        raise HTTPException(400, "E-mailen er allerede i brug")
    updates = {"name": payload.name.strip(), "email": email}
    if payload.password:
        if len(payload.password) < 8:
            raise HTTPException(400, "Adgangskoden skal være mindst 8 tegn")
        updates["password_hash"] = hash_password(payload.password)
    await db.users.update_one({"id": uid}, {"$set": updates})
    return {"id": uid, "name": payload.name.strip(), "email": email}


@api.delete("/admin/users/{uid}")
async def admin_delete_user(uid: str, admin=Depends(get_admin)):
    if uid == admin["id"]:
        raise HTTPException(400, "Du kan ikke slette din egen konto")
    if await db.users.count_documents({}) <= 1:
        raise HTTPException(400, "Der skal være mindst én admin-bruger")
    await db.users.delete_one({"id": uid})
    return {"ok": True}


# ---------- Integration keys (admin-only, aldrig eksponeret offentligt) ----------

async def get_integrations():
    return await db.integrations.find_one({"id": "integrations"}) or {}


class IntegrationsIn(BaseModel):
    gls_app_id: str = ""
    gls_public_key: str = ""
    gls_secret_key: str = ""
    gls_simulate: bool = True
    wc_url: str = ""
    wc_key: str = ""
    wc_secret: str = ""
    quickpay_api_key: str = ""
    quickpay_private_key: str = ""
    viabill_enabled: bool = False
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = ""


@api.get("/admin/integrations")
async def admin_get_integrations(admin=Depends(get_admin)):
    doc = await get_integrations()
    return {
        "gls_configured": bool(doc.get("gls_app_id") and doc.get("gls_public_key") and doc.get("gls_secret_key")),
        "gls_app_id": doc.get("gls_app_id", ""),
        "gls_simulate": doc.get("gls_simulate", True),
        "wc_configured": bool(doc.get("wc_url") and doc.get("wc_key") and doc.get("wc_secret")),
        "wc_url": doc.get("wc_url", ""),
        "quickpay_configured": bool(doc.get("quickpay_api_key") or QP_API_KEY),
        "viabill_enabled": bool(doc.get("viabill_enabled", False)),
        "smtp_configured": bool(doc.get("smtp_host") and doc.get("smtp_from_email")),
        "smtp_host": doc.get("smtp_host", ""),
        "smtp_port": doc.get("smtp_port", 587),
        "smtp_user": doc.get("smtp_user", ""),
        "smtp_from_email": doc.get("smtp_from_email", ""),
        "smtp_from_name": doc.get("smtp_from_name", ""),
    }


@api.put("/admin/integrations")
async def admin_update_integrations(payload: IntegrationsIn, admin=Depends(get_admin)):
    existing = await get_integrations()
    doc = {
        "id": "integrations",
        "gls_app_id": payload.gls_app_id or existing.get("gls_app_id", ""),
        "gls_public_key": payload.gls_public_key or existing.get("gls_public_key", ""),
        "gls_secret_key": payload.gls_secret_key or existing.get("gls_secret_key", ""),
        "gls_simulate": payload.gls_simulate,
        "wc_url": payload.wc_url or existing.get("wc_url", ""),
        "wc_key": payload.wc_key or existing.get("wc_key", ""),
        "wc_secret": payload.wc_secret or existing.get("wc_secret", ""),
        "quickpay_api_key": payload.quickpay_api_key or existing.get("quickpay_api_key", ""),
        "quickpay_private_key": payload.quickpay_private_key or existing.get("quickpay_private_key", ""),
        "viabill_enabled": payload.viabill_enabled,
        "smtp_host": payload.smtp_host or existing.get("smtp_host", ""),
        "smtp_port": payload.smtp_port or existing.get("smtp_port", 587),
        "smtp_user": payload.smtp_user or existing.get("smtp_user", ""),
        "smtp_password": payload.smtp_password or existing.get("smtp_password", ""),
        "smtp_from_email": payload.smtp_from_email or existing.get("smtp_from_email", ""),
        "smtp_from_name": payload.smtp_from_name or existing.get("smtp_from_name", ""),
    }
    await db.integrations.update_one({"id": "integrations"}, {"$set": doc}, upsert=True)
    return await admin_get_integrations()


# ---------- Konto (skift e-mail/adgangskode) ----------

class AccountIn(BaseModel):
    current_password: str
    new_email: Optional[str] = None
    new_password: Optional[str] = None


@api.put("/admin/account")
async def admin_update_account(payload: AccountIn, admin=Depends(get_admin)):
    user = await db.users.find_one({"id": admin["id"]})
    if not verify_password(payload.current_password, user["password_hash"]):
        raise HTTPException(400, "Nuværende adgangskode er forkert")
    updates = {}
    if payload.new_email:
        email = payload.new_email.lower().strip()
        if await db.users.find_one({"email": email, "id": {"$ne": user["id"]}}):
            raise HTTPException(400, "E-mailen er allerede i brug")
        updates["email"] = email
    if payload.new_password:
        if len(payload.new_password) < 8:
            raise HTTPException(400, "Adgangskoden skal være mindst 8 tegn")
        updates["password_hash"] = hash_password(payload.new_password)
    if updates:
        await db.users.update_one({"id": user["id"]}, {"$set": updates})
    return {"ok": True, "email": updates.get("email", user["email"])}


# ---------- Menuer (megamenu, placering) ----------

class MenuItem(BaseModel):
    id: str = ""
    label: str
    url: str = "/"
    children: List["MenuItem"] = []


MenuItem.model_rebuild()


class MenuIn(BaseModel):
    name: str
    placements: List[str] = []
    items: List[MenuItem] = []


@api.get("/menus")
async def public_menus():
    return await db.menus.find({}, {"_id": 0}).to_list(50)


@api.post("/admin/menus")
async def admin_create_menu(payload: MenuIn, admin=Depends(get_admin)):
    doc = payload.model_dump()
    doc.update({"id": new_id(), "created_at": now_iso()})
    await db.menus.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/menus/{mid}")
async def admin_update_menu(mid: str, payload: MenuIn, admin=Depends(get_admin)):
    result = await db.menus.update_one({"id": mid}, {"$set": payload.model_dump()})
    if result.matched_count == 0:
        raise HTTPException(404, "Menu ikke fundet")
    return await db.menus.find_one({"id": mid}, {"_id": 0})


@api.delete("/admin/menus/{mid}")
async def admin_delete_menu(mid: str, admin=Depends(get_admin)):
    await db.menus.delete_one({"id": mid})
    return {"ok": True}


# ---------- Kunder ----------

@api.get("/admin/customers")
async def admin_list_customers(admin=Depends(get_admin)):
    return await db.customers.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)


# ---------- GLS Pakkeshops (offentlig søgning) ----------

async def fetch_gls_shops(zip_code):
    soap = ('<?xml version="1.0" encoding="utf-8"?>'
            '<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">'
            f'<soap:Body><GetParcelShopsInZipcode xmlns="http://gls.dk/webservices/"><zipcode>{zip_code}</zipcode></GetParcelShopsInZipcode></soap:Body></soap:Envelope>')
    try:
        async with httpx.AsyncClient(timeout=60) as http:
            r = await http.post(
                "https://gls.dk/webservices_v2/wsPakkeshop.asmx",
                content=soap,
                headers={"Content-Type": "text/xml; charset=utf-8", "SOAPAction": "http://gls.dk/webservices/GetParcelShopsInZipcode"},
            )
        if r.status_code != 200:
            logger.error("GLS SOAP error %s: %s", r.status_code, r.text[:300])
            return []
        import xml.etree.ElementTree as ET

        root = ET.fromstring(r.content)

        def find(node, name):
            for c in node.iter():
                if c.tag.endswith(name):
                    return c.text or ""
            return ""

        shops = []
        for p in root.iter():
            if p.tag.endswith("PakkeshopData"):
                num = find(p, "Number")
                if not num:
                    continue
                shops.append({
                    "number": num,
                    "name": find(p, "CompanyName"),
                    "street": find(p, "Streetname"),
                    "zip_code": find(p, "ZipCode"),
                    "city": find(p, "CityName"),
                })
        return shops
    except Exception as e:
        logger.error("GLS fetch failed: %s", e)
        return []


@api.get("/pakkeshops")
async def pakkeshops(postal_code: str):
    z = postal_code.strip().replace(" ", "")
    if not (z.isdigit() and len(z) == 4):
        raise HTTPException(400, "Postnummer skal være 4 cifre")
    shops = await fetch_gls_shops(z)
    if not shops:
        # prøv nærliggende postnumre hvis zippet ikke selv har shops
        for delta in (1, -1, 2, -2, 3, -3, 5, -5, 10, -10):
            shops = await fetch_gls_shops(str(int(z) + delta).zfill(4))
            if shops:
                break
    return shops[:20]


# ---------- GLS Click & Ship labels ----------

def gls_auth(username, secret, body=""):
    digest = hmac.new(secret.encode(), (username + body).encode(), hashlib.sha256).digest()
    return (username, base64.b64encode(digest).decode().rstrip("="))


@api.post("/admin/orders/{oid}/label")
async def admin_create_label(oid: str, admin=Depends(get_admin)):
    import json as _json

    order = await db.orders.find_one({"id": oid})
    if not order:
        raise HTTPException(404, "Ordre ikke fundet")
    if order.get("label_data"):
        return {"tracking_id": order.get("tracking_id", ""), "already_created": True}
    ints = await get_integrations()
    if not (ints.get("gls_app_id") and ints.get("gls_public_key") and ints.get("gls_secret_key")):
        raise HTTPException(400, "GLS-nøgler mangler. Tilføj dem under Indstillinger → Integrationer.")
    shipment = {
        "ClientReferenceCode": order["order_number"],
        "ShipmentDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "Consignee": {
            "Name": order["customer"]["name"],
            "Email": order["customer"]["email"],
            "Street": order["customer"].get("address", ""),
            "ZipCode": order["customer"].get("postal_code", ""),
            "City": order["customer"].get("city", ""),
            "CountryCode": "DK",
        },
        "Parcels": [{"Weight": 1.0}],
    }
    if order.get("pakkeshop"):
        shipment["Services"] = {"ShopDelivery": order["pakkeshop"]["number"]}
    body = _json.dumps(shipment, separators=(",", ":"), ensure_ascii=False)
    headers = {"X-APPID": ints["gls_app_id"], "Content-Type": "application/json"}
    if ints.get("gls_simulate", True):
        headers["X_SIMULATE"] = "1"
    async with httpx.AsyncClient(timeout=30) as http:
        r = await http.post(
            "https://clickandshipapi.gls.dk/v3/shipments/",
            content=body,
            headers=headers,
            auth=gls_auth(ints["gls_public_key"], ints["gls_secret_key"], body),
        )
    if r.status_code >= 400:
        logger.error("GLS shipment error %s: %s", r.status_code, r.text)
        raise HTTPException(502, f"GLS-anmodning fejlede ({r.status_code})")
    data = r.json() if r.content else {}
    shipment_id = data.get("ShipmentId") or data.get("id")
    tracking = data.get("TrackingId", "")
    label = data.get("PDF") or data.get("label") or ""
    await db.orders.update_one(
        {"id": oid},
        {"$set": {"gls_shipment_id": shipment_id, "tracking_id": tracking, "label_data": label, "status": "shipped"}},
    )
    return {"tracking_id": tracking, "has_label": bool(label)}


@api.get("/admin/orders/{oid}/label")
async def admin_get_label(oid: str, admin=Depends(get_admin)):
    order = await db.orders.find_one({"id": oid})
    if not order or not order.get("label_data"):
        raise HTTPException(404, "Ingen label oprettet endnu")
    return Response(content=base64.b64decode(order["label_data"]), media_type="application/pdf")


# ---------- WooCommerce import ----------

WC_STATUS_MAP = {"completed": "completed", "processing": "paid", "on-hold": "paid", "pending": "pending", "cancelled": "cancelled", "refunded": "cancelled", "failed": "payment_failed"}


def strip_html(text):
    return re.sub(r"<[^>]+>", "", text or "").replace("&nbsp;", " ").strip()


def fnum(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


async def wc_get(http, ints, resource, page):
    url = f"{ints['wc_url'].rstrip('/')}/wp-json/wc/v3/{resource}"
    r = await http.get(url, auth=(ints["wc_key"], ints["wc_secret"]), params={"per_page": 100, "page": page}, timeout=60)
    r.raise_for_status()
    return r.json()


async def run_wc_import():
    ints = await get_integrations()
    counts = {"categories": 0, "products": 0, "customers": 0, "orders": 0}
    try:
        async with httpx.AsyncClient() as http:
            cat_map = {}
            page = 1
            while True:
                rows = await wc_get(http, ints, "products/categories", page)
                if not rows:
                    break
                for c in rows:
                    slug = slugify(c["name"])
                    if not await db.categories.find_one({"slug": slug}):
                        await db.categories.insert_one({"id": new_id(), "name": c["name"], "slug": slug})
                    cat_map[c["id"]] = slug
                    counts["categories"] += 1
                if len(rows) < 100:
                    break
                page += 1

            page = 1
            while True:
                rows = await wc_get(http, ints, "products", page)
                if not rows:
                    break
                for p in rows:
                    images = []
                    for img in (p.get("images") or [])[:5]:
                        try:
                            ir = await http.get(img["src"], timeout=60, follow_redirects=True)
                            if ir.status_code == 200 and len(ir.content) < 5 * 1024 * 1024:
                                mid = new_id()
                                await db.media.insert_one({
                                    "id": mid,
                                    "content_type": ir.headers.get("content-type", "image/jpeg"),
                                    "data": base64.b64encode(ir.content).decode(),
                                    "created_at": now_iso(),
                                })
                                images.append(f"/api/media/{mid}")
                        except Exception:
                            pass
                    cat_slug = cat_map.get((p.get("categories") or [{}])[0].get("id"), "")
                    stock = p.get("stock_quantity") or 0
                    if p.get("stock_status") == "outofstock":
                        stock = 0
                    doc = {
                        "name": p.get("name", "Produkt"),
                        "slug": slugify(p.get("name", "produkt")) + f"-{p['id']}",
                        "description": strip_html(p.get("description") or p.get("short_description")),
                        "price": fnum(p.get("regular_price")) or fnum(p.get("price")) or 0,
                        "sale_price": fnum(p.get("sale_price")),
                        "stock": stock,
                        "category": cat_slug,
                        "images": images,
                        "featured": bool(p.get("featured")),
                        "active": p.get("status") == "publish",
                        "wc_id": p["id"],
                        "updated_at": now_iso(),
                    }
                    await db.products.update_one(
                        {"wc_id": p["id"]},
                        {"$set": doc, "$setOnInsert": {"id": new_id(), "created_at": now_iso()}},
                        upsert=True,
                    )
                    counts["products"] += 1
                if len(rows) < 100:
                    break
                page += 1

            page = 1
            while True:
                try:
                    rows = await wc_get(http, ints, "customers", page)
                except Exception:
                    break
                if not rows:
                    break
                for c in rows:
                    email = (c.get("email") or "").lower()
                    if not email:
                        continue
                    b = c.get("billing") or {}
                    doc = {
                        "name": f"{c.get('first_name', '')} {c.get('last_name', '')}".strip() or email,
                        "email": email,
                        "phone": b.get("phone", ""),
                        "address": b.get("address_1", ""),
                        "postal_code": b.get("postcode", ""),
                        "city": b.get("city", ""),
                        "wc_id": c["id"],
                    }
                    await db.customers.update_one(
                        {"email": email},
                        {"$set": doc, "$setOnInsert": {"id": new_id(), "orders_count": 0, "total_spent": 0, "created_at": now_iso()}},
                        upsert=True,
                    )
                    counts["customers"] += 1
                if len(rows) < 100:
                    break
                page += 1

            page = 1
            while True:
                try:
                    rows = await wc_get(http, ints, "orders", page)
                except Exception:
                    break
                if not rows:
                    break
                for o in rows:
                    b = o.get("billing") or {}
                    email = (b.get("email") or "").lower()
                    items = [
                        {"product_id": "", "name": li.get("name", ""), "price": fnum(li.get("price")) or 0, "quantity": li.get("quantity", 1)}
                        for li in o.get("line_items", [])
                    ]
                    doc = {
                        "order_number": f"WC-{o.get('number', o['id'])}",
                        "customer": {
                            "name": f"{b.get('first_name', '')} {b.get('last_name', '')}".strip(),
                            "email": email,
                            "phone": b.get("phone", ""),
                            "address": b.get("address_1", ""),
                            "postal_code": b.get("postcode", ""),
                            "city": b.get("city", ""),
                        },
                        "items": items,
                        "subtotal": fnum(o.get("total")) or 0,
                        "shipping": fnum(o.get("shipping_total")) or 0,
                        "total": fnum(o.get("total")) or 0,
                        "currency": o.get("currency", "DKK"),
                        "status": WC_STATUS_MAP.get(o.get("status"), "completed"),
                        "quickpay_id": None,
                        "wc_id": o["id"],
                    }
                    await db.orders.update_one(
                        {"wc_id": o["id"]},
                        {"$set": doc, "$setOnInsert": {"id": new_id(), "created_at": o.get("date_created") or now_iso()}},
                        upsert=True,
                    )
                    if email:
                        await db.customers.update_one(
                            {"email": email},
                            {"$setOnInsert": {"id": new_id(), "name": doc["customer"]["name"], "created_at": now_iso()}},
                            upsert=True,
                        )
                    counts["orders"] += 1
                if len(rows) < 100:
                    break
                page += 1

            # Genberegn kundestatistik ud fra ordrer
            async for c in db.customers.find({}, {"_id": 0, "email": 1}):
                orders = await db.orders.find({"customer.email": c["email"]}).to_list(1000)
                await db.customers.update_one(
                    {"email": c["email"]},
                    {"$set": {"orders_count": len(orders), "total_spent": round(sum(o.get("total", 0) for o in orders), 2)}},
                )

        await db.migration_runs.update_one(
            {"id": "wc"}, {"$set": {"status": "completed", "counts": counts, "finished_at": now_iso()}}, upsert=True
        )
    except Exception as e:
        logger.error("WC import failed: %s", e)
        await db.migration_runs.update_one(
            {"id": "wc"}, {"$set": {"status": "failed", "error": str(e), "counts": counts, "finished_at": now_iso()}}, upsert=True
        )


@api.post("/admin/import/wc")
async def admin_start_wc_import(admin=Depends(get_admin)):
    ints = await get_integrations()
    if not (ints.get("wc_url") and ints.get("wc_key") and ints.get("wc_secret")):
        raise HTTPException(400, "WooCommerce-nøgler mangler. Gem dem herover først.")
    run = await db.migration_runs.find_one({"id": "wc"})
    if run and run.get("status") == "running":
        return {"status": "running"}
    await db.migration_runs.update_one(
        {"id": "wc"}, {"$set": {"status": "running", "started_at": now_iso(), "counts": {}, "error": ""}}, upsert=True
    )
    asyncio.create_task(run_wc_import())
    return {"status": "running"}


@api.get("/admin/import/wc/status")
async def admin_wc_import_status(admin=Depends(get_admin)):
    run = await db.migration_runs.find_one({"id": "wc"}, {"_id": 0})
    return run or {"status": "never"}


# ---------- E-mail: SMTP + redigerbare skabeloner ----------

def fmt_dkk(v):
    return f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") + " kr."


MAIL_TEMPLATE_SEEDS = [
    {
        "key": "order_confirmation",
        "name": "Ordrebekræftelse (betaling gennemført)",
        "subject": "Tak for din ordre {ordrenummer}",
        "body": '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1C1917;"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;">Tak for din ordre!</h1><p>Hej {navn},</p><p>Vi har modtaget din betaling for ordre <strong>{ordrenummer}</strong>.</p>{produkter_html}<p>Subtotal: {subtotal}<br/>Rabat: {rabat}<br/>Fragt: {fragt}<br/><strong>Total: {total}</strong></p><p>Vi giver besked, så snart din ordre er på vej.</p><p>Bedste hilsner<br/>{shop_navn}</p></div>',
    },
    {
        "key": "order_processing",
        "name": "Under behandling",
        "subject": "Din ordre {ordrenummer} er under behandling",
        "body": '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1C1917;"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;">Vi arbejder på din ordre</h1><p>Hej {navn},</p><p>Din ordre <strong>{ordrenummer}</strong> er nu under behandling. Vi pakker den med omhu og giver besked, så snart den er afsendt.</p>{produkter_html}<p>Bedste hilsner<br/>{shop_navn}</p></div>',
    },
    {
        "key": "order_shipped",
        "name": "Ordre sendt",
        "subject": "Din ordre {ordrenummer} er på vej",
        "body": '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1C1917;"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;">Din ordre er sendt!</h1><p>Hej {navn},</p><p>Din ordre <strong>{ordrenummer}</strong> er nu på vej til dig.</p><p>Sporingsnummer: <strong>{sporingsnummer}</strong></p><p>{pakkeshop}</p><p>Bedste hilsner<br/>{shop_navn}</p></div>',
    },
    {
        "key": "order_completed",
        "name": "Ordre gennemført",
        "subject": "Din ordre {ordrenummer} er gennemført",
        "body": '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1C1917;"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;">Din ordre er gennemført</h1><p>Hej {navn},</p><p>Din ordre <strong>{ordrenummer}</strong> er nu gennemført, og betalingen er hævet. Vi håber, du bliver glad for dit køb!</p>{produkter_html}<p><strong>Total: {total}</strong></p><p>Tak fordi du handler hos os.</p><p>Bedste hilsner<br/>{shop_navn}</p></div>',
    },
    {
        "key": "order_cancelled",
        "name": "Ordre annulleret",
        "subject": "Din ordre {ordrenummer} er annulleret",
        "body": '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1C1917;"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;">Din ordre er annulleret</h1><p>Hej {navn},</p><p>Din ordre <strong>{ordrenummer}</strong> er blevet annulleret. Har du spørgsmål, er du velkommen til at svare på denne mail.</p><p>Bedste hilsner<br/>{shop_navn}</p></div>',
    },
    {
        "key": "order_refunded",
        "name": "Ordre refunderet",
        "subject": "Din ordre {ordrenummer} er refunderet",
        "body": '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1C1917;"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;">Din betaling er refunderet</h1><p>Hej {navn},</p><p>Vi har refunderet <strong>{total}</strong> for ordre <strong>{ordrenummer}</strong>. Beløbet er på din konto inden for 2-5 bankdage.</p><p>Bedste hilsner<br/>{shop_navn}</p></div>',
    },
]

STATUS_TO_TEMPLATE = {
    "paid": "order_confirmation",
    "processing": "order_processing",
    "shipped": "order_shipped",
    "completed": "order_completed",
    "cancelled": "order_cancelled",
    "refunded": "order_refunded",
}


async def render_order_template(text, order, settings):
    items_html = "".join(
        f"<tr><td style='padding:6px 12px;border-bottom:1px solid #E7E5E4;'>{i['name']} × {i['quantity']}</td>"
        f"<td style='padding:6px 12px;border-bottom:1px solid #E7E5E4;text-align:right;'>{fmt_dkk(i['price'] * i['quantity'])}</td></tr>"
        for i in order.get("items", [])
    )
    items_text = "\n".join(f"{i['name']} × {i['quantity']} — {fmt_dkk(i['price'] * i['quantity'])}" for i in order.get("items", []))
    c = order.get("customer", {})
    pakkeshop = order.get("pakkeshop")
    repl = {
        "{navn}": c.get("name", ""),
        "{email}": c.get("email", ""),
        "{ordrenummer}": order.get("order_number", ""),
        "{subtotal}": fmt_dkk(order.get("subtotal", 0)),
        "{rabat}": fmt_dkk(order.get("discount", 0)),
        "{fragt}": "Gratis" if not order.get("shipping") else fmt_dkk(order["shipping"]),
        "{total}": fmt_dkk(order.get("total", 0)),
        "{sporingsnummer}": order.get("tracking_id") or "",
        "{shop_navn}": settings.get("shop_name", ""),
        "{produkter}": items_text,
        "{produkter_html}": f"<table style='width:100%;border-collapse:collapse;margin:1rem 0;'>{items_html}</table>",
        "{pakkeshop}": f"Afhentning: {pakkeshop['name']}, {pakkeshop['street']}, {pakkeshop['zip_code']} {pakkeshop['city']}" if pakkeshop else "",
    }
    for k, v in repl.items():
        text = text.replace(k, v)
    return text


async def send_admin_notification(subject, html_body):
    settings = await get_settings()
    to = settings.get("notify_email") or settings.get("contact_email")
    if not to:
        return False
    return await send_email(to, subject, html_body)


async def notify_new_order(order):
    import html as _html

    items_html = "".join(
        f"<li>{_html.escape(i['name'])} × {i['quantity']} — {fmt_dkk(i['price'] * i['quantity'])}</li>" for i in order.get("items", [])
    )
    c = order.get("customer", {})
    body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;'>"
        f"<h2>Ny ordre {_html.escape(str(order.get('order_number', '')))}</h2>"
        f"<p><strong>{_html.escape(c.get('name', ''))}</strong> ({_html.escape(c.get('email', ''))})<br/>"
        f"{_html.escape(c.get('address', ''))}, {_html.escape(c.get('postal_code', ''))} {_html.escape(c.get('city', ''))}</p>"
        f"<ul>{items_html}</ul>"
        f"<p>Fragt: {fmt_dkk(order.get('shipping', 0))}<br/>Total: <strong>{fmt_dkk(order.get('total', 0))}</strong></p>"
        "</div>"
    )
    await send_admin_notification(f"Ny ordre {order.get('order_number', '')}", body)


async def send_email(to, subject, html_body):
    ints = await get_integrations()
    if not (ints.get("smtp_host") and ints.get("smtp_from_email")):
        return False
    import aiosmtplib
    from email.message import EmailMessage

    settings = await get_settings()
    from_name = ints.get("smtp_from_name") or settings.get("shop_name", "Shop")
    msg = EmailMessage()
    msg["From"] = f"{from_name} <{ints['smtp_from_email']}>"
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(re.sub(r"<[^>]+>", "", html_body))
    msg.add_alternative(html_body, subtype="html")
    port = int(ints.get("smtp_port") or 587)
    kwargs = {"hostname": ints["smtp_host"], "port": port, "timeout": 20}
    if ints.get("smtp_user"):
        kwargs["username"] = ints["smtp_user"]
        kwargs["password"] = ints.get("smtp_password", "")
    if port == 465:
        kwargs["use_tls"] = True
        kwargs["start_tls"] = False
    else:
        kwargs["start_tls"] = True
    smtp = aiosmtplib.SMTP(**kwargs)
    try:
        await smtp.connect()
        await smtp.send_message(msg)
    finally:
        await smtp.quit()
    return True


async def send_order_status_email(order):
    key = STATUS_TO_TEMPLATE.get(order.get("status"))
    if not key:
        return False
    tpl = await db.mail_templates.find_one({"key": key})
    if not tpl or not tpl.get("active", True):
        return False
    settings = await get_settings()
    subject = await render_order_template(tpl["subject"], order, settings)
    body = await render_order_template(tpl["body"], order, settings)
    try:
        return await send_email(order["customer"]["email"], subject, body)
    except Exception as e:
        logger.error("SMTP send fejlede: %s", e)
        return False


@api.get("/admin/mail-templates")
async def admin_list_mail_templates(admin=Depends(get_admin)):
    return await db.mail_templates.find({}, {"_id": 0}).to_list(50)


class MailTemplateIn(BaseModel):
    subject: str
    body: str
    active: bool = True


@api.put("/admin/mail-templates/{key}")
async def admin_update_mail_template(key: str, payload: MailTemplateIn, admin=Depends(get_admin)):
    result = await db.mail_templates.update_one({"key": key}, {"$set": payload.model_dump()})
    if result.matched_count == 0:
        raise HTTPException(404, "Skabelon ikke fundet")
    return await db.mail_templates.find_one({"key": key}, {"_id": 0})


class SmtpTestIn(BaseModel):
    to: str


@api.post("/admin/smtp/test")
async def admin_smtp_test(payload: SmtpTestIn, admin=Depends(get_admin)):
    settings = await get_settings()
    try:
        ok = await send_email(
            payload.to,
            f"Test-mail fra {settings.get('shop_name', 'din shop')}",
            f"<div style='font-family:Arial,sans-serif;'><p>Hej!</p><p>Hvis du kan læse denne mail, er din SMTP-opsætning korrekt.</p><p>— {settings.get('shop_name', '')}</p></div>",
        )
    except Exception as e:
        raise HTTPException(400, f"SMTP-fejl: {e}")
    if not ok:
        raise HTTPException(400, "SMTP er ikke konfigureret. Udfyld felterne og gem først.")
    return {"ok": True}


# ---------- Kursusmodul ----------

class CourseIn(BaseModel):
    title: str
    slug: Optional[str] = None
    description: str = ""
    image: str = ""
    price: float = 0
    published: bool = True
    sections: List[dict] = []


async def courses_enabled():
    s = await get_settings()
    return bool(s.get("courses_enabled"))


def course_public(c, full=False):
    c.pop("_id", None)
    if not full and c.get("price", 0) > 0:
        for s in c.get("sections", []):
            for l in s.get("lessons", []):
                l["locked"] = True
                l.pop("youtube_url", None)
                l.pop("files", None)
            for sub in s.get("subsections", []):
                for l in sub.get("lessons", []):
                    l["locked"] = True
                    l.pop("youtube_url", None)
                    l.pop("files", None)
            s.pop("quiz", None)
    return c


@api.get("/courses")
async def list_courses():
    if not await courses_enabled():
        return []
    return await db.courses.find({"published": True}, {"_id": 0, "sections": 0}).sort("created_at", -1).to_list(200)


@api.get("/courses/{slug}")
async def get_course(slug: str, request: Request, adgang: Optional[str] = None):
    c = await db.courses.find_one({"slug": slug, "published": True})
    if not c or not await courses_enabled():
        raise HTTPException(404, "Kursus ikke fundet")
    full = c.get("price", 0) <= 0
    if not full and adgang:
        enr = await db.enrollments.find_one({"course_id": c["id"], "token": adgang})
        full = bool(enr)
    if not full:
        account = await try_get_customer(request)
        if account:
            enr = await db.enrollments.find_one({"course_id": c["id"], "$or": [{"account_id": account["id"]}, {"email": account["email"]}]})
            full = bool(enr)
    return course_public(c, full=full)


class CommentIn(BaseModel):
    name: str
    email: str
    text: str
    lesson_id: Optional[str] = None
    section_id: Optional[str] = None


async def has_course_access(c, request, adgang=None):
    if c.get("price", 0) <= 0:
        return True
    if adgang and await db.enrollments.find_one({"course_id": c["id"], "token": adgang}):
        return True
    account = await try_get_customer(request)
    if account:
        return bool(await db.enrollments.find_one({"course_id": c["id"], "$or": [{"account_id": account["id"]}, {"email": account["email"]}]}))
    return False


class QAIn(BaseModel):
    name: str
    email: str
    question: str
    section_id: Optional[str] = None


class QAAnswerIn(BaseModel):
    answer: str


@api.get("/courses/{cid}/qa")
async def list_course_qa(cid: str, request: Request, adgang: Optional[str] = None):
    c = await db.courses.find_one({"id": cid, "published": True})
    if not c or not await courses_enabled():
        raise HTTPException(404, "Kursus ikke fundet")
    if not await has_course_access(c, request, adgang):
        raise HTTPException(403, "Kræver adgang til kurset")
    return await db.course_qa.find({"course_id": cid}, {"_id": 0, "email": 0}).sort("created_at", -1).to_list(500)


@api.post("/courses/{cid}/qa")
async def ask_course_question(cid: str, payload: QAIn, request: Request, adgang: Optional[str] = None):
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", payload.email):
        raise HTTPException(400, "Ugyldig e-mailadresse")
    c = await db.courses.find_one({"id": cid, "published": True})
    if not c or not await courses_enabled():
        raise HTTPException(404, "Kursus ikke fundet")
    if not await has_course_access(c, request, adgang):
        raise HTTPException(403, "Log ind og køb kurset for at stille spørgsmål")
    doc = {
        "id": new_id(),
        "course_id": cid,
        "course_title": c["title"],
        **payload.model_dump(),
        "answer": "",
        "answered_at": None,
        "read": False,
        "created_at": now_iso(),
    }
    await db.course_qa.insert_one(doc)
    try:
        import html as _html

        await send_admin_notification(
            f"Nyt kursus-spørgsmål: {c['title']}",
            "<div style='font-family:Arial,sans-serif;max-width:560px;'>"
            f"<h2>Nyt spørgsmål til {_html.escape(c['title'])}</h2>"
            f"<p><strong>{_html.escape(payload.name)}</strong> ({_html.escape(payload.email)})</p>"
            f"<p>{_html.escape(payload.question).replace(chr(10), '<br/>')}</p>"
            "<p>Log ind på adminpanelet under Kurser for at svare.</p></div>",
        )
    except Exception:
        logger.exception("Admin-notifikation (kursus Q&A) fejlede")
    return {"ok": True}


@api.get("/admin/course-qa")
async def admin_list_course_qa(admin=Depends(get_admin)):
    return await db.course_qa.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api.post("/admin/course-qa/{qid}/answer")
async def admin_answer_course_qa(qid: str, payload: QAAnswerIn, admin=Depends(get_admin)):
    await db.course_qa.update_one(
        {"id": qid}, {"$set": {"answer": payload.answer, "answered_at": now_iso(), "read": True}}
    )
    return {"ok": True}


@api.delete("/admin/course-qa/{qid}")
async def admin_delete_course_qa(qid: str, admin=Depends(get_admin)):
    await db.course_qa.delete_one({"id": qid})
    return {"ok": True}


@api.post("/courses/{cid}/comments")
async def add_course_comment(cid: str, payload: CommentIn):
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", payload.email):
        raise HTTPException(400, "Ugyldig e-mailadresse")
    c = await db.courses.find_one({"id": cid})
    if not c:
        raise HTTPException(404, "Kursus ikke fundet")
    doc = {"id": new_id(), "course_id": cid, "course_title": c["title"], **payload.model_dump(), "read": False, "created_at": now_iso()}
    await db.course_comments.insert_one(doc)
    return {"ok": True}


class CourseCheckoutIn(BaseModel):
    course_id: str
    customer: Optional[Customer] = None


@api.post("/checkout-course")
async def checkout_course(payload: CourseCheckoutIn, account=Depends(get_customer)):
    c = await db.courses.find_one({"id": payload.course_id, "published": True})
    if not c:
        raise HTTPException(404, "Kursus ikke fundet")
    if c.get("price", 0) <= 0:
        existing_enr = await db.enrollments.find_one({"course_id": c["id"], "$or": [{"account_id": account["id"]}, {"email": account["email"]}]})
        if existing_enr:
            return {"free": True, "access_url": f"/kursus/{c['slug']}"}
        await db.enrollments.insert_one(
            {"id": new_id(), "course_id": c["id"], "account_id": account["id"], "email": account["email"], "token": new_id(), "created_at": now_iso()}
        )
        return {"free": True, "access_url": f"/kursus/{c['slug']}"}
    customer = {"name": account["name"], "email": account["email"], "phone": "", "address": "-", "postal_code": "0000", "city": "-"}
    order_number = await next_order_number()
    order = {
        "id": new_id(),
        "order_number": order_number,
        "customer": customer,
        "items": [{"product_id": "", "course_id": c["id"], "name": f"Kursus: {c['title']}", "price": c["price"], "quantity": 1}],
        "subtotal": c["price"],
        "discount_code": "",
        "discount": 0.0,
        "shipping": 0.0,
        "total": c["price"],
        "currency": "DKK",
        "status": "pending",
        "shipping_method": "digital",
        "pakkeshop": None,
        "quickpay_id": None,
        "created_at": now_iso(),
    }
    await db.orders.insert_one(order)
    qp_api_key, _ = await get_qp_keys()
    if not qp_api_key:
        raise HTTPException(400, "QuickPay er ikke konfigureret endnu. Tilføj API-nøgler under Indstillinger → Integrationer.")
    payment = await qp_request("POST", "/payments", {"order_id": order["order_number"], "currency": "DKK"})
    link = await qp_request(
        "PUT",
        f"/payments/{payment['id']}/link",
        {
            "amount": to_ore(c["price"]),
            "language": "da",
            "continue_url": f"{PUBLIC_URL}/tak/{order['id']}",
            "cancel_url": f"{PUBLIC_URL}/kursus/{c['slug']}",
            "callback_url": f"{PUBLIC_URL}/api/quickpay/callback",
            "auto_capture": False,
        },
    )
    await db.orders.update_one({"id": order["id"]}, {"$set": {"quickpay_id": payment["id"]}})
    return {"order_id": order["id"], "payment_url": link["url"]}


async def ensure_enrollments(order):
    account = await db.customer_accounts.find_one({"email": order["customer"]["email"].lower()})
    for item in order.get("items", []):
        cid = item.get("course_id")
        if not cid:
            continue
        existing = await db.enrollments.find_one({"course_id": cid, "order_id": order["id"]})
        if existing:
            continue
        await db.enrollments.insert_one(
            {
                "id": new_id(),
                "course_id": cid,
                "order_id": order["id"],
                "account_id": account["id"] if account else None,
                "email": order["customer"]["email"].lower(),
                "token": new_id(),
                "created_at": now_iso(),
            }
        )


@api.get("/orders/{order_id}/courses")
async def order_courses(order_id: str):
    order = await db.orders.find_one({"id": order_id})
    if not order or order["status"] not in ("paid", "processing", "shipped", "completed"):
        return []
    out = []
    for item in order.get("items", []):
        cid = item.get("course_id")
        if not cid:
            continue
        enr = await db.enrollments.find_one({"course_id": cid, "order_id": order_id})
        c = await db.courses.find_one({"id": cid}, {"_id": 0, "sections": 0})
        if enr and c:
            out.append({"title": c["title"], "slug": c["slug"], "token": enr["token"]})
    return out


@api.get("/admin/courses")
async def admin_list_courses(admin=Depends(get_admin)):
    return await db.courses.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/admin/courses")
async def admin_create_course(payload: CourseIn, admin=Depends(get_admin)):
    slug = slugify(payload.slug or payload.title)
    if await db.courses.find_one({"slug": slug}):
        slug = f"{slug}-{new_id()[:4]}"
    doc = payload.model_dump()
    doc.update({"id": new_id(), "slug": slug, "created_at": now_iso(), "updated_at": now_iso()})
    await db.courses.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/courses/{cid}")
async def admin_update_course(cid: str, payload: CourseIn, admin=Depends(get_admin)):
    doc = payload.model_dump()
    doc["updated_at"] = now_iso()
    if payload.slug:
        doc["slug"] = slugify(payload.slug)
    result = await db.courses.update_one({"id": cid}, {"$set": doc})
    if result.matched_count == 0:
        raise HTTPException(404, "Kursus ikke fundet")
    return await db.courses.find_one({"id": cid}, {"_id": 0})


@api.delete("/admin/courses/{cid}")
async def admin_delete_course(cid: str, admin=Depends(get_admin)):
    await db.courses.delete_one({"id": cid})
    await db.enrollments.delete_many({"course_id": cid})
    return {"ok": True}


@api.get("/admin/course-comments")
async def admin_course_comments(admin=Depends(get_admin)):
    return await db.course_comments.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.patch("/admin/course-comments/{cid}/read")
async def admin_course_comment_read(cid: str, admin=Depends(get_admin)):
    await db.course_comments.update_one({"id": cid}, {"$set": {"read": True}})
    return {"ok": True}


@api.delete("/admin/course-comments/{cid}")
async def admin_course_comment_delete(cid: str, admin=Depends(get_admin)):
    await db.course_comments.delete_one({"id": cid})
    return {"ok": True}


# ---------- Pages (blok-editor) ----------

class PageIn(BaseModel):
    title: str
    slug: Optional[str] = None
    html: str = ""
    css: str = ""
    blocks: List[dict] = []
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
        "blocks": [
            {"type": "heading_text", "data": {"overline": "Om os", "heading": "Om Darius Moon", "text": "Darius Moon er en lille dansk webshop med kuraterede produkter til hjemmet. Vi tror på kvalitet frem for kvantitet, og hvert produkt er udvalgt med omhu.\n\nHar du spørgsmål, er du altid velkommen til at skrive via vores kontaktformular.", "align": "left"}},
        ],
        "published": True, "in_menu": True,
    },
    {
        "title": "Handelsbetingelser",
        "slug": "handelsbetingelser",
        "blocks": [
            {"type": "heading_text", "data": {"overline": "", "heading": "Handelsbetingelser", "text": "Her finder du vores handelsbetingelser.", "align": "left"}},
            {"type": "faq", "data": {"heading": "", "items": [
                {"q": "Betaling", "a": "Vi modtager betaling via QuickPay med Dankort, Visa og Mastercard. Beløbet hæves ved afsendelse."},
                {"q": "Levering", "a": "Vi sender med GLS inden for 1-3 hverdage. Fri fragt ved køb over 499 kr."},
                {"q": "Fortrydelsesret", "a": "Du har 14 dages fortrydelsesret fra modtagelsen af varen."},
            ]}},
        ],
        "published": True, "in_menu": True,
    },
]

HOME_BLOCKS = [
    {"type": "hero", "data": {"image": "https://images.unsplash.com/photo-1724582586529-62622e50c0b3?w=1600&q=80", "overline": "Kurateret til dit hjem", "heading": "Skønhed i de små ting", "button_text": "Se kollektionen", "button_url": "/shop"}},
    {"type": "product_grid", "data": {"heading": "Populære produkter", "category": "all", "limit": 3, "columns": "3"}},
    {"type": "categories", "data": {"heading": "Udforsk sortimentet"}},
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

    if await db.menus.count_documents({}) == 0:
        await db.menus.insert_one({
            "id": new_id(), "name": "Hovedmenu", "placements": ["header", "mobile"],
            "items": [
                {"id": new_id(), "label": "Forside", "url": "/", "children": []},
                {"id": new_id(), "label": "Shop", "url": "/shop", "children": []},
                {"id": new_id(), "label": "Om os", "url": "/side/om-os", "children": []},
                {"id": new_id(), "label": "Kontakt", "url": "/kontakt", "children": []},
            ],
            "created_at": now_iso(),
        })
        await db.menus.insert_one({
            "id": new_id(), "name": "Footer-menu", "placements": ["footer"],
            "items": [
                {"id": new_id(), "label": "Shop", "url": "/shop", "children": []},
                {"id": new_id(), "label": "Om os", "url": "/side/om-os", "children": []},
                {"id": new_id(), "label": "Handelsbetingelser", "url": "/side/handelsbetingelser", "children": []},
                {"id": new_id(), "label": "Kontakt", "url": "/kontakt", "children": []},
            ],
            "created_at": now_iso(),
        })

    if await db.categories.count_documents({}) == 0:
        for c in SAMPLE_CATEGORIES:
            await db.categories.insert_one({"id": new_id(), **c})

    if await db.products.count_documents({}) == 0:
        for p in SAMPLE_PRODUCTS:
            doc = {"id": new_id(), "slug": slugify(p["name"]), "sale_price": None, "active": True,
                   "created_at": now_iso(), "updated_at": now_iso(), **p}
            await db.products.insert_one(doc)

    # Sider: seed nye og migrér gamle html-sider til blokke
    for p in SAMPLE_PAGES:
        existing = await db.pages.find_one({"slug": p["slug"]})
        blocks = [{"id": new_id(), **b} for b in p["blocks"]]
        if not existing:
            doc = {"id": new_id(), "created_at": now_iso(), "updated_at": now_iso(), "html": "", "css": "", **p, "blocks": blocks}
            await db.pages.insert_one(doc)
        elif not existing.get("blocks"):
            await db.pages.update_one({"slug": p["slug"]}, {"$set": {"blocks": blocks, "html": "", "css": ""}})

    if not await db.pages.find_one({"slug": "forside"}):
        await db.pages.insert_one({
            "id": new_id(), "title": "Forside", "slug": "forside", "html": "", "css": "",
            "blocks": [{"id": new_id(), **b} for b in HOME_BLOCKS],
            "published": True, "in_menu": False, "created_at": now_iso(), "updated_at": now_iso(),
        })

    if await db.mail_templates.count_documents({}) == 0:
        for t in MAIL_TEMPLATE_SEEDS:
            await db.mail_templates.insert_one({"id": new_id(), "active": True, **t})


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
