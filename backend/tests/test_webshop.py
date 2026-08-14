import os
import io
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://ecommerce-platform-450.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "akarimabad@gmail.com"
ADMIN_PASSWORD = "DariusMoon2026!"


@pytest.fixture(scope="session")
def s():
    return requests.Session()


@pytest.fixture(scope="session")
def token(s):
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    data = r.json()
    assert "token" in data
    return data["token"]


@pytest.fixture(scope="session")
def auth(token):
    return {"Authorization": f"Bearer {token}"}


# ---------- Public APIs ----------

def test_public_settings(s):
    r = s.get(f"{API}/settings/public")
    assert r.status_code == 200
    d = r.json()
    assert "shop_name" in d and "shipping_price" in d
    assert d.get("quickpay_enabled") is False


def test_public_products(s):
    r = s.get(f"{API}/products")
    assert r.status_code == 200
    items = r.json()
    assert isinstance(items, list)
    assert len(items) >= 1


def test_public_categories(s):
    r = s.get(f"{API}/categories")
    assert r.status_code == 200
    assert len(r.json()) >= 1


def test_public_product_by_slug(s):
    products = s.get(f"{API}/products").json()
    slug = products[0]["slug"]
    r = s.get(f"{API}/products/{slug}")
    assert r.status_code == 200
    assert r.json()["slug"] == slug


def test_public_pages(s):
    r = s.get(f"{API}/pages/om-os")
    assert r.status_code == 200
    assert "html" in r.json()
    r2 = s.get(f"{API}/pages/handelsbetingelser")
    assert r2.status_code == 200


# ---------- Auth ----------

def test_login_invalid(s):
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
    assert r.status_code in (401, 429)


def test_auth_me(s, auth):
    r = s.get(f"{API}/auth/me", headers=auth)
    assert r.status_code == 200
    assert r.json()["email"] == ADMIN_EMAIL


# ---------- Admin stats ----------

def test_admin_stats(s, auth):
    r = s.get(f"{API}/admin/stats", headers=auth)
    assert r.status_code == 200
    d = r.json()
    for k in ["orders_total", "orders_paid", "revenue", "products", "unread_messages", "pages", "recent_orders"]:
        assert k in d


# ---------- Products CRUD ----------

def test_product_crud(s, auth):
    payload = {"name": "TEST_Vase", "description": "test", "price": 199.0, "stock": 10, "category": "vaser", "images": [], "featured": False, "active": True}
    r = s.post(f"{API}/admin/products", json=payload, headers=auth)
    assert r.status_code == 200, r.text
    p = r.json()
    pid = p["id"]
    assert p["name"] == "TEST_Vase"
    assert p["slug"].startswith("test-vase")

    # GET (public list, since active=True)
    r2 = s.get(f"{API}/products/{p['slug']}")
    assert r2.status_code == 200

    # UPDATE
    payload["price"] = 249.0
    payload["name"] = "TEST_Vase_Updated"
    r3 = s.put(f"{API}/admin/products/{pid}", json=payload, headers=auth)
    assert r3.status_code == 200
    assert r3.json()["price"] == 249.0

    # DELETE
    r4 = s.delete(f"{API}/admin/products/{pid}", headers=auth)
    assert r4.status_code == 200


# ---------- Categories ----------

def test_category_create_delete(s, auth):
    r = s.post(f"{API}/admin/categories", json={"name": "TEST_Cat"}, headers=auth)
    assert r.status_code == 200
    cid = r.json()["id"]
    r2 = s.delete(f"{API}/admin/categories/{cid}", headers=auth)
    assert r2.status_code == 200


# ---------- Contact -> Messages ----------

def test_contact_and_admin_messages(s, auth):
    r = s.post(f"{API}/contact", json={"name": "TEST_User", "email": "t@t.dk", "message": "Hej TEST"})
    assert r.status_code == 200
    msgs = s.get(f"{API}/admin/messages", headers=auth).json()
    mine = [m for m in msgs if m["name"] == "TEST_User"]
    assert mine
    mid = mine[0]["id"]
    r2 = s.patch(f"{API}/admin/messages/{mid}/read", headers=auth)
    assert r2.status_code == 200
    r3 = s.delete(f"{API}/admin/messages/{mid}", headers=auth)
    assert r3.status_code == 200


# ---------- Settings ----------

def test_settings_update(s, auth):
    orig = s.get(f"{API}/admin/settings", headers=auth).json()
    payload = {k: orig[k] for k in ["shop_name", "contact_email", "shipping_price", "free_shipping_over", "announcement"]}
    new_ship = 59.0 if orig["shipping_price"] != 59.0 else 49.0
    payload["shipping_price"] = new_ship
    r = s.put(f"{API}/admin/settings", json=payload, headers=auth)
    assert r.status_code == 200
    pub = s.get(f"{API}/settings/public").json()
    assert pub["shipping_price"] == new_ship
    # restore
    payload["shipping_price"] = orig["shipping_price"]
    s.put(f"{API}/admin/settings", json=payload, headers=auth)


# ---------- Pages CRUD ----------

def test_page_crud(s, auth):
    r = s.post(f"{API}/admin/pages", json={"title": "TEST_Side", "html": "<p>hi</p>", "css": "", "published": True, "in_menu": False}, headers=auth)
    assert r.status_code == 200
    pid = r.json()["id"]
    slug = r.json()["slug"]
    r2 = s.get(f"{API}/pages/{slug}")
    assert r2.status_code == 200
    # update
    r3 = s.put(f"{API}/admin/pages/{pid}", json={"title": "TEST_Side", "html": "<p>upd</p>", "css": "", "published": True, "in_menu": False}, headers=auth)
    assert r3.status_code == 200
    assert "upd" in r3.json()["html"]
    # delete
    r4 = s.delete(f"{API}/admin/pages/{pid}", headers=auth)
    assert r4.status_code == 200


# ---------- Checkout expects 503 (QuickPay not configured) ----------

def test_checkout_400_without_quickpay(s):
    products = s.get(f"{API}/products").json()
    pid = products[0]["id"]
    payload = {
        "customer": {"name": "TEST_Bob", "email": "b@t.dk", "phone": "12345678", "address": "Vej 1", "postal_code": "1000", "city": "Kbh"},
        "items": [{"product_id": pid, "quantity": 1}],
    }
    r = s.post(f"{API}/checkout", json=payload)
    assert r.status_code == 400
    assert "QuickPay" in r.json().get("detail", "")


# ---------- Media upload ----------

def test_media_upload(s, auth):
    # 1x1 png
    png = bytes.fromhex("89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C4890000000A49444154789C6300010000000500010D0A2DB40000000049454E44AE426082")
    files = {"file": ("tiny.png", io.BytesIO(png), "image/png")}
    r = s.post(f"{API}/admin/upload", files=files, headers=auth)
    assert r.status_code == 200, r.text
    url = r.json()["url"]
    assert url.startswith("/api/media/")
    # fetch it
    r2 = s.get(f"{BASE_URL}{url}")
    assert r2.status_code == 200
    assert r2.headers.get("content-type", "").startswith("image/")
