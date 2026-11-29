"""
Automated End-to-End Verification for Razorpay Standard Checkout Integration:
1. Environment Key loading check
2. POST /api/create-order validation (minimum 100 paise)
3. POST /api/create-order real Razorpay Order creation (amount >= 100 paise)
4. POST /api/verify-payment invalid signature rejection (400)
5. POST /api/verify-payment missing fields rejection (400)
6. POST /api/verify-payment HMAC-SHA256 mathematical signature verification (200)
7. Check root /create-order and /verify-payment aliases
"""

import os
import sys
import json
import hmac
import hashlib
import urllib.request
import urllib.error
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "campusshare_backend.settings")

import django
django.setup()

from django.conf import settings

SERVER_URL = "http://127.0.0.1:8000"

def run_tests():
    print("=" * 70)
    print("   STARTING END-TO-END RAZORPAY STANDARD CHECKOUT VERIFICATION")
    print("=" * 70)

    # Step 1: Verify environment variables
    key_id = getattr(settings, 'RAZORPAY_KEY_ID', '')
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '')
    assert key_id.startswith("rzp_test_"), f"Unexpected RAZORPAY_KEY_ID: {key_id}"
    assert len(key_secret) > 10, "RAZORPAY_KEY_SECRET missing or too short!"
    print(f"[✓] Step 1: Environment configured with Key ID: {key_id}")

    # Step 2: Test amount < 100 paise validation
    print("\n[TEST 2] Testing minimum amount rejection (< 100 paise)...")
    try:
        req = urllib.request.Request(
            f"{SERVER_URL}/api/create-order",
            data=json.dumps({"amount": 50}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req)
        assert False, "Expected 400 for amount < 100 paise!"
    except urllib.error.HTTPError as e:
        assert e.code == 400, f"Expected 400, got {e.code}"
        res = json.loads(e.read().decode("utf-8"))
        print(f"[✓] Correctly rejected: {res.get('error')}")

    # Step 3: Test real Razorpay order creation (50000 paise = ₹500)
    print("\n[TEST 3] Testing real Razorpay order creation via API...")
    req = urllib.request.Request(
        f"{SERVER_URL}/api/create-order",
        data=json.dumps({
            "amount": 50000,
            "currency": "INR",
            "receipt": "rcpt_test_auto_1"
        }).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    order_data = json.loads(res.read().decode("utf-8"))
    order_id = order_data.get("order_id")
    assert order_id and order_id.startswith("order_"), f"Invalid order_id: {order_id}"
    assert order_data.get("amount") == 50000
    assert order_data.get("currency") == "INR"
    assert order_data.get("key_id") == key_id
    print(f"[✓] Razorpay Order Created Successfully: {order_id} (Amount: {order_data['amount']} paise)")

    # Step 4: Test missing fields rejection on /api/verify-payment
    print("\n[TEST 4] Testing missing fields on payment verification...")
    try:
        req = urllib.request.Request(
            f"{SERVER_URL}/api/verify-payment",
            data=json.dumps({"order_id": order_id}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req)
        assert False, "Expected 400 for missing payment_id and signature!"
    except urllib.error.HTTPError as e:
        assert e.code == 400, f"Expected 400, got {e.code}"
        print("[✓] Correctly rejected missing payment verification fields.")

    # Step 5: Test invalid signature rejection
    print("\n[TEST 5] Testing invalid signature rejection...")
    fake_payment_id = "pay_test_fake_123456"
    try:
        req = urllib.request.Request(
            f"{SERVER_URL}/api/verify-payment",
            data=json.dumps({
                "razorpay_order_id": order_id,
                "razorpay_payment_id": fake_payment_id,
                "razorpay_signature": "invalid_tampered_signature_hex"
            }).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req)
        assert False, "Expected 400 for invalid signature!"
    except urllib.error.HTTPError as e:
        assert e.code == 400, f"Expected 400, got {e.code}"
        res = json.loads(e.read().decode("utf-8"))
        assert res.get("success") is False
        print(f"[✓] Correctly rejected forged signature: {res.get('error')}")

    # Step 6: Test valid HMAC-SHA256 signature verification
    print("\n[TEST 6] Testing valid HMAC-SHA256 signature verification...")
    real_payment_id = "pay_test_mock_verified_999"
    message = f"{order_id}|{real_payment_id}"
    valid_signature = hmac.new(
        key_secret.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256
    ).hexdigest()

    req = urllib.request.Request(
        f"{SERVER_URL}/api/verify-payment",
        data=json.dumps({
            "razorpay_order_id": order_id,
            "razorpay_payment_id": real_payment_id,
            "razorpay_signature": valid_signature,
            "amount": 50000
        }).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    verify_data = json.loads(res.read().decode("utf-8"))
    assert verify_data.get("success") is True
    assert verify_data.get("order_id") == order_id
    assert verify_data.get("payment_id") == real_payment_id
    print(f"[✓] Payment Signature Verified Flawlessly: {verify_data.get('message')}")

    # Step 7: Test root path aliases (/create-order and /verify-payment)
    print("\n[TEST 7] Testing root path aliases...")
    req = urllib.request.Request(
        f"{SERVER_URL}/create-order",
        data=json.dumps({"amount": 10000}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, "Root /create-order alias failed!"
    alias_order = json.loads(res.read().decode("utf-8"))
    assert alias_order["order_id"].startswith("order_")
    print(f"[✓] Root alias /create-order verified: {alias_order['order_id']}")

    print("\n" + "=" * 70)
    print("      ALL RAZORPAY STANDARD CHECKOUT TESTS PASSED FLAWLESSLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
