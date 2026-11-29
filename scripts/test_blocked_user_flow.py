"""
Test Suite: Blocked User Login and Screen Restriction Flow
1. Verify blocked student can successfully authenticate (login returns 200).
2. Verify token and user doc contain is_blocked: True and blocked_reason.
3. Verify GET /api/accounts/profile/ returns 200 with is_blocked: True.
4. Verify PUT /api/accounts/profile/ rejects with 403 Forbidden.
5. Verify unblocked state restores normal permissions.
"""

import os
import json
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

from campusshare_backend.db import get_users_collection
from accounts.utils import hash_password

def run_tests():
    print("=" * 60)
    print("  TESTING BLOCKED USER LOGIN & RESTRICTION FLOW")
    print("=" * 60)

    users_col = get_users_collection()
    test_email = "test_blocked_student@college.edu"
    test_password = "Password123!"
    test_block_reason = "Damaged rental equipment and failed to respond to dispute"

    # Step 1: Create or reset test user as BLOCKED
    users_col.delete_many({"email": test_email})
    user_doc = {
        "email": test_email,
        "name": "Alex Suspended",
        "password_hash": hash_password(test_password),
        "college_id": "STU_BLOCKED_001",
        "campus_name": "LPU Campus Hub",
        "role": "STUDENT",
        "is_email_verified": True,
        "is_blocked": True,
        "blocked_reason": test_block_reason,
        "blocked_at": datetime.now(timezone.utc),
        "blocked_by": "Campus Admin",
        "wallet_balance": 150.0,
        "trust_score": 3.0,
        "created_at": datetime.now(timezone.utc)
    }
    users_col.insert_one(user_doc)
    print(f"[✓] Created test blocked student: {test_email}")

    # Step 2: Attempt Login as Blocked User (Should return 200 OK now!)
    print("\n[TEST 1] Logging in as suspended student...")
    login_url = "http://127.0.0.1:8000/api/accounts/login/"
    login_payload = json.dumps({"email": test_email, "password": test_password}).encode("utf-8")
    req = urllib.request.Request(login_url, data=login_payload, headers={"Content-Type": "application/json"})
    
    try:
        with urllib.request.urlopen(req) as resp:
            status = resp.getcode()
            body = json.loads(resp.read().decode("utf-8"))
            assert status == 200, f"Expected 200 but got {status}"
            assert "token" in body, "Token missing in login response"
            user_data = body.get("user", {})
            assert user_data.get("is_blocked") is True, "User is_blocked is not True"
            assert user_data.get("blocked_reason") == test_block_reason, f"Reason mismatch: {user_data.get('blocked_reason')}"
            token = body["token"]
            print(f"[✓] Successfully logged in! Status 200 OK. is_blocked: {user_data['is_blocked']}")
            print(f"[✓] Block reason verified: '{user_data['blocked_reason']}'")
    except urllib.error.HTTPError as e:
        print(f"[FAIL] Login failed with HTTP {e.code}: {e.read().decode('utf-8')}")
        raise

    # Step 3: Test GET /api/accounts/profile/ (Should return 200 OK so AuthContext can load profile)
    print("\n[TEST 2] Testing GET /api/accounts/profile/ for suspended user...")
    prof_url = "http://127.0.0.1:8000/api/accounts/profile/"
    req = urllib.request.Request(prof_url, headers={
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    })
    try:
        with urllib.request.urlopen(req) as resp:
            status = resp.getcode()
            body = json.loads(resp.read().decode("utf-8"))
            assert status == 200, f"Expected 200 but got {status}"
            assert body.get("user", {}).get("is_blocked") is True, "Profile is_blocked is not True"
            print(f"[✓] Profile fetch succeeded! Status 200 OK. is_blocked: True, reason: '{body['user']['blocked_reason']}'")
    except urllib.error.HTTPError as e:
        print(f"[FAIL] Profile fetch failed with HTTP {e.code}: {e.read().decode('utf-8')}")
        raise

    # Step 4: Test PUT /api/accounts/profile/ (Should be rejected with 403 Forbidden)
    print("\n[TEST 3] Testing PUT /api/accounts/profile/ (Modifications must be rejected)...")
    put_payload = json.dumps({"name": "Hacked Name"}).encode("utf-8")
    req = urllib.request.Request(prof_url, data=put_payload, headers={
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }, method="PUT")
    try:
        urllib.request.urlopen(req)
        assert False, "PUT should have been rejected with 403 Forbidden!"
    except urllib.error.HTTPError as e:
        assert e.code == 403, f"Expected 403 Forbidden, got {e.code}"
        body = json.loads(e.read().decode("utf-8"))
        assert body.get("is_blocked") is True
        print(f"[✓] Modifying profile correctly rejected with 403 Forbidden: {body.get('error')}")

    # Step 5: Test Unblocking Student
    print("\n[TEST 4] Unblocking student...")
    users_col.update_one({"email": test_email}, {"$set": {"is_blocked": False}, "$unset": {"blocked_reason": ""}})
    req = urllib.request.Request(prof_url, headers={
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    })
    with urllib.request.urlopen(req) as resp:
        body = json.loads(resp.read().decode("utf-8"))
        assert body.get("user", {}).get("is_blocked") is False, "User should be unblocked"
        print("[✓] Unblocked status verified: is_blocked is now False!")

    # Cleanup
    users_col.delete_many({"email": test_email})
    print("\n[✓] Test data cleaned up successfully.")

    print("\n" + "=" * 60)
    print("      ALL BLOCKED USER RESTRICTION TESTS PASSED!")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
