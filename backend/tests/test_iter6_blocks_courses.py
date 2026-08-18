"""Iteration 6 backend tests: block-based pages editor, forside blocks, logo/footer settings,
courses module (toggle, CRUD, free/paid checkout, comments, enrollments)."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8001").rstrip("/")
ADMIN_EMAIL = "akarimabad@gmail.com"
ADMIN_PASSWORD = "DariusMoon2026!"


@pytest.fixture(scope="module")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def admin_token(api_client):
    r = api_client.post(f"{BASE_URL}/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    if r.status_code != 200:
        pytest.skip(f"Admin login failed: {r.status_code} {r.text[:200]}")
    tok = r.json().get("token") or r.json().get("access_token")
    assert tok, f"No token in response: {r.json()}"
    return tok


@pytest.fixture(scope="module")
def admin(api_client, admin_token):
    api_client.headers.update({"Authorization": f"Bearer {admin_token}"})
    return api_client


# ---------- Pages / Block editor ----------

class TestPagesBlocks:
    def test_forside_exists_and_has_blocks(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/pages/forside")
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["slug"] == "forside"
        assert isinstance(data.get("blocks"), list)
        assert len(data["blocks"]) >= 1
        types = [b.get("type") for b in data["blocks"]]
        assert "hero" in types, f"Expected hero block on forside: {types}"

    def test_om_os_migrated_to_blocks(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/pages/om-os")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data.get("blocks"), list) and len(data["blocks"]) >= 1

    def test_handelsbetingelser_has_faq_block(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/pages/handelsbetingelser")
        assert r.status_code == 200
        blocks = r.json().get("blocks", [])
        assert any(b.get("type") == "faq" for b in blocks)

    def test_create_update_delete_page_with_blocks(self, admin):
        # CREATE
        payload = {
            "title": "TEST_Blok Side",
            "slug": "test-blok-side",
            "blocks": [
                {"id": "b1", "type": "cta", "data": {"heading": "Original CTA", "text": "Hej", "button_text": "Klik", "button_url": "/shop"}}
            ],
            "published": True,
            "in_menu": False,
        }
        r = admin.post(f"{BASE_URL}/api/admin/pages", json=payload)
        assert r.status_code == 200, r.text
        page = r.json()
        pid = page["id"]
        assert page["title"] == "TEST_Blok Side"
        assert len(page["blocks"]) == 1
        assert page["blocks"][0]["data"]["heading"] == "Original CTA"

        # PUBLIC GET
        r = admin.get(f"{BASE_URL}/api/pages/{page['slug']}")
        assert r.status_code == 200
        assert r.json()["blocks"][0]["type"] == "cta"

        # UPDATE - add block and change first
        upd = {
            "title": "TEST_Blok Side",
            "slug": page["slug"],
            "blocks": [
                {"id": "b1", "type": "cta", "data": {"heading": "Opdateret CTA", "text": "", "button_text": "Se", "button_url": "/shop"}},
                {"id": "b2", "type": "quote", "data": {"text": "Skønhed", "author": "DM"}},
            ],
            "published": True,
            "in_menu": False,
        }
        r = admin.put(f"{BASE_URL}/api/admin/pages/{pid}", json=upd)
        assert r.status_code == 200, r.text
        updated = r.json()
        assert len(updated["blocks"]) == 2
        assert updated["blocks"][0]["data"]["heading"] == "Opdateret CTA"

        # Verify persistence
        r = admin.get(f"{BASE_URL}/api/admin/pages/{pid}")
        assert r.status_code == 200
        assert len(r.json()["blocks"]) == 2

        # DELETE
        r = admin.delete(f"{BASE_URL}/api/admin/pages/{pid}")
        assert r.status_code == 200

        r = admin.get(f"{BASE_URL}/api/admin/pages/{pid}")
        assert r.status_code == 404

    def test_edit_forside_hero_and_restore(self, admin):
        # Get forside via admin list
        pages = admin.get(f"{BASE_URL}/api/admin/pages").json()
        forside = next((p for p in pages if p["slug"] == "forside"), None)
        assert forside, "Forside not found in admin pages"

        original_blocks = forside["blocks"]
        original_hero = next((b for b in original_blocks if b.get("type") == "hero"), None)
        assert original_hero
        original_heading = original_hero["data"].get("heading")

        # Change hero heading
        modified = [
            {**b, "data": {**b["data"], "heading": "TEST_MIDLERTIDIG"}} if b.get("type") == "hero" else b
            for b in original_blocks
        ]
        r = admin.put(f"{BASE_URL}/api/admin/pages/{forside['id']}", json={
            "title": forside["title"], "slug": "forside",
            "blocks": modified, "published": True, "in_menu": False,
        })
        assert r.status_code == 200

        # Verify via public
        r = admin.get(f"{BASE_URL}/api/pages/forside")
        hero = next(b for b in r.json()["blocks"] if b.get("type") == "hero")
        assert hero["data"]["heading"] == "TEST_MIDLERTIDIG"

        # Restore
        r = admin.put(f"{BASE_URL}/api/admin/pages/{forside['id']}", json={
            "title": forside["title"], "slug": "forside",
            "blocks": original_blocks, "published": True, "in_menu": False,
        })
        assert r.status_code == 200

        # Verify restored
        r = admin.get(f"{BASE_URL}/api/pages/forside")
        hero = next(b for b in r.json()["blocks"] if b.get("type") == "hero")
        assert hero["data"].get("heading") == original_heading


# ---------- Settings: logo_height & footer_text ----------

class TestSettingsIdentity:
    def test_public_settings_has_logo_height_and_footer_text(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/settings/public")
        assert r.status_code == 200
        d = r.json()
        assert "logo_height" in d
        assert "footer_text" in d
        assert isinstance(d["logo_height"], int)

    def test_update_logo_height_and_footer(self, admin):
        current = admin.get(f"{BASE_URL}/api/admin/settings").json()
        original_h = current.get("logo_height", 32)
        original_ft = current.get("footer_text", "")

        payload = {**current, "logo_height": 48, "footer_text": "TEST_Ny footer-tekst"}
        payload.pop("quickpay_enabled", None)
        payload.pop("id", None)
        r = admin.put(f"{BASE_URL}/api/admin/settings", json=payload)
        assert r.status_code == 200, r.text

        r = admin.get(f"{BASE_URL}/api/settings/public")
        assert r.json()["logo_height"] == 48
        assert r.json()["footer_text"] == "TEST_Ny footer-tekst"

        # Restore
        payload = {**current, "logo_height": original_h, "footer_text": original_ft}
        payload.pop("quickpay_enabled", None)
        payload.pop("id", None)
        admin.put(f"{BASE_URL}/api/admin/settings", json=payload)


# ---------- Courses module ----------

class TestCoursesModule:
    def test_module_disabled_returns_empty_list(self, admin, api_client):
        # Ensure module OFF first
        s = admin.get(f"{BASE_URL}/api/admin/settings").json()
        s_off = {**s, "courses_enabled": False}
        s_off.pop("quickpay_enabled", None); s_off.pop("id", None)
        admin.put(f"{BASE_URL}/api/admin/settings", json=s_off)

        r = api_client.get(f"{BASE_URL}/api/courses")
        assert r.status_code == 200
        assert r.json() == []

        r = api_client.get(f"{BASE_URL}/api/settings/public")
        assert r.json()["courses_enabled"] is False

    def test_enable_module_and_full_course_flow(self, admin, api_client):
        # Enable
        s = admin.get(f"{BASE_URL}/api/admin/settings").json()
        s_on = {**s, "courses_enabled": True}
        s_on.pop("quickpay_enabled", None); s_on.pop("id", None)
        r = admin.put(f"{BASE_URL}/api/admin/settings", json=s_on)
        assert r.status_code == 200

        r = api_client.get(f"{BASE_URL}/api/settings/public")
        assert r.json()["courses_enabled"] is True

        # Create free course
        payload = {
            "title": "TEST_Gratis Kursus",
            "slug": "test-gratis-kursus",
            "description": "Test-beskrivelse",
            "image": "",
            "price": 0,
            "published": True,
            "sections": [{
                "id": "s1", "title": "Sektion 1",
                "lessons": [
                    {"id": "l1", "title": "Lektion 1", "youtube_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "text": "intro", "files": []},
                    {"id": "l2", "title": "Lektion 2", "youtube_url": "", "text": "tekst", "files": [{"name": "note.txt", "url": "/api/media/xxx"}]},
                ],
            }],
        }
        r = admin.post(f"{BASE_URL}/api/admin/courses", json=payload)
        assert r.status_code == 200, r.text
        course = r.json()
        cid = course["id"]

        try:
            # List (public)
            r = api_client.get(f"{BASE_URL}/api/courses")
            assert r.status_code == 200
            titles = [c["title"] for c in r.json()]
            assert "TEST_Gratis Kursus" in titles

            # Detail (free → full unlocked)
            r = api_client.get(f"{BASE_URL}/api/courses/{course['slug']}")
            assert r.status_code == 200
            detail = r.json()
            lesson = detail["sections"][0]["lessons"][0]
            assert not lesson.get("locked")
            assert lesson.get("youtube_url", "").startswith("https://")

            # Add comment
            r = api_client.post(f"{BASE_URL}/api/courses/{cid}/comments", json={
                "name": "TEST_Kursist", "email": "test@example.com", "text": "Godt kursus!", "lesson_id": "l1",
            })
            assert r.status_code == 200

            # Admin sees comment
            r = admin.get(f"{BASE_URL}/api/admin/course-comments")
            assert r.status_code == 200
            comments = [c for c in r.json() if c["course_id"] == cid]
            assert len(comments) >= 1
            comment_id = comments[0]["id"]
            assert comments[0]["name"] == "TEST_Kursist"
            assert comments[0]["read"] is False

            # Mark read
            r = admin.patch(f"{BASE_URL}/api/admin/course-comments/{comment_id}/read")
            assert r.status_code == 200

            # Delete comment
            r = admin.delete(f"{BASE_URL}/api/admin/course-comments/{comment_id}")
            assert r.status_code == 200

            # Free checkout requires customer account → register (or log in if the account exists from a previous run)
            reg = api_client.post(f"{BASE_URL}/api/shop/auth/register", json={"name": "Free", "email": "free@test.dk", "password": "testkode123"})
            if reg.status_code != 200:
                reg = api_client.post(f"{BASE_URL}/api/shop/auth/login", json={"email": "free@test.dk", "password": "testkode123"})
            assert reg.status_code == 200
            cust_headers = {"Authorization": f"Bearer {reg.json()['token']}"}
            r = api_client.post(f"{BASE_URL}/api/checkout-course", json={"course_id": cid}, headers=cust_headers)
            assert r.status_code == 200
            body = r.json()
            assert body.get("free") is True
            assert body.get("access_url", "").startswith(f"/kursus/{course['slug']}")
        finally:
            # Cleanup course
            admin.delete(f"{BASE_URL}/api/admin/courses/{cid}")

    def test_paid_course_locks_lessons_and_qp_missing(self, admin, api_client):
        # Ensure enabled
        s = admin.get(f"{BASE_URL}/api/admin/settings").json()
        s_on = {**s, "courses_enabled": True}
        s_on.pop("quickpay_enabled", None); s_on.pop("id", None)
        admin.put(f"{BASE_URL}/api/admin/settings", json=s_on)

        payload = {
            "title": "TEST_Betalt Kursus",
            "slug": "test-betalt-kursus",
            "description": "Paid",
            "price": 199,
            "published": True,
            "sections": [{"id": "s1", "title": "Sektion",
                          "lessons": [{"id": "l1", "title": "L1", "youtube_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "text": "", "files": []}]}],
        }
        r = admin.post(f"{BASE_URL}/api/admin/courses", json=payload)
        assert r.status_code == 200
        course = r.json()
        cid = course["id"]

        try:
            # Public detail without token → lessons locked, no youtube_url
            r = api_client.get(f"{BASE_URL}/api/courses/{course['slug']}")
            assert r.status_code == 200
            lesson = r.json()["sections"][0]["lessons"][0]
            assert lesson.get("locked") is True
            assert "youtube_url" not in lesson

            # Attempt checkout (logged-in customer required; register or log in) → QP not configured → 400/503 with Danish error
            reg = api_client.post(f"{BASE_URL}/api/shop/auth/register", json={"name": "N", "email": "x@test.dk", "password": "testkode123"})
            if reg.status_code != 200:
                reg = api_client.post(f"{BASE_URL}/api/shop/auth/login", json={"email": "x@test.dk", "password": "testkode123"})
            assert reg.status_code == 200
            cust_headers = {"Authorization": f"Bearer {reg.json()['token']}"}
            r = api_client.post(f"{BASE_URL}/api/checkout-course", json={"course_id": cid}, headers=cust_headers)
            assert r.status_code in (400, 503), f"unexpected: {r.status_code} {r.text}"
            body = r.json()
            msg = str(body.get("detail") or body.get("message") or body).lower()
            assert "quickpay" in msg or "konfigureret" in msg
        finally:
            admin.delete(f"{BASE_URL}/api/admin/courses/{cid}")

    def test_disable_module_hides_courses(self, admin, api_client):
        s = admin.get(f"{BASE_URL}/api/admin/settings").json()
        s_off = {**s, "courses_enabled": False}
        s_off.pop("quickpay_enabled", None); s_off.pop("id", None)
        admin.put(f"{BASE_URL}/api/admin/settings", json=s_off)

        r = api_client.get(f"{BASE_URL}/api/courses")
        assert r.status_code == 200
        assert r.json() == []


# ---------- Regression smoke: existing endpoints ----------

class TestRegressionSmoke:
    def test_products_list(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/products")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_menus_public(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/menus")
        assert r.status_code == 200

    def test_admin_orders_load(self, admin):
        r = admin.get(f"{BASE_URL}/api/admin/orders")
        assert r.status_code == 200

    def test_admin_pages_list(self, admin):
        r = admin.get(f"{BASE_URL}/api/admin/pages")
        assert r.status_code == 200
        pages = r.json()
        slugs = [p["slug"] for p in pages]
        assert "forside" in slugs
