"""
Full Database Wipe & Clean Admin Initialization Script
Wipes all user data, items, rentals, disputes, notifications, wallet transactions,
item requests, email OTPs, and uploaded ID card documents.
Creates the official administrator account:
  Email: adminrentaxe@gmail.com
  Password: adminrentaxe563
"""

import os
import sys
from pathlib import Path
from datetime import datetime, timezone

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "campusshare_backend.settings")

import django
django.setup()

from campusshare_backend.db import get_db
from accounts.utils import hash_password

def wipe_and_init():
    db = get_db()
    
    collections_to_wipe = [
        'users',
        'items',
        'rentals',
        'disputes',
        'item_requests',
        'wallet_transactions',
        'notifications',
        'email_otps'
    ]

    print("=" * 65)
    print("      RENT-AXE: COMPLETE PLATFORM DATABASE WIPE")
    print("=" * 65)

    for col_name in collections_to_wipe:
        res = db[col_name].delete_many({})
        print(f"[-] Cleared {res.deleted_count:>4} documents from collection '{col_name}'")

    # Clean uploaded media ID card files
    media_id_cards = BASE_DIR / "media" / "id_cards"
    deleted_files = 0
    if media_id_cards.exists():
        for file_path in media_id_cards.glob("*"):
            if file_path.is_file():
                try:
                    file_path.unlink()
                    deleted_files += 1
                except Exception as e:
                    print(f"Could not delete {file_path.name}: {e}")
    print(f"[-] Deleted {deleted_files} uploaded ID card files from media/id_cards/")

    # Create Fresh Administrator Account
    admin_email = "adminrentaxe@gmail.com"
    admin_pass = "adminrentaxe563"
    admin_doc = {
        "name": "RentAxe Platform Admin",
        "email": admin_email,
        "password_hash": hash_password(admin_pass),
        "college_id": "ADMIN-RENTAXE",
        "phone": "+91 9876500000",
        "campus_name": "Indian Institute of Technology (IIT) Delhi",
        "hostel_block": "Central Admin Hub, Room 101",
        "role": "ADMIN",
        "is_verified": True,
        "is_email_verified": True,
        "is_blocked": False,
        "id_card_status": "VERIFIED",
        "verification_tier": "TIER_3_FACULTY_ENDORSED",
        "trust_score": 5.0,
        "wallet_balance": 10000.0,
        "created_at": datetime.now(timezone.utc)
    }
    
    db['users'].insert_one(admin_doc)
    print(f"[✓] Successfully created official Administrator account:")
    print(f"    Email:    {admin_email}")
    print(f"    Password: {admin_pass}")
    print(f"    Role:     ADMIN")

    print("=" * 65)
    print("ALL STUDENT DATA, ITEMS, AND RENTALS WIPED CLEAN!")
    print("ADMIN ACCESS INITIALIZED WITH REQUESTED CREDENTIALS.")
    print("=" * 65)

if __name__ == "__main__":
    wipe_and_init()
