"""
Test Suite: Campus Customer Support & Technical Help Desk Flow
Validates:
1. Student ticket submission (authenticated).
2. Guest ticket submission (unauthenticated).
3. Student ticket history retrieval.
4. Admin ticket list and search with metric counts.
5. Admin response and thread update.
6. In-app notification creation for student on reply.
7. Student counter-reply.
8. Admin resolving ticket and resolution notification.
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

from campusshare_backend.db import get_users_collection, get_support_tickets_collection, get_notifications_collection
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
    print("=" * 60)
    print("  TESTING CUSTOMER SUPPORT & TECHNICAL HELP DESK FLOW")
    print("=" * 60)

    users_col = get_users_collection()
    tickets_col = get_support_tickets_collection()
    notifs_col = get_notifications_collection()

    student_email = "support_student_test@campus.edu"
    admin_email = "support_admin_test@campus.edu"
    test_password = "Password123!"

    # Clean up any past test data
    users_col.delete_many({"email": {"$in": [student_email, admin_email]}})
    tickets_col.delete_many({"user_email": {"$in": [student_email, admin_email, "guest_test@campus.edu"]}})

    # Setup student
    student_doc = {
        "email": student_email,
        "name": "Rohan Sharma",
        "password_hash": hash_password(test_password),
        "college_id": "STU_SUP_101",
        "campus_name": "LPU Tech Campus",
        "role": "STUDENT",
        "is_email_verified": True,
        "is_blocked": False,
        "wallet_balance": 500.0,
        "trust_score": 4.8,
        "created_at": datetime.now(timezone.utc)
    }
    users_col.insert_one(student_doc)

    # Setup admin
    admin_doc = {
        "email": admin_email,
        "name": "Prof. D. Sen",
        "password_hash": hash_password(test_password),
        "college_id": "ADM_SUP_001",
        "campus_name": "LPU Central Admin",
        "role": "ADMIN",
        "is_email_verified": True,
        "is_blocked": False,
        "wallet_balance": 0.0,
        "trust_score": 5.0,
        "created_at": datetime.now(timezone.utc)
    }
    users_col.insert_one(admin_doc)
    print("[✓] Initialized test student and admin accounts.")

    # 1. Login as student and admin to obtain JWT tokens
    _, student_login = make_req("http://127.0.0.1:8000/api/accounts/login/", "POST", {
        "email": student_email,
        "password": test_password
    })
    student_token = student_login["token"]
    print(f"[✓] Student logged in. Token acquired.")

    _, admin_login = make_req("http://127.0.0.1:8000/api/accounts/admin/login/", "POST", {
        "email": admin_email,
        "password": test_password
    })
    admin_token = admin_login["token"]
    print(f"[✓] Admin logged in. Token acquired.")

    # 2. Student creates a support ticket
    print("\n[TEST 1] Student submitting technical support ticket...")
    ticket_payload = {
        "category": "TECHNICAL_ISSUE",
        "subject": "Escrow deposit refund delay on Canon 80D return",
        "message": "I returned the camera yesterday afternoon, but my escrow security deposit has not unlocked yet.",
        "priority": "HIGH"
    }
    code, create_res = make_req("http://127.0.0.1:8000/api/support/tickets/", "POST", ticket_payload, student_token)
    assert code == 201, f"Expected 201, got {code}"
    ticket = create_res["ticket"]
    ticket_id = ticket["_id"]
    ticket_number = ticket["ticket_number"]
    assert ticket["category"] == "TECHNICAL_ISSUE"
    assert ticket["status"] == "OPEN"
    assert ticket["unread_by_admin"] is True
    assert len(ticket["messages"]) == 1
    print(f"[✓] Support ticket #{ticket_number} created successfully (ID: {ticket_id}).")

    # 3. Student retrieves their tickets list
    print("\n[TEST 2] Student fetching their ticket list...")
    code, my_tickets = make_req("http://127.0.0.1:8000/api/support/tickets/", "GET", token=student_token)
    assert code == 200, f"Expected 200, got {code}"
    assert len(my_tickets["tickets"]) >= 1
    assert any(t["_id"] == ticket_id for t in my_tickets["tickets"])
    print(f"[✓] Student ticket list verified ({len(my_tickets['tickets'])} tickets found).")

    # 4. Admin lists all campus tickets & metrics
    print("\n[TEST 3] Admin fetching ticket list & KPI metrics...")
    code, admin_tickets = make_req("http://127.0.0.1:8000/api/support/admin/tickets/", "GET", token=admin_token)
    assert code == 200, f"Expected 200, got {code}"
    counts = admin_tickets.get("counts", {})
    assert counts.get("open", 0) >= 1
    assert counts.get("unread", 0) >= 1
    print(f"[✓] Admin ticket directory retrieved. Open: {counts.get('open')}, Unread: {counts.get('unread')}.")

    # 5. Admin inspects ticket details (auto-marks read by admin)
    print("\n[TEST 4] Admin inspecting ticket thread...")
    code, detail_res = make_req(f"http://127.0.0.1:8000/api/support/tickets/{ticket_id}/", "GET", token=admin_token)
    assert code == 200, f"Expected 200, got {code}"
    assert detail_res["ticket"]["unread_by_admin"] is False
    print(f"[✓] Ticket inspected and unread flag cleared for admin.")

    # 6. Admin posts official reply to student
    print("\n[TEST 5] Admin posting official reply to ticket...")
    reply_payload = {
        "message": "Hello Rohan! We audited the rental return logs and manually processed the ₹2,000 escrow refund to your B-Money wallet."
    }
    code, reply_res = make_req(f"http://127.0.0.1:8000/api/support/tickets/{ticket_id}/message/", "POST", reply_payload, admin_token)
    assert code == 200, f"Expected 200, got {code}"
    updated_ticket = reply_res["ticket"]
    assert len(updated_ticket["messages"]) == 2
    assert updated_ticket["status"] == "IN_PROGRESS"
    assert updated_ticket["unread_by_student"] is True
    print(f"[✓] Admin reply posted. Status transitioned to IN_PROGRESS. Messages count: {len(updated_ticket['messages'])}.")

    # 7. Verify in-app notification was dispatched to student
    student_notifs = list(notifs_col.find({"user_id": student_doc["_id"], "type": "SUPPORT_REPLY"}))
    assert len(student_notifs) >= 1, "Student notification for support reply not found"
    print(f"[✓] In-app notification for support reply verified for student: '{student_notifs[0]['title']}'.")

    # 8. Student posts counter-reply
    print("\n[TEST 6] Student sending follow-up reply...")
    student_reply_payload = {
        "message": "Thank you Prof. Sen! I can see the ₹2,000 back in my B-Money wallet. All good now!"
    }
    code, student_reply_res = make_req(f"http://127.0.0.1:8000/api/support/tickets/{ticket_id}/message/", "POST", student_reply_payload, student_token)
    assert code == 200, f"Expected 200, got {code}"
    assert len(student_reply_res["ticket"]["messages"]) == 3
    print(f"[✓] Student follow-up reply posted. Total messages in thread: 3.")

    # 9. Admin marks ticket RESOLVED
    print("\n[TEST 7] Admin resolving ticket...")
    status_payload = {
        "status": "RESOLVED",
        "resolution_note": "Escrow balance verified and credited to student wallet."
    }
    code, status_res = make_req(f"http://127.0.0.1:8000/api/support/admin/tickets/{ticket_id}/status/", "POST", status_payload, admin_token)
    assert code == 200, f"Expected 200, got {code}"
    assert status_res["ticket"]["status"] == "RESOLVED"
    print(f"[✓] Ticket successfully marked RESOLVED by administrator.")

    # 10. Verify resolution notification dispatched to student
    resolve_notifs = list(notifs_col.find({"user_id": student_doc["_id"], "type": "SUPPORT_RESOLVED"}))
    assert len(resolve_notifs) >= 1, "Resolution notification for student not found"
    print(f"[✓] Resolution notification verified: '{resolve_notifs[0]['title']}'.")

    # 11. Guest ticket creation (unauthenticated)
    print("\n[TEST 8] Guest visitor submitting inquiry without account...")
    guest_payload = {
        "category": "GENERAL_QUERY",
        "subject": "How to onboard our college campus?",
        "message": "We want to launch RentAxe at our engineering college.",
        "guest_name": "Aman Verma",
        "guest_email": "guest_test@campus.edu",
        "priority": "NORMAL"
    }
    code, guest_res = make_req("http://127.0.0.1:8000/api/support/tickets/", "POST", guest_payload)
    assert code == 201, f"Expected 201, got {code}"
    assert guest_res["ticket"]["user_name"] == "Aman Verma"
    assert guest_res["ticket"]["user_email"] == "guest_test@campus.edu"
    print(f"[✓] Guest ticket #{guest_res['ticket']['ticket_number']} created successfully.")

    # Clean up test records
    users_col.delete_many({"email": {"$in": [student_email, admin_email]}})
    tickets_col.delete_many({"user_email": {"$in": [student_email, admin_email, "guest_test@campus.edu"]}})
    notifs_col.delete_many({"user_id": student_doc["_id"]})
    print("\n[✓] Test data cleaned up successfully.")

    print("\n" + "=" * 60)
    print("  ALL CUSTOMER SUPPORT & HELP DESK TESTS PASSED PERFECTLY!")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
