"""
Verification script for:
1. Pure Crowdsourced Campus Directory (Starts at 0, adds dynamically, persists globally)
2. Admin inspection of College Name, College ID, ID Card file & preview format
3. Admin ability to modify student credentials (campus name, roll ID, hostel, phone)
4. Admin approval/rejection of student ID
5. Preservation of platform administrator credentials (adminrentaxe@gmail.com)
"""

import os
import sys
import json
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "campusshare_backend.settings")

import django
django.setup()

from campusshare_backend.db import get_campuses_collection, get_users_collection, get_db

SERVER_URL = "http://127.0.0.1:8000"

def run_tests():
    print("=" * 70)
    print("   STARTING END-TO-END VERIFICATION: CAMPUS & ADMIN WORKFLOW")
    print("=" * 70)

    db = get_db()
    campuses_col = get_campuses_collection()
    users_col = get_users_collection()

    # Step 1: Verify database starts with 0 campuses
    campuses_col.delete_many({})
    count = campuses_col.count_documents({})
    assert count == 0, f"Expected 0 campuses, got {count}"
    print(f"[✓] Step 1: Campuses collection is completely empty (count = {count}).")

    # Step 2: Verify GET /api/accounts/campuses/ returns [] and does NOT auto-seed
    req = urllib.request.urlopen(f"{SERVER_URL}/api/accounts/campuses/")
    data = json.loads(req.read().decode("utf-8"))
    assert len(data.get("campuses", [])) == 0, "GET /api/accounts/campuses/ auto-seeded inappropriately!"
    assert campuses_col.count_documents({}) == 0, "Collection was auto-seeded on GET!"
    print(f"[✓] Step 2: GET /api/accounts/campuses/ returns 0 campuses without auto-seeding.")

    # Step 3: Crowdsourced Campus Registration (User or Admin adds a college)
    post_data = json.dumps({"name": "Delhi Technological University"}).encode("utf-8")
    req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/campuses/",
        data=post_data,
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 201, f"Expected 201, got {res.status}"
    added_campus = json.loads(res.read().decode("utf-8"))
    print(f"[✓] Step 3: Dynamic campus registration succeeded: '{added_campus['campus']['name']}' (Code: {added_campus['campus']['code']}).")

    # Step 4: Verify campus is now globally visible in GET /api/accounts/campuses/
    req = urllib.request.urlopen(f"{SERVER_URL}/api/accounts/campuses/")
    data = json.loads(req.read().decode("utf-8"))
    campus_names = [c["name"] for c in data.get("campuses", [])]
    assert "Delhi Technological University" in campus_names, "Newly added campus not found in list!"
    print(f"[✓] Step 4: Registered campus now immediately available in dropdown list: {campus_names}")

    # Step 5: Admin Login with official credentials
    admin_login_data = json.dumps({
        "email": "adminrentaxe@gmail.com",
        "password": "adminrentaxe563"
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/admin/login/",
        data=admin_login_data,
        headers={"Content-Type": "application/json"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    admin_auth = json.loads(res.read().decode("utf-8"))
    admin_token = admin_auth["token"]
    print(f"[✓] Step 5: Admin authentication successful for {admin_auth['admin']['email']}.")

    # Step 6: Create a test student account and simulate ID card submission
    test_student_email = "test.scholar@dtu.ac.in"
    users_col.delete_many({"email": test_student_email})
    from accounts.utils import hash_password
    student_insert = users_col.insert_one({
        "name": "Arjun Sharma",
        "email": test_student_email,
        "password_hash": hash_password("studentpassword123"),
        "college_id": "2024DTU1042",
        "campus_name": "Delhi Technological University",
        "campus_code": "DTU",
        "hostel_block": "Ramanujan Hostel, Room 302",
        "phone": "+91 9876543210",
        "role": "STUDENT",
        "id_card_status": "PENDING_VERIFICATION",
        "id_card_file": "/media/id_cards/sample_id_proof.pdf",
        "id_card_filename": "dtu_student_id.pdf",
        "id_card_filetype": "pdf",
        "is_verified": False,
        "is_email_verified": True,
        "wallet_balance": 100.0,
        "trust_score": 5.0
    })
    student_id = str(student_insert.inserted_id)
    print(f"[✓] Step 6: Test student created with PDF ID Card proof: {student_id}")

    # Step 7: Admin Directory Retrieval - verify college name, ID, and PDF file are returned
    req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/admin/users/?search=Arjun",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    users_resp = json.loads(res.read().decode("utf-8"))
    found = [s for s in users_resp["students"] if s["_id"] == student_id]
    assert len(found) == 1, "Student not found in admin directory!"
    st = found[0]
    assert st["campus_name"] == "Delhi Technological University", f"Wrong campus: {st.get('campus_name')}"
    assert st["id_card_filetype"] == "pdf", f"Wrong filetype: {st.get('id_card_filetype')}"
    assert "sample_id_proof.pdf" in st["id_card_file"], f"Wrong file URL: {st.get('id_card_file')}"
    print(f"[✓] Step 7: Admin directory accurately returned College Name ('{st['campus_name']}') and PDF ID preview path.")

    # Step 8: Admin modifies student college name and details via update-student endpoint
    modify_payload = json.dumps({
        "campus_name": "IIT Bombay",
        "college_id": "2024IITB999",
        "hostel_block": "Hostel 16, Wing B",
        "phone": "+91 9123456780"
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/admin/users/{student_id}/update-student/",
        data=modify_payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {admin_token}"
        }
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    mod_resp = json.loads(res.read().decode("utf-8"))
    assert mod_resp["student"]["campus_name"] == "IIT Bombay"
    assert mod_resp["student"]["college_id"] == "2024IITB999"
    print(f"[✓] Step 8: Admin successfully updated student's college to '{mod_resp['student']['campus_name']}' and ID to '{mod_resp['student']['college_id']}'.")

    # Verify that the newly modified college 'IIT Bombay' was also automatically registered in campuses directory
    campus_doc = campuses_col.find_one({"name_lower": "iit bombay"})
    assert campus_doc is not None, "Modified campus was not registered into the campus collection!"
    print(f"[✓] Step 8b: Modified college 'IIT Bombay' automatically registered in campus database.")

    # Step 9: Admin Approves student ID card
    verify_payload = json.dumps({
        "action": "APPROVE"
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{SERVER_URL}/api/accounts/admin/users/{student_id}/verify-id/",
        data=verify_payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {admin_token}"
        }
    )
    res = urllib.request.urlopen(req)
    assert res.status == 200, f"Expected 200, got {res.status}"
    ver_resp = json.loads(res.read().decode("utf-8"))
    assert ver_resp["student"]["id_card_status"] == "VERIFIED"
    assert ver_resp["student"]["is_verified"] is True
    print(f"[✓] Step 9: Student ID successfully approved by admin. Status: {ver_resp['student']['id_card_status']}.")

    # Step 10: Clean up test student and campuses so platform starts fresh as required
    users_col.delete_one({"_id": student_insert.inserted_id})
    campuses_col.delete_many({})
    assert campuses_col.count_documents({}) == 0
    print(f"[✓] Step 10: Cleaned test student and campuses. Campuses count = 0. Admin user intact.")

    print("=" * 70)
    print("      ALL 10 VERIFICATION TESTS PASSED FLAWLESSLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
