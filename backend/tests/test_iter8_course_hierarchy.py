"""Iteration 8: course hierarchy (modules → submodules → lessons), quiz stripping, and Q&A endpoints."""
import os

import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")


@pytest.fixture(scope="module")
def admin():
    s = requests.Session()
    r = s.post(f"{BASE_URL}/api/auth/login", json={"email": "akarimabad@gmail.com", "password": "DariusMoon2026!"})
    assert r.status_code == 200, r.text
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    return s


@pytest.fixture(scope="module")
def api_client():
    return requests.Session()


@pytest.fixture()
def module_on(admin):
    s = admin.get(f"{BASE_URL}/api/admin/settings").json()
    on = {**s, "courses_enabled": True}
    on.pop("quickpay_enabled", None)
    on.pop("id", None)
    admin.put(f"{BASE_URL}/api/admin/settings", json=on)
    yield
    s2 = admin.get(f"{BASE_URL}/api/admin/settings").json()
    off = {**s2, "courses_enabled": False}
    off.pop("quickpay_enabled", None)
    off.pop("id", None)
    admin.put(f"{BASE_URL}/api/admin/settings", json=off)


def _course_payload():
    return {
        "title": "TEST Hierarki Kursus",
        "slug": "test-hierarki-kursus",
        "description": "Hierarchy test",
        "price": 149,
        "published": True,
        "sections": [
            {
                "id": "m1",
                "title": "Modul 1",
                "lessons": [{"id": "l1", "title": "Direkte lektion", "youtube_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "text": "", "files": []}],
                "subsections": [
                    {
                        "id": "u1",
                        "title": "Undermodul A",
                        "lessons": [{"id": "l2", "title": "Underlektion", "youtube_url": "https://www.youtube.com/watch?v=abc1234567", "text": "", "files": [{"name": "f.pdf", "url": "/api/media/x"}]}],
                    }
                ],
                "quiz": [{"id": "q1", "question": "2+2?", "options": ["3", "4"], "correct": 1}],
            }
        ],
    }


def test_subsection_lessons_locked_and_quiz_stripped(admin, api_client, module_on):
    r = admin.post(f"{BASE_URL}/api/admin/courses", json=_course_payload())
    assert r.status_code == 200, r.text
    cid = r.json()["id"]
    try:
        r = api_client.get(f"{BASE_URL}/api/courses/test-hierarki-kursus")
        assert r.status_code == 200
        sec = r.json()["sections"][0]
        # direct lesson locked
        assert sec["lessons"][0]["locked"] is True
        assert "youtube_url" not in sec["lessons"][0]
        # subsection lesson locked
        sub_lesson = sec["subsections"][0]["lessons"][0]
        assert sub_lesson["locked"] is True
        assert "youtube_url" not in sub_lesson
        assert "files" not in sub_lesson
        # quiz stripped for non-enrolled
        assert "quiz" not in sec
    finally:
        admin.delete(f"{BASE_URL}/api/admin/courses/{cid}")


def test_enrolled_customer_gets_subsections_and_quiz(admin, api_client, module_on):
    payload = _course_payload()
    payload["price"] = 0  # free course → full access
    r = admin.post(f"{BASE_URL}/api/admin/courses", json=payload)
    assert r.status_code == 200, r.text
    cid = r.json()["id"]
    try:
        r = api_client.get(f"{BASE_URL}/api/courses/test-hierarki-kursus")
        assert r.status_code == 200
        sec = r.json()["sections"][0]
        assert sec["subsections"][0]["lessons"][0].get("locked") is not True
        assert "youtube_url" in sec["subsections"][0]["lessons"][0]
        assert sec["quiz"][0]["correct"] == 1
    finally:
        admin.delete(f"{BASE_URL}/api/admin/courses/{cid}")


def test_qa_flow(admin, api_client, module_on):
    payload = _course_payload()
    payload["price"] = 0
    r = admin.post(f"{BASE_URL}/api/admin/courses", json=payload)
    assert r.status_code == 200, r.text
    cid = r.json()["id"]
    try:
        # ask question (free course → open access)
        r = api_client.post(f"{BASE_URL}/api/courses/{cid}/qa", json={
            "name": "TEST_Kursist", "email": "qa@test.dk", "question": "Hvordan virker modul 1?", "section_id": "m1",
        })
        assert r.status_code == 200, r.text

        # listed publicly (with access)
        r = api_client.get(f"{BASE_URL}/api/courses/{cid}/qa")
        assert r.status_code == 200
        items = [q for q in r.json() if q["question"] == "Hvordan virker modul 1?"]
        assert len(items) == 1
        qid = items[0]["id"]
        assert items[0]["answer"] == ""
        assert "email" not in items[0]

        # admin answers
        r = admin.post(f"{BASE_URL}/api/admin/course-qa/{qid}/answer", json={"answer": "Se videoen i undermodul A."})
        assert r.status_code == 200
        r = api_client.get(f"{BASE_URL}/api/courses/{cid}/qa")
        answered = [q for q in r.json() if q["id"] == qid][0]
        assert answered["answer"] == "Se videoen i undermodul A."
        assert answered["section_id"] == "m1"

        # admin delete
        r = admin.delete(f"{BASE_URL}/api/admin/course-qa/{qid}")
        assert r.status_code == 200
    finally:
        admin.delete(f"{BASE_URL}/api/admin/courses/{cid}")


def test_qa_requires_access_for_paid(admin, api_client, module_on):
    r = admin.post(f"{BASE_URL}/api/admin/courses", json=_course_payload())
    assert r.status_code == 200, r.text
    cid = r.json()["id"]
    try:
        r = api_client.post(f"{BASE_URL}/api/courses/{cid}/qa", json={
            "name": "Anonym", "email": "anon@test.dk", "question": "Må jeg se?", "section_id": None,
        })
        assert r.status_code == 403
        r = api_client.get(f"{BASE_URL}/api/courses/{cid}/qa")
        assert r.status_code == 403
    finally:
        admin.delete(f"{BASE_URL}/api/admin/courses/{cid}")
