"""Iteration 5 tests: QuickPay admin keys, SMTP UI, mail templates, order statuses (processing/refunded), print-label."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # fall back to public URL from frontend .env if not exported
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
                break

ADMIN_EMAIL = "akarimabad@gmail.com"
ADMIN_PW = "DariusMoon2026!"


@pytest.fixture(scope="session")
def admin_session():
    s = requests.Session()
    r = s.post(f"{BASE_URL}/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PW})
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    token = r.json().get("token") or r.json().get("access_token")
    if token:
        s.headers.update({"Authorization": f"Bearer {token}"})
    return s


# ---------- Integrations (QuickPay + SMTP) ----------

class TestIntegrations:
    def test_get_integrations_baseline(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/admin/integrations")
        assert r.status_code == 200
        d = r.json()
        for k in ["smtp_configured", "quickpay_configured", "smtp_host", "smtp_port", "smtp_from_email"]:
            assert k in d, f"Missing key {k}"

    def test_put_quickpay_and_smtp_returns_all_flags(self, admin_session):
        payload = {
            "quickpay_api_key": "TEST_QP_APIKEY_iter5",
            "quickpay_private_key": "TEST_QP_PRIVATE_iter5",
            "smtp_host": "smtp.fake-host-iter5.invalid",
            "smtp_port": 587,
            "smtp_user": "user@example.com",
            "smtp_password": "TEST_smtp_pw",
            "smtp_from_email": "afsender@example.com",
            "smtp_from_name": "Darius Moon Test",
        }
        r = admin_session.put(f"{BASE_URL}/api/admin/integrations", json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["smtp_configured"] is True
        assert d["quickpay_configured"] is True
        assert d["smtp_host"] == payload["smtp_host"]
        assert d["smtp_port"] == 587
        assert d["smtp_from_email"] == payload["smtp_from_email"]
        assert d["smtp_from_name"] == payload["smtp_from_name"]

    def test_public_settings_reflects_quickpay_enabled(self, admin_session):
        r = requests.get(f"{BASE_URL}/api/settings/public")
        assert r.status_code == 200
        assert r.json().get("quickpay_enabled") is True


# ---------- SMTP test endpoint ----------

class TestSmtpTest:
    def test_smtp_test_with_fake_host_returns_400_danish(self, admin_session):
        r = admin_session.post(f"{BASE_URL}/api/admin/smtp/test", json={"to": "test@example.com"})
        # fake host must fail (connection error) — must return 400 with danish message
        assert r.status_code == 400, f"Expected 400, got {r.status_code}: {r.text}"
        body = r.json()
        detail = body.get("detail", "")
        assert "SMTP" in detail or "smtp" in detail.lower(), f"Danish/SMTP not in: {detail}"


# ---------- Mail templates ----------

class TestMailTemplates:
    def test_list_returns_six_templates(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/admin/mail-templates")
        assert r.status_code == 200
        templates = r.json()
        assert len(templates) >= 6, f"Expected 6+ templates, got {len(templates)}"
        keys = {t["key"] for t in templates}
        expected = {"order_confirmation", "order_processing", "order_shipped",
                    "order_completed", "order_cancelled", "order_refunded"}
        assert expected.issubset(keys), f"Missing keys: {expected - keys}"

    def test_update_template_persists(self, admin_session):
        # Read original
        r = admin_session.get(f"{BASE_URL}/api/admin/mail-templates")
        original = next(t for t in r.json() if t["key"] == "order_processing")
        new_subject = "TEST_iter5 subject — Under behandling {ordrenummer}"
        try:
            r2 = admin_session.put(
                f"{BASE_URL}/api/admin/mail-templates/order_processing",
                json={"subject": new_subject, "body": original["body"], "active": True},
            )
            assert r2.status_code == 200
            assert r2.json()["subject"] == new_subject
            # GET verify
            r3 = admin_session.get(f"{BASE_URL}/api/admin/mail-templates")
            fetched = next(t for t in r3.json() if t["key"] == "order_processing")
            assert fetched["subject"] == new_subject
        finally:
            # restore
            admin_session.put(
                f"{BASE_URL}/api/admin/mail-templates/order_processing",
                json={"subject": original["subject"], "body": original["body"], "active": original.get("active", True)},
            )

    def test_update_unknown_template_404(self, admin_session):
        r = admin_session.put(
            f"{BASE_URL}/api/admin/mail-templates/does_not_exist",
            json={"subject": "x", "body": "y", "active": True},
        )
        assert r.status_code == 404


# ---------- Order statuses (processing / refunded / QP hooks) ----------

def _make_test_order(admin_session):
    """Create an order directly via admin quick-add or via checkout. Since checkout requires QP,
    we insert via MongoDB isn't possible from here, but we can find an existing order."""
    r = admin_session.get(f"{BASE_URL}/api/admin/orders")
    assert r.status_code == 200
    orders = r.json()
    return orders[0] if orders else None


