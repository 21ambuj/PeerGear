"""
Test Suite: Registration -> OTP Verification -> ID Card & Campus Name Upload Flow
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

from campusshare_backend.db import get_users_collection, get_email_otps_collection

def run_tests():
    print("=" * 60)
    print("  TESTING COMPLETE SIGNUP -> OTP -> ID CARD FLOW")
    print("=" * 60)

    users_col = get_users_collection()
    otps_col = get_email_otps_collection()
    test_email = "new_flow_test_student@college.edu"
    test_password = "Password123!"

    # Clean up any existing test user
    users_col.delete_many({"email": test_email})
    otps_col.delete_many({"email": test_email})

    # STEP 1: Registration Form Submit
    print("\n[STEP 1] Submitting registration form...")
    reg_url = "http://127.0.0.1:8000/api/accounts/register/"
    reg_payload = json.dumps({
        "name": "Jordan Flow",
        "email": test_email,
        "password": test_password,
        "college_id": "STU_FLOW_999",
        "hostel_block": "Hostel B",
        "phone": "+91 9876543210"
    }).encode("utf-8")
    req = urllib.request.Request(reg_url, data=reg_payload, headers={"Content-Type": "application/json"})
    
    with urllib.request.urlopen(req) as resp:
        assert resp.getcode() == 201, f"Expected 201, got {resp.getcode()}"
        body = json.loads(resp.read().decode("utf-8"))
        assert body.get("requires_otp") is True, "requires_otp must be True"
        print(f"[✓] Registration accepted! requires_otp: True. User email: {test_email}")

    # STEP 2: Retrieve OTP from DB and Verify
    print("\n[STEP 2] Verifying 6-digit OTP code...")
    otp_record = otps_col.find_one({"email": test_email})
    assert otp_record and "otp" in otp_record, "OTP record not found in database!"
    code = otp_record["otp"]
    print(f"[✓] Retrieved live OTP: {code}")

    verify_url = "http://127.0.0.1:8000/api/accounts/verify-email-otp/"
    verify_payload = json.dumps({
        "email": test_email,
        "otp": code
    }).encode("utf-8")
    req = urllib.request.Request(verify_url, data=verify_payload, headers={"Content-Type": "application/json"})
    
    with urllib.request.urlopen(req) as resp:
        assert resp.getcode() == 200, f"Expected 200, got {resp.getcode()}"
        body = json.loads(resp.read().decode("utf-8"))
        assert "token" in body, "Token missing in response"
        assert body.get("user", {}).get("is_email_verified") is True, "User should be verified"
        token = body["token"]
        print(f"[✓] OTP verified! Token received. is_email_verified: True")

    # STEP 3: Upload ID Card & Set Campus Name
    print("\n[STEP 3] Uploading ID card and setting campus name...")
    upload_url = "http://127.0.0.1:8000/api/accounts/upload-id-card/"
    
    # 1x1 transparent GIF base64 image data url
    test_image_b64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
    upload_payload = json.dumps({
        "id_card_data": test_image_b64,
        "filename": "student_college_id.png",
        "campus_name": "Indian Institute of Technology (IIT) Delhi"
    }).encode("utf-8")

    req = urllib.request.Request(upload_url, data=upload_payload, headers={
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    })

    with urllib.request.urlopen(req) as resp:
        assert resp.getcode() == 200, f"Expected 200, got {resp.getcode()}"
        body = json.loads(resp.read().decode("utf-8"))
        user_res = body.get("user", {})
        assert user_res.get("id_card_status") == "PENDING_VERIFICATION", f"Expected PENDING_VERIFICATION, got {user_res.get('id_card_status')}"
        assert user_res.get("campus_name") == "Indian Institute of Technology (IIT) Delhi", f"Campus name mismatch: {user_res.get('campus_name')}"
        assert "id_card_url" in user_res, "id_card_url missing in user doc"
        print(f"[✓] ID Card uploaded successfully!")
        print(f"    - id_card_status: {user_res['id_card_status']}")
        print(f"    - campus_name: {user_res['campus_name']}")
        print(f"    - id_card_url: {user_res['id_card_url']}")

    # STEP 4: Verify Final DB Record
    final_user = users_col.find_one({"email": test_email})
    assert final_user["is_email_verified"] is True
    assert final_user["id_card_status"] == "PENDING_VERIFICATION"
    assert final_user["campus_name"] == "Indian Institute of Technology (IIT) Delhi"
    print("\n[✓] Final MongoDB record verified 100% compliant!")

    # Cleanup
    users_col.delete_many({"email": test_email})
    otps_col.delete_many({"email": test_email})
    print("[✓] Test data cleaned up.")

    print("\n" + "=" * 60)
    print("      ALL SIGNUP -> OTP -> ID CARD TESTS PASSED!")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
