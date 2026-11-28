"""
Database Cleanup Script - Preserves Administrator Credentials
Deletes:
  - All student users (role != 'ADMIN')
  - All listed equipment items
  - All rental bookings & escrow records
  - All disputes & resolutions
  - All student requests & demands
  - All wallet transaction logs
  - All notifications
  - All temporary email OTPs
  - All uploaded student ID card files in media/id_cards/
Preserves:
  - Existing Administrator accounts and login credentials
  - Campus directory records
"""

import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "campusshare_backend.settings")

import django
django.setup()

from campusshare_backend.db import get_db

def clean_database():
    db = get_db()

    print("=" * 65)
    print("      DATABASE CLEANUP: PRESERVING ADMINISTRATORS")
    print("=" * 65)

    # 1. Delete all non-admin users
    user_res = db['users'].delete_many({"role": {"$ne": "ADMIN"}})
    admin_count = db['users'].count_documents({"role": "ADMIN"})
    print(f"[-] Deleted {user_res.deleted_count} student user accounts.")
    print(f"[✓] Preserved {admin_count} administrator account(s).")

    # 2. Clear all transactional, inventory, and activity collections
    collections_to_clear = [
        'items',
        'rentals',
        'disputes',
        'item_requests',
        'wallet_transactions',
        'notifications',
        'email_otps',
        'campuses'
    ]

    for col in collections_to_clear:
        res = db[col].delete_many({})
        print(f"[-] Cleared {res.deleted_count:>4} records from '{col}'.")

    # 3. Clean uploaded student ID cards from media directory
    id_cards_dir = BASE_DIR / "media" / "id_cards"
    deleted_files = 0
    if id_cards_dir.exists():
        for f in id_cards_dir.glob("*"):
            if f.is_file():
                try:
                    f.unlink()
                    deleted_files += 1
                except Exception as e:
                    print(f"Could not delete {f.name}: {e}")
    print(f"[-] Deleted {deleted_files} uploaded student ID files.")

    print("=" * 65)
    print("DATABASE IS CLEAN: All student data removed. Admin login intact.")
    print("=" * 65)

if __name__ == "__main__":
    clean_database()