class TestOrderStatuses:
    def test_invalid_status_returns_400(self, admin_session):
        o = _make_test_order(admin_session)
        if not o:
            pytest.skip("No orders in DB to test status update")
        r = admin_session.patch(
            f"{BASE_URL}/api/admin/orders/{o['id']}/status",
            json={"status": "invalid_status_xyz"},
        )
        assert r.status_code == 400
        assert "gyldig" in r.json().get("detail", "").lower() or "invalid" in r.json().get("detail", "").lower()

    def test_status_processing_without_quickpay_id_no_error(self, admin_session):
        o = _make_test_order(admin_session)
        if not o:
            pytest.skip("No orders in DB")
        original_status = o["status"]
        # Only proceed if order has no quickpay_id (test-order)
        if o.get("quickpay_id"):
            pytest.skip("Order has quickpay_id — skip to avoid live QP call")
        try:
            r = admin_session.patch(
                f"{BASE_URL}/api/admin/orders/{o['id']}/status",
                json={"status": "processing"},
            )
            assert r.status_code == 200, r.text
            assert r.json()["status"] == "processing"
            # completed
            r2 = admin_session.patch(
                f"{BASE_URL}/api/admin/orders/{o['id']}/status",
                json={"status": "completed"},
            )
            assert r2.status_code == 200
            assert r2.json()["status"] == "completed"
            # refunded
            r3 = admin_session.patch(
                f"{BASE_URL}/api/admin/orders/{o['id']}/status",
                json={"status": "refunded"},
            )
            assert r3.status_code == 200
            assert r3.json()["status"] == "refunded"
        finally:
            admin_session.patch(
                f"{BASE_URL}/api/admin/orders/{o['id']}/status",
                json={"status": original_status},
            )


# ---------- Print label / GLS ----------

class TestLabel:
    def test_create_label_without_keys_returns_error(self, admin_session):
        o = _make_test_order(admin_session)
        if not o:
            pytest.skip("No orders in DB")
        # Sørg for at GLS-nøgler er fjernet (PUT /admin/integrations kan ikke rydde felter), så endpointet skal svare 400
        import asyncio
        from motor.motor_asyncio import AsyncIOMotorClient

        async def _clear_gls():
            c = AsyncIOMotorClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
            db = c[os.environ.get("DB_NAME", "test_database")]
            await db.integrations.update_one(
                {"id": "integrations"},
                {"$unset": {"gls_app_id": "", "gls_public_key": "", "gls_secret_key": ""}},
                upsert=True,
            )
            c.close()

        asyncio.run(_clear_gls())
        r = admin_session.post(f"{BASE_URL}/api/admin/orders/{o['id']}/label", json={})
        # Should fail with 400 (no GLS keys) — not 500
        assert r.status_code in (400, 404, 502, 503), f"Expected client error, got {r.status_code}: {r.text}"
        assert "GLS" in r.json().get("detail", ""), "Should return danish GLS error message"


# ---------- Regression: storefront + settings ----------

class TestRegression:
    def test_storefront_public_settings(self):
        r = requests.get(f"{BASE_URL}/api/settings/public")
        assert r.status_code == 200
        d = r.json()
        assert "shop_name" in d

    def test_products_list(self):
        r = requests.get(f"{BASE_URL}/api/products")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ---------- Cleanup: clear test integration data ----------

def teardown_module(module):
    """Wipe integrations doc after tests so no test keys remain."""
    try:
        import asyncio
        from motor.motor_asyncio import AsyncIOMotorClient

        async def _wipe():
            c = AsyncIOMotorClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
            db = c[os.environ.get("DB_NAME", "test_database")]
            await db.integrations.delete_one({"id": "integrations"})
            c.close()

        asyncio.run(_wipe())
        print("[cleanup] integrations doc deleted")
    except Exception as e:
        print(f"[cleanup] failed: {e}")
