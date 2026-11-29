"""
End-to-end verification script for RentAxe Forgot Password System:
1. Rejection of invalid/unregistered email (404)
2. Initiation of password reset (POST /api/accounts/forgot-password/)
3. OTP dispatch and database record verification in email_otps
4. Verification of reset OTP (POST /api/accounts/verify-reset-otp/)
5. Enforcement of minimum password length
6. Execution of password reset (POST /api/accounts/reset-password/)
7. Verification that old password is no longer accepted (Authentication Rejected)
8. Verification that new password logs in successfully (JWT issued)
"""

import os
import sys
import json
import urllib.request
import urllib.error
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "campusshare_backend.settings")

import django
django.setup()

from campusshare_backend.db import get_users_collection, get_email_otps_collection
from accounts.utils import hash_password

SERVER_URL = "http://127.0.0.1:8000"

def run_tests():
    print("=" * 70)
    print("   STARTING END-TO-END VERIFICATION: FORGOT PASSWORD WORKFLOW")
    print("=" * 70)

    users_col = get_users_collection()
    otps_col = get_email_otps_collection()

    test_email = "teststudent_reset@university.edu"
    initial_password = "OldSecretPassword123"
    updated_password = "BrandNewSuperSecurePassword456"

    # Step 1: Clean any existing test records
    users_col.delete_many({"email": test_email})
    otps_col.delete_many({"email": test_email})

    # Step 2: Test requesting reset for non-existent email (Should return 404)
    print("\n[TEST 1] Requesting password reset for unregistered email...")
    try:
        req = urllib.request.Request(
            f"{SERVER_URL}/api/accounts/forgot-password/",
            data=json.dumps({"email": "nonexistent_user@campus.edu"}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req)
        assert False, "Expected 404 for unregistered email!"
    except urllib.error.HTTPError as e:
        assert e.code == 404, f"Expected 404, got {e.code}"
        data = json.loads(e.read().decode("utf-8"))
        print(f"[✓] Correctly rejected unregistered email: {data.get('error')}")

    # Step 3: Create registered student account with initial password
    print("\n[TEST 2] Seeding registered student account...")
    now = datetime.now(timezone.utc)
    student_doc = {
        "email": test_email,
        "name": "Alex River",
        "password_hash": hash_password(initial_password),
        "college_id": "2024CS999",
        "campus_name": "Indian Institute of Technology",
        "is_email_verified": True,
        "id_card_status": "VERIFIED",
        "verification_tier": "ID_VERIFIED",
        "role": "STUDENT",
        "is_blocked": False,
        "wallet_balance": 100.0,
        "created_at": now,
        "updated_at": now
    }
    user_res = users_col.insert_one(student_doc)
    user_id = user_res.inserted_id
    print(f"[✓] Created student account: {test_email} (ID: {user_id})")

    # Step 4: Verify initial password works for login
    login_req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/login/",
        data=json.dumps({"email": test_email, "password": initial_password}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    login_res = urllib.request.urlopen(login_req)
    assert login_res.status == 200, "Initial login failed!"
    print("[✓] Verified initial login succeeds with initial password.")

    # Step 5: Initiate forgot password flow
    print("\n[TEST 3] Requesting password reset code...")
    req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/forgot-password/",
        data=json.dumps({"email": test_email}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    res_data = json.loads(res.read().decode("utf-8"))
    print(f"[✓] Forgot password response: {res_data.get('message')}")

    # Verify OTP was saved in MongoDB
    otp_doc = otps_col.find_one({"email": test_email, "purpose": "PASSWORD_RESET", "is_used": False})
    assert otp_doc is not None, "Password reset OTP record not found in MongoDB!"
    generated_otp = otp_doc["otp"]
    assert len(generated_otp) == 6, f"Expected 6 digits, got {generated_otp}"
    print(f"[✓] MongoDB recorded reset OTP: {generated_otp} (Expires: {otp_doc['expires_at']})")

    # Step 6: Test invalid OTP verification
    print("\n[TEST 4] Testing invalid OTP rejection...")
    try:
        req = urllib.request.Request(
            f"{SERVER_URL}/api/accounts/verify-reset-otp/",
            data=json.dumps({"email": test_email, "otp": "000000"}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req)
        assert False, "Expected 400 for incorrect OTP!"
    except urllib.error.HTTPError as e:
        assert e.code == 400, f"Expected 400, got {e.code}"
        print("[✓] Correctly rejected invalid OTP code.")

    # Step 7: Test valid OTP verification
    print("\n[TEST 5] Testing valid OTP verification...")
    req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/verify-reset-otp/",
        data=json.dumps({"email": test_email, "otp": generated_otp}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    print("[✓] OTP verified successfully.")

    # Step 8: Test password reset with short password (< 6 chars)
    print("\n[TEST 6] Testing minimum password length rejection...")
    try:
        req = urllib.request.Request(
            f"{SERVER_URL}/api/accounts/reset-password/",
            data=json.dumps({
                "email": test_email,
                "otp": generated_otp,
                "new_password": "123"
            }).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req)
        assert False, "Expected 400 for short password!"
    except urllib.error.HTTPError as e:
        assert e.code == 400, f"Expected 400, got {e.code}"
        print("[✓] Correctly rejected short password under 6 characters.")

    # Step 9: Execute valid password reset
    print("\n[TEST 7] Executing valid password reset...")
    req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/reset-password/",
        data=json.dumps({
            "email": test_email,
            "otp": generated_otp,
            "new_password": updated_password
        }).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    reset_res = json.loads(res.read().decode("utf-8"))
    assert reset_res.get("success") is True
    print(f"[✓] Password reset succeeded: {reset_res.get('message')}")

    # Verify OTP is marked as used
    otp_doc_after = otps_col.find_one({"_id": otp_doc["_id"]})
    assert otp_doc_after.get("is_used") is True, "OTP was not marked as used!"
    print("[✓] OTP is securely marked as used (cannot be replayed).")

    # Step 10: Verify old password is now rejected
    print("\n[TEST 8] Verifying old password is now REJECTED...")
    try:
        login_req = urllib.request.Request(
            f"{SERVER_URL}/api/accounts/login/",
            data=json.dumps({"email": test_email, "password": initial_password}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(login_req)
        assert False, "Old password was incorrectly accepted!"
    except urllib.error.HTTPError as e:
        assert e.code in (400, 401), f"Expected 400/401, got {e.code}"
        print("[✓] Old password is completely rejected by security.")

    # Step 11: Verify new password logs in successfully
    print("\n[TEST 9] Verifying new password logs in successfully...")
    login_req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/login/",
        data=json.dumps({"email": test_email, "password": updated_password}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    login_res = urllib.request.urlopen(login_req)
    assert login_res.status == 200, f"Expected 200, got {login_res.status}"
    login_data = json.loads(login_res.read().decode("utf-8"))
    assert "token" in login_data, "No JWT token in login response!"
    print(f"[✓] New password authenticated successfully! Logged in as: {login_data['user']['name']} (Token granted)")

    # Cleanup
    users_col.delete_many({"email": test_email})
    otps_col.delete_many({"email": test_email})
    print("\n[✓] Test artifacts cleaned up.")

    print("\n" + "=" * 70)
    print("      ALL FORGOT PASSWORD WORKFLOW TESTS PASSED FLAWLESSLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
