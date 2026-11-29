"""
Test Suite: Real Financial Ledger, Razorpay Verification & 72-Hour Manual Payout Desk
Validates:
1. Rejection of direct simulated wallet top-up (403 Forbidden).
2. Genuine Razorpay signature verification & real transaction logging.
3. Admin real gateway transactions query & metrics calculation.
4. Student withdrawal request with 24-72 hours queue & balance hold.
5. In-app student notification on withdrawal queuing.
6. Admin retrieval of withdrawal queue with destination details.
7. Admin manual payout confirmation with Bank UTR number & disbursal notification.
8. Admin payout rejection with automatic wallet refund & student alert.
"""

import os
import json
import hmac
import hashlib
import urllib.request
import urllib.error
from datetime import datetime, timezone
from pathlib import Path
from dotenv import load_dotenv
import sys

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
load_dotenv(BASE_DIR / ".env", override=True)
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'campusshare_backend.settings')
import django
django.setup()

from django.conf import settings
from campusshare_backend.db import (
    get_users_collection,
    get_withdrawals_collection,
    get_wallet_transactions_collection,
    get_notifications_collection
)
from accounts.utils import hash_password

def make_req(url, method="GET", payload=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req) as resp:
        body = json.loads(resp.read().decode("utf-8"))
        return resp.getcode(), body

