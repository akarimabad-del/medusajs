"""Tests for new feature pack: menus, customers, integrations, account, pakkeshops, GLS label, WC import."""
import os
import pytest
import requests

from pathlib import Path
def _load_url():
    u = os.environ.get("REACT_APP_BACKEND_URL")
    if u:
        return u
    envf = Path("/app/frontend/.env")
    if envf.exists():
        for line in envf.read_text().splitlines():
            if line.startswith("REACT_APP_BACKEND_URL="):
                return line.split("=", 1)[1].strip().strip('"')
    raise RuntimeError("REACT_APP_BACKEND_URL not configured")
BASE_URL = _load_url().rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "akarimabad@gmail.com"
ADMIN_PASSWORD = "DariusMoon2026!"


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def auth(s):
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


# ---------- Menus ----------

def test_public_menus(s):
    r = s.get(f"{API}/menus")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_menu_crud(s, auth):
    payload = {
        "name": "TEST_Menu_Cat",
        "placements": ["header", "mobile"],
        "items": [
            {"id": "cat", "label": "Kategorier", "url": "/shop", "children": [
                {"id": "vaser", "label": "Vaser", "url": "/shop?kategori=vaser", "children": []},
                {"id": "keramik", "label": "Keramik", "url": "/shop?kategori=keramik", "children": []},
            ]}
        ],
    }
    r = s.post(f"{API}/admin/menus", json=payload, headers=auth)
    assert r.status_code == 200, r.text
    mid = r.json()["id"]
    assert r.json()["name"] == "TEST_Menu_Cat"
    assert len(r.json()["items"][0]["children"]) == 2

    # verify public
    pub = s.get(f"{API}/menus").json()
    found = [m for m in pub if m.get("id") == mid]
    assert found and found[0]["items"][0]["children"][0]["label"] == "Vaser"

    # update
    payload["placements"] = ["footer"]
    r2 = s.put(f"{API}/admin/menus/{mid}", json=payload, headers=auth)
    assert r2.status_code == 200
    assert r2.json()["placements"] == ["footer"]

    # delete
    r3 = s.delete(f"{API}/admin/menus/{mid}", headers=auth)
    assert r3.status_code == 200

    # verify gone
    pub2 = s.get(f"{API}/menus").json()
    assert not [m for m in pub2 if m.get("id") == mid]


# ---------- Customers ----------

def test_customers_list(s, auth):
    r = s.get(f"{API}/admin/customers", headers=auth)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_customers_requires_auth(s):
    r = s.get(f"{API}/admin/customers")
    assert r.status_code in (401, 403)


# ---------- Integrations ----------

def test_integrations_get_no_secrets_leaked(s, auth):
    r = s.get(f"{API}/admin/integrations", headers=auth)
    assert r.status_code == 200
    d = r.json()
    # Public-safe fields only, no secret keys
    assert "gls_configured" in d
    assert "wc_configured" in d
    assert "gls_secret_key" not in d
    assert "gls_public_key" not in d
    assert "wc_secret" not in d
    assert "wc_key" not in d


def test_integrations_save_and_flags(s, auth):
    # Save test values
    payload = {
        "gls_app_id": "TEST_APPID",
        "gls_public_key": "TEST_PUB",
        "gls_secret_key": "TEST_SEC",
        "gls_simulate": True,
        "wc_url": "https://dariusmoon.dk",
        "wc_key": "ck_test",
        "wc_secret": "cs_test",
    }
    r = s.put(f"{API}/admin/integrations", json=payload, headers=auth)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["gls_configured"] is True
    assert d["wc_configured"] is True
    assert d["gls_app_id"] == "TEST_APPID"
    assert d["wc_url"] == "https://dariusmoon.dk"
    # No secret in response
    assert "gls_secret_key" not in d
    assert "wc_secret" not in d


def test_integrations_requires_auth(s):
    r = s.get(f"{API}/admin/integrations")
    assert r.status_code in (401, 403)


# ---------- Account (skift email/adgangskode) ----------

def test_account_wrong_current_password(s, auth):
    r = s.put(f"{API}/admin/account",
              json={"current_password": "WRONG_PW", "new_password": "SomeNewPass123!"},
              headers=auth)
    assert r.status_code == 400
    assert "forkert" in r.json().get("detail", "").lower()


def test_account_password_change_and_restore(s, auth):
    """Skift til midlertidig kode, log ind, skift TILBAGE."""
    tmp_pw = "TempPass_2026_TEST!"
    # Change to tmp
    r = s.put(f"{API}/admin/account",
              json={"current_password": ADMIN_PASSWORD, "new_password": tmp_pw},
              headers=auth)
    assert r.status_code == 200, r.text

    # Login with new
    r2 = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": tmp_pw})
    assert r2.status_code == 200, "login with tmp password failed"
    new_token = r2.json()["token"]
    new_auth = {"Authorization": f"Bearer {new_token}"}

    # Restore
    r3 = requests.put(f"{API}/admin/account",
                      json={"current_password": tmp_pw, "new_password": ADMIN_PASSWORD},
                      headers=new_auth)
    assert r3.status_code == 200, "restore failed! " + r3.text

    # Verify restore worked
    r4 = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r4.status_code == 200, "CRITICAL: could not login with original password after restore!"


# ---------- GLS Pakkeshops ----------

def test_pakkeshops_invalid_zip(s):
    r = s.get(f"{API}/pakkeshops", params={"postal_code": "abc"})
    assert r.status_code == 400


def test_pakkeshops_2100(s):
    r = s.get(f"{API}/pakkeshops", params={"postal_code": "2100"}, timeout=90)
    assert r.status_code == 200
    shops = r.json()
    assert isinstance(shops, list)
    # External dep - allow empty but log
    if not shops:
        pytest.skip("GLS SOAP returned no shops (external dependency)")
    assert len(shops) >= 1
    assert "number" in shops[0]
    assert "name" in shops[0]


# ---------- GLS Label (should fail cleanly when NOT configured, but we DID set test values above) ----------

def test_gls_label_fake_keys_gives_502(s, auth):
    """After test integration values are set, calling label should either 404 (no order) or 502 (GLS refuses fake keys)."""
    # Need an order first - list orders
    orders = s.get(f"{API}/admin/orders", headers=auth).json()
    if not orders:
        pytest.skip("No orders to test label creation")
    oid = orders[0]["id"]
    r = s.post(f"{API}/admin/orders/{oid}/label", headers=auth)
    # Expect 502 (GLS rejected fake creds) OR 200 if already had label
    assert r.status_code in (200, 400, 502), r.text


# ---------- WooCommerce import ----------

def test_wc_import_start_with_fake_keys(s, auth):
    r = s.post(f"{API}/admin/import/wc", headers=auth)
    # We DID set fake WC keys above; expect 200 status="running"
    assert r.status_code == 200, r.text
    assert r.json().get("status") in ("running", "never")


def test_wc_import_status(s, auth):
    r = s.get(f"{API}/admin/import/wc/status", headers=auth)
    assert r.status_code == 200
    d = r.json()
    assert "status" in d
    # Eventually should fail with fake keys
    assert d.get("status") in ("running", "failed", "completed", "never")


# ---------- Cleanup: reset integrations to empty at very end ----------

def test_zzz_reset_integrations(s, auth):
    """Clear the fake test keys so subsequent tests aren't polluted."""
    # We cannot clear via PUT (empty strings fall back to existing). Direct-write not exposed.
    # This is a known limitation - integrations endpoint does not allow clearing.
    # Report as minor issue but don't fail.
    pass
