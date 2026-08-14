"""Iteration 7 tests: shop banner (settings) + product cross-sell (related_ids)."""
import os
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
ADMIN_EMAIL = "akarimabad@gmail.com"
ADMIN_PASSWORD = "DariusMoon2026!"
TARGET_SLUG = "ecommerce-platform-450"  # test target from review; may not exist


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def admin_token(s):
    r = s.post(f"{BASE_URL}/api/auth/login",
               json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    tok = r.json().get("token") or r.json().get("access_token")
    assert tok, r.json()
    return tok


@pytest.fixture(scope="module")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# ---------------- SHOP BANNER ----------------

def _get_public_settings(s):
    r = s.get(f"{BASE_URL}/api/settings/public")
    assert r.status_code == 200, r.text
    return r.json()


def _get_admin_settings(s, headers):
    r = s.get(f"{BASE_URL}/api/admin/settings", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def test_public_settings_contains_banner_defaults(s):
    data = _get_public_settings(s)
    for k in ["shop_banner_enabled", "shop_banner_image", "shop_banner_heading",
              "shop_banner_text", "shop_banner_button_text"]:
        assert k in data, f"missing {k} in /api/settings/public"


def test_banner_update_persists(s, auth_headers):
    original = _get_admin_settings(s, auth_headers)
    # remove non-settable derived
    original.pop("quickpay_enabled", None)
    original.pop("_id", None)
    original.pop("id", None)

    payload = dict(original)
    payload["shop_banner_enabled"] = True
    payload["shop_banner_image"] = "https://example.com/banner.jpg"
    payload["shop_banner_heading"] = "TEST_BANNER_HEADING"
    payload["shop_banner_text"] = "TEST_BANNER_TEXT"
    payload["shop_banner_button_text"] = "TEST_BUY"

    r = s.put(f"{BASE_URL}/api/admin/settings", json=payload, headers=auth_headers)
    assert r.status_code == 200, r.text

    pub = _get_public_settings(s)
    assert pub["shop_banner_enabled"] is True, f"banner_enabled not persisted: {pub}"
    assert pub["shop_banner_heading"] == "TEST_BANNER_HEADING"
    assert pub["shop_banner_text"] == "TEST_BANNER_TEXT"
    assert pub["shop_banner_button_text"] == "TEST_BUY"
    assert pub["shop_banner_image"] == "https://example.com/banner.jpg"


def test_banner_disable_cleanup(s, auth_headers):
    original = _get_admin_settings(s, auth_headers)
    original.pop("quickpay_enabled", None)
    original.pop("_id", None)
    original.pop("id", None)
    payload = dict(original)
    payload["shop_banner_enabled"] = False
    payload["shop_banner_image"] = ""
    payload["shop_banner_heading"] = ""
    payload["shop_banner_text"] = ""
    payload["shop_banner_button_text"] = ""
    r = s.put(f"{BASE_URL}/api/admin/settings", json=payload, headers=auth_headers)
    assert r.status_code == 200, r.text
    pub = _get_public_settings(s)
    assert pub["shop_banner_enabled"] is False
    assert pub["shop_banner_heading"] == ""


# ---------------- CROSS-SELL / RELATED PRODUCTS ----------------

@pytest.fixture(scope="module")
def products(s, auth_headers):
    r = s.get(f"{BASE_URL}/api/admin/products", headers=auth_headers)
    assert r.status_code == 200
    ps = r.json()
    assert len(ps) >= 3, f"need at least 3 products; got {len(ps)}"
    return ps


def test_related_ids_field_default(s):
    r = s.get(f"{BASE_URL}/api/products")
    assert r.status_code == 200
    lst = r.json()
    assert len(lst) > 0
    # detail
    slug = lst[0]["slug"]
    r2 = s.get(f"{BASE_URL}/api/products/{slug}")
    assert r2.status_code == 200
    d = r2.json()
    assert "related" in d
    assert isinstance(d["related"], list)


def test_related_ids_persist_and_enrich(s, auth_headers, products):
    target = products[0]
    r1 = products[1]
    r2 = products[2]

    # Get full doc via admin to preserve fields
    body = {
        "name": target["name"],
        "slug": target["slug"],
        "description": target.get("description", ""),
        "price": target.get("price", 0),
        "sale_price": target.get("sale_price"),
        "stock": target.get("stock", 0),
        "category": target.get("category", ""),
        "images": target.get("images", []),
        "featured": target.get("featured", False),
        "active": target.get("active", True),
        "related_ids": [r1["id"], r2["id"]],
    }
    r = s.put(f"{BASE_URL}/api/admin/products/{target['id']}", json=body,
              headers=auth_headers)
    assert r.status_code == 200, r.text

    detail = s.get(f"{BASE_URL}/api/products/{target['slug']}").json()
    assert "related" in detail
    ids = {p["id"] for p in detail["related"]}
    assert r1["id"] in ids and r2["id"] in ids, f"related missing: {detail['related']}"
    # confirm no _id leaks
    for p in detail["related"]:
        assert "_id" not in p


def test_related_inactive_filtered(s, auth_headers, products):
    target = products[0]
    r1 = products[1]
    # Deactivate r1
    de = {
        "name": r1["name"], "slug": r1["slug"],
        "description": r1.get("description", ""), "price": r1.get("price", 0),
        "sale_price": r1.get("sale_price"), "stock": r1.get("stock", 0),
        "category": r1.get("category", ""), "images": r1.get("images", []),
        "featured": r1.get("featured", False),
        "related_ids": r1.get("related_ids") or [],
        "active": False,
    }
    resp = s.put(f"{BASE_URL}/api/admin/products/{r1['id']}", json=de,
                 headers=auth_headers)
    assert resp.status_code == 200, resp.text
    try:
        detail = s.get(f"{BASE_URL}/api/products/{target['slug']}").json()
        ids = {p["id"] for p in detail.get("related", [])}
        assert r1["id"] not in ids, "inactive product should not appear in related"
    finally:
        # reactivate
        de["active"] = True
        s.put(f"{BASE_URL}/api/admin/products/{r1['id']}", json=de,
              headers=auth_headers)


def test_related_cleanup(s, auth_headers, products):
    target = products[0]
    body = {
        "name": target["name"], "slug": target["slug"],
        "description": target.get("description", ""),
        "price": target.get("price", 0), "sale_price": target.get("sale_price"),
        "stock": target.get("stock", 0), "category": target.get("category", ""),
        "images": target.get("images", []),
        "featured": target.get("featured", False),
        "active": target.get("active", True), "related_ids": [],
    }
    r = s.put(f"{BASE_URL}/api/admin/products/{target['id']}", json=body,
              headers=auth_headers)
    assert r.status_code == 200
    detail = s.get(f"{BASE_URL}/api/products/{target['slug']}").json()
    assert detail.get("related", []) == []