def run_tests():
    print("=" * 65)
    print("  TESTING REAL FINANCIAL LEDGER & 72-HOUR MANUAL PAYOUT FLOW")
    print("=" * 65)

    users_col = get_users_collection()
    withdrawals_col = get_withdrawals_collection()
    tx_col = get_wallet_transactions_collection()
    notifs_col = get_notifications_collection()

    student_email = "fin_student_test@campus.edu"
    admin_email = "fin_admin_test@campus.edu"
    test_password = "Password123!"

    # Clean up any past test data
    users_col.delete_many({"email": {"$in": [student_email, admin_email]}})
    withdrawals_col.delete_many({"user_email": student_email})
    tx_col.delete_many({"user_email": student_email})

    # Setup student with verified ID and ₹500 initial balance
    student_doc = {
        "email": student_email,
        "name": "Arjun Patel",
        "password_hash": hash_password(test_password),
        "college_id": "STU_FIN_202",
        "campus_name": "LPU Tech Campus",
        "role": "STUDENT",
        "is_email_verified": True,
        "is_blocked": False,
        "id_card_status": "VERIFIED",
        "wallet_balance": 500.0,
        "trust_score": 4.9,
        "phone": "+91 98765 43210",
        "hostel_block": "Block B, Room 204",
        "created_at": datetime.now(timezone.utc)
    }
    users_col.insert_one(student_doc)

    # Setup admin
    admin_doc = {
        "email": admin_email,
        "name": "Finance Admin Sen",
        "password_hash": hash_password(test_password),
        "college_id": "ADM_FIN_001",
        "campus_name": "Central Campus",
        "role": "ADMIN",
        "is_email_verified": True,
        "is_blocked": False,
        "wallet_balance": 0.0,
        "trust_score": 5.0,
        "created_at": datetime.now(timezone.utc)
    }
    users_col.insert_one(admin_doc)
    print("[✓] Initialized verified student and admin accounts.")

    # Login student and admin
    _, student_login = make_req("http://127.0.0.1:8000/api/accounts/login/", "POST", {
        "email": student_email,
        "password": test_password
    })
    student_token = student_login["token"]

    _, admin_login = make_req("http://127.0.0.1:8000/api/accounts/admin/login/", "POST", {
        "email": admin_email,
        "password": test_password
    })
    admin_token = admin_login["token"]
    print("[✓] Authenticated student and administrator.")

    # -------------------------------------------------------------
    # TEST 1: Direct Fake Wallet Top-Up is Blocked (403 Forbidden)
    # -------------------------------------------------------------
    print("\n[TEST 1] Verifying direct simulated wallet top-up is blocked...")
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/accounts/wallet/",
        data=json.dumps({"amount": 1000.0}).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {student_token}"},
        method="POST"
    )
    try:
        urllib.request.urlopen(req)
        assert False, "Direct fake top-up should have been rejected with 403 Forbidden!"
    except urllib.error.HTTPError as e:
        assert e.code == 403, f"Expected 403, got {e.code}"
        body = json.loads(e.read().decode("utf-8"))
        assert body.get("requires_payment_gateway") is True
        print(f"[✓] Direct top-up securely blocked with HTTP 403 Forbidden: '{body.get('error')}'")

    # -------------------------------------------------------------
    # TEST 2: Genuine Razorpay Signature Verification & Real Logging
    # -------------------------------------------------------------
    print("\n[TEST 2] Verifying genuine Razorpay payment verification...")
    order_id = f"order_real_{int(datetime.now(timezone.utc).timestamp())}"
    payment_id = f"pay_real_{int(datetime.now(timezone.utc).timestamp())}"
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', 'test_secret')

    # Generate mathematically authentic signature
    msg = f"{order_id}|{payment_id}"
    real_signature = hmac.new(key_secret.encode('utf-8'), msg.encode('utf-8'), hashlib.sha256).hexdigest()

    code, verify_res = make_req(
        "http://127.0.0.1:8000/api/accounts/razorpay/verify-payment/",
        "POST",
        {
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": real_signature,
            "amount": 50000 # 50000 paise = ₹500
        },
        token=student_token
    )
    assert code == 200, f"Expected 200, got {code}"
    assert verify_res.get("success") is True

    # Student balance should be 500 + 500 = ₹1,000
    student_profile = users_col.find_one({"email": student_email})
    assert student_profile["wallet_balance"] == 1000.0
    print(f"[✓] Razorpay payment {payment_id} verified. Student balance updated to ₹{student_profile['wallet_balance']:.2f}")

    # -------------------------------------------------------------
    # TEST 3: Admin Real Transactions Feed
    # -------------------------------------------------------------
    print("\n[TEST 3] Admin querying real Razorpay transactions feed...")
    code, real_txs_res = make_req(
        "http://127.0.0.1:8000/api/accounts/admin/transactions/real/",
        "GET",
        token=admin_token
    )
    assert code == 200, f"Expected 200, got {code}"
    tx_list = real_txs_res.get("transactions", [])
    assert any(t.get("payment_id") == payment_id for t in tx_list), "Verified Razorpay payment not found in real ledger"
    metrics = real_txs_res.get("metrics", {})
    assert metrics.get("total_real_inflow", 0) >= 500.0
    print(f"[✓] Real transactions feed verified. Total gateway inflow: ₹{metrics.get('total_real_inflow')}")

    # -------------------------------------------------------------
    # TEST 4: Student Withdrawal Request to UPI with 24-72h Notice
    # -------------------------------------------------------------
    print("\n[TEST 4] Student submitting withdrawal request to UPI...")
    wdr_payload = {
        "amount": 300.0,
        "payout_method": "UPI",
        "destination_upi": "arjun.patel@oksbi"
    }
    code, wdr_res = make_req(
        "http://127.0.0.1:8000/api/accounts/withdraw/",
        "POST",
        wdr_payload,
        token=student_token
    )
    assert code == 201, f"Expected 201, got {code}"
    request_id_1 = wdr_res["request_id"]
    assert wdr_res["status"] == "PENDING"
    assert "24 to 72" in wdr_res["processing_window"]
    assert wdr_res["wallet_balance"] == 700.0 # ₹1000 - ₹300 = ₹700
    print(f"[✓] Withdrawal #{request_id_1} created. Balance held: ₹700 remaining. Processing: {wdr_res['processing_window']}")

    # -------------------------------------------------------------
    # TEST 5: Verify Student In-App Notification for Queued Payout
    # -------------------------------------------------------------
    print("\n[TEST 5] Checking student queued withdrawal notification...")
    notifs = list(notifs_col.find({"user_id": student_doc["_id"], "type": "WITHDRAWAL_QUEUED"}))
    assert len(notifs) >= 1, "Notification for queued withdrawal not found"
    print(f"[✓] Student notified: '{notifs[-1]['title']}' - '{notifs[-1]['message']}'")

    # -------------------------------------------------------------
    # TEST 6: Admin Retrieval of Withdrawal Queue
    # -------------------------------------------------------------
    print("\n[TEST 6] Admin fetching withdrawal queue...")
    code, admin_queue = make_req(
        "http://127.0.0.1:8000/api/accounts/admin/withdrawals/?status=PENDING",
        "GET",
        token=admin_token
    )
    assert code == 200, f"Expected 200, got {code}"
    pending_list = admin_queue.get("withdrawals", [])
    target_wdr = next((w for w in pending_list if w.get("request_id") == request_id_1), None)
    assert target_wdr is not None, "Pending withdrawal request not found in admin queue"
    assert target_wdr["destination_upi"] == "arjun.patel@oksbi"
    assert target_wdr["college_id"] == "STU_FIN_202"
    print(f"[✓] Admin queue retrieved. Target request #{request_id_1} present with UPI VPA '{target_wdr['destination_upi']}'.")

    # -------------------------------------------------------------
    # TEST 7: Admin Manual Payout Disbursal with Bank UTR
    # -------------------------------------------------------------
    print("\n[TEST 7] Admin confirming manual disbursal with Bank UTR...")
    utr_test = "431092849201"
    disburse_payload = {
        "bank_utr_number": utr_test,
        "admin_notes": "Transferred via SBI Current Account IMPS Payout Desk"
    }
    code, disburse_res = make_req(
        f"http://127.0.0.1:8000/api/accounts/admin/withdrawals/{target_wdr['_id']}/disburse/",
        "POST",
        disburse_payload,
        token=admin_token
    )
    assert code == 200, f"Expected 200, got {code}"
    disbursed_doc = disburse_res.get("withdrawal", {})
    assert disbursed_doc.get("status") == "DISBURSED"
    assert disbursed_doc.get("bank_utr_number") == utr_test
    print(f"[✓] Payout #{request_id_1} marked DISBURSED with Bank UTR '{utr_test}'.")

    # Verify student disbursal notification
    disburse_notifs = list(notifs_col.find({"user_id": student_doc["_id"], "type": "WITHDRAWAL_DISBURSED"}))
    assert len(disburse_notifs) >= 1, "Disbursal notification not found"
    assert utr_test in disburse_notifs[-1]["message"], "UTR number not included in student notification"
    print(f"[✓] Student received confirmation alert: '{disburse_notifs[-1]['message']}'")

    # -------------------------------------------------------------
    # TEST 8: Student Withdrawal to Bank & Admin Rejection with Refund
    # -------------------------------------------------------------
    print("\n[TEST 8] Student requesting bank withdrawal & Admin rejecting with refund...")
    bank_wdr_payload = {
        "amount": 250.0,
        "payout_method": "BANK",
        "bank_account": "918237491029",
        "bank_ifsc": "SBIN0001234",
        "beneficiary_name": "Arjun Patel"
    }
    code, bank_wdr_res = make_req(
        "http://127.0.0.1:8000/api/accounts/withdraw/",
        "POST",
        bank_wdr_payload,
        token=student_token
    )
    assert code == 201, f"Expected 201, got {code}"
    request_id_2 = bank_wdr_res["request_id"]
    wdr_id_2 = bank_wdr_res["withdrawal"]["_id"]
    assert bank_wdr_res["wallet_balance"] == 450.0 # ₹700 - ₹250 = ₹450

    # Admin rejects payout due to account mismatch
    reject_reason = "Account holder name mismatch with bank records"
    code, reject_res = make_req(
        f"http://127.0.0.1:8000/api/accounts/admin/withdrawals/{wdr_id_2}/reject/",
        "POST",
        {"rejection_reason": reject_reason},
        token=admin_token
    )
    assert code == 200, f"Expected 200, got {code}"
    rejected_doc = reject_res.get("withdrawal", {})
    assert rejected_doc.get("status") == "REJECTED"
    assert rejected_doc.get("rejection_reason") == reject_reason

    # Student balance should be restored to ₹700
    student_restored = users_col.find_one({"email": student_email})
    assert student_restored["wallet_balance"] == 700.0, f"Expected ₹700 restored, got {student_restored['wallet_balance']}"
    print(f"[✓] Payout #{request_id_2} successfully rejected. ₹250 refunded. Wallet balance restored to ₹{student_restored['wallet_balance']:.2f}")

    # Clean up test records
    users_col.delete_many({"email": {"$in": [student_email, admin_email]}})
    withdrawals_col.delete_many({"user_email": student_email})
    tx_col.delete_many({"user_email": student_email})
    notifs_col.delete_many({"user_id": student_doc["_id"]})
    print("\n[✓] Test data cleaned up successfully.")

    print("\n" + "=" * 65)
    print("  ALL FINANCIAL LEDGER & MANUAL PAYOUT TESTS PASSED FLAWLESSLY!")
    print("=" * 65)

if __name__ == "__main__":
    run_tests()
