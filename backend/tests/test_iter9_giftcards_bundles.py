"""Iteration 9: gift cards (purchase/validate/redeem math) and product bundles."""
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


def _first_products(n=2):
    return requests.get(f"{BASE_URL}/api/products").json()[:n]


def test_giftcard_manual_create_validate_redeem_math(admin, api_client):
    # admin creates a manual gift card
    r = admin.post(f"{BASE_URL}/api/admin/giftcards", json={"amount": 200, "recipient_name": "TEST Modtager", "recipient_email": "", "message": ""})
    assert r.status_code == 200, r.text
    gc = r.json()
    assert gc["code"].startswith("DM-")
    assert gc["balance"] == 200
    assert gc["active"] is True

    # validate endpoint
    r = api_client.post(f"{BASE_URL}/api/giftcards/validate", json={"code": gc["code"]})
    assert r.status_code == 200
    assert r.json()["balance"] == 200

    # unknown code → 400
    r = api_client.post(f"{BASE_URL}/api/giftcards/validate", json={"code": "DM-XXXX-XXXX-XXXX"})
    assert r.status_code == 400

    # checkout with gift card: total reduced (order created; QP error afterwards is fine)
    p = _first_products(1)[0]
    r = api_client.post(f"{BASE_URL}/api/checkout", json={
        "customer": {"name": "TEST GC", "email": "gc@test.dk", "phone": "", "address": "Vej 1", "postal_code": "1000", "city": "Kbh"},
        "items": [{"product_id": p["id"], "quantity": 1}],
        "shipping_method": "home",
        "giftcard_code": gc["code"],
    })
    assert r.status_code == 400  # QuickPay not configured — order is created first
    orders = admin.get(f"{BASE_URL}/api/admin/orders").json()
    o = next(x for x in orders if x["customer"]["email"] == "gc@test.dk")
    expected = max(0.0, (p.get("sale_price") or p["price"]) + 69.0 - 200.0)
    assert abs(o["total"] - expected) < 0.01, o
    assert o["giftcard_code"] == gc["code"]
    assert o["giftcard_amount"] == min(200.0, (p.get("sale_price") or p["price"]) + 69.0)

    # deactivate → validate fails
    admin.patch(f"{BASE_URL}/api/admin/giftcards/{gc['id']}", json={"active": False})
    r = api_client.post(f"{BASE_URL}/api/giftcards/validate", json={"code": gc["code"]})
    assert r.status_code == 400

    # cleanup
    admin.delete(f"{BASE_URL}/api/admin/orders/{o['id']}")


def test_giftcard_purchase_requires_qp(admin, api_client):
    r = api_client.post(f"{BASE_URL}/api/giftcards", json={
        "amount": 250, "sender_name": "TEST S", "sender_email": "s@test.dk", "recipient_name": "", "recipient_email": "", "message": "",
    })
    assert r.status_code == 400
    assert "QuickPay" in r.json().get("detail", "")
    # order was still created as pending with giftcard meta
    orders = admin.get(f"{BASE_URL}/api/admin/orders").json()
    o = next(x for x in orders if x["customer"]["email"] == "s@test.dk")
    assert o["is_giftcard"] is True
    assert o["giftcard"]["amount"] == 250.0
    admin.delete(f"{BASE_URL}/api/admin/orders/{o['id']}")
    # invalid amount not in allowed list → 400 without creating order
    r = api_client.post(f"{BASE_URL}/api/giftcards", json={"amount": 123, "sender_name": "T", "sender_email": "t@test.dk"})
    assert r.status_code == 400
    orders = admin.get(f"{BASE_URL}/api/admin/orders").json()
    assert not any(x["customer"]["email"] == "t@test.dk" for x in orders)


def test_bundle_flow(admin, api_client):
    ps = _first_products(2)
    normal = sum((p.get("sale_price") or p["price"]) for p in ps)
    bundle_price = round(normal - 50, 2)

    r = admin.post(f"{BASE_URL}/api/admin/bundles", json={
        "title": "TEST Startpakke", "slug": "", "description": "", "image": "",
        "product_ids": [p["id"] for p in ps], "price_type": "fixed", "bundle_price": bundle_price, "discount_percent": 0, "active": True,
    })
    assert r.status_code == 200, r.text
    bundle = r.json()
    assert bundle["slug"] == "test-startpakke"

    # public list with computed prices
    r = api_client.get(f"{BASE_URL}/api/bundles")
    assert r.status_code == 200
    b = next(x for x in r.json() if x["id"] == bundle["id"])
    assert abs(b["normal_price"] - normal) < 0.01
    assert abs(b["final_price"] - bundle_price) < 0.01
    assert b["saving"] == 50

    # calculate with bundle_id
    r = api_client.post(f"{BASE_URL}/api/campaigns/calculate", json={
        "items": [{"product_id": p["id"], "quantity": 1} for p in ps], "bundle_id": bundle["id"],
    })
    assert r.status_code == 200
    body = r.json()
    assert abs(body["bundle_discount"] - 50) < 0.01
    assert body["bundle_title"] == "TEST Startpakke"

    # checkout with bundle: total = bundle_price + shipping (home 69)
    r = api_client.post(f"{BASE_URL}/api/checkout", json={
        "customer": {"name": "TEST B", "email": "bundle@test.dk", "phone": "", "address": "Vej 1", "postal_code": "1000", "city": "Kbh"},
        "items": [{"product_id": p["id"], "quantity": 1} for p in ps],
        "shipping_method": "home",
        "bundle_id": bundle["id"],
    })
    assert r.status_code == 400  # QP missing, order created first
    orders = admin.get(f"{BASE_URL}/api/admin/orders").json()
    o = next(x for x in orders if x["customer"]["email"] == "bundle@test.dk")
    assert abs(o["total"] - (bundle_price + 69.0)) < 0.01, o
    assert o["bundle_discount"] == 50
    assert o["bundle_title"] == "TEST Startpakke"

    # incomplete bundle cart → 400 with Danish message (before QP error)
    r = api_client.post(f"{BASE_URL}/api/checkout", json={
        "customer": {"name": "TEST B", "email": "bundle2@test.dk", "phone": "", "address": "Vej 1", "postal_code": "1000", "city": "Kbh"},
        "items": [{"product_id": ps[0]["id"], "quantity": 1}],
        "shipping_method": "home",
        "bundle_id": bundle["id"],
    })
    assert r.status_code == 400
    assert "pakken" in r.json().get("detail", "").lower()
    orders = admin.get(f"{BASE_URL}/api/admin/orders").json()
    assert not any(x["customer"]["email"] == "bundle2@test.dk" for x in orders)

    # cleanup
    admin.delete(f"{BASE_URL}/api/admin/orders/{o['id']}")
    admin.delete(f"{BASE_URL}/api/admin/bundles/{bundle['id']}")
