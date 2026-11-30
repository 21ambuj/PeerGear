"""
Campus Financial Ledger, Real Razorpay Transactions & Manual Payouts
Handles:
1. Student withdrawal requests with 24-72 hours manual bank disbursal queue.
2. Admin real gateway transactions directory (Razorpay top-ups and rental escrow).
3. Admin manual payout desk (inspect student, view UPI/Bank details, input Bank UTR, disburse or reject).
"""

import json
import logging
import random
from datetime import datetime, timezone
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from campusshare_backend.db import (
    get_users_collection,
    get_withdrawals_collection,
    get_wallet_transactions_collection,
    get_notifications_collection,
    get_rentals_collection,
    serialize_doc,
    to_object_id
)
from campusshare_backend.security import safe_str, safe_float
from accounts.utils import (
    get_current_user_from_request,
    check_user_blocked,
    check_user_id_verified
)

logger = logging.getLogger(__name__)

@csrf_exempt
def request_withdrawal_view(request):
    """
    POST /api/accounts/withdraw/ or /api/accounts/wallet/withdraw/
    Enqueues a manual student withdrawal request for campus administration review.
    Enforces Student ID verification, active suspension checks, and balance reserve.
    Displays clear 24-72 hours processing timeline to the student.
    """
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed. Use POST."}, status=405)

    user = get_current_user_from_request(request)
    if not user:
        return JsonResponse({"error": "Unauthorized. Please login to withdraw funds."}, status=401)

    blocked_err = check_user_blocked(user)
    if blocked_err:
        return blocked_err

    id_err = check_user_id_verified(user, "withdraw earnings to an external bank or UPI account")
    if id_err:
        return id_err

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
        if not isinstance(data, dict):
            return JsonResponse({"error": "Invalid JSON format: expected object."}, status=400)
    except Exception:
        return JsonResponse({"error": "Invalid JSON body."}, status=400)

    raw_amount = data.get("amount")
    amount = safe_float(raw_amount, default=-1.0)
    if amount < 50.0:
        return JsonResponse({"error": "Minimum withdrawal amount is ₹50.00."}, status=400)

    if amount > 50000.0:
        return JsonResponse({"error": "Maximum withdrawal per request is ₹50,000.00 for campus fraud protection."}, status=400)

    current_balance = float(user.get("wallet_balance", 0.0))
    if current_balance < amount:
        return JsonResponse({
            "error": f"Insufficient available balance. You have ₹{current_balance:.2f} in your wallet.",
            "wallet_balance": current_balance,
            "shortfall": round(amount - current_balance, 2)
        }, status=400)

    payout_method = safe_str(data.get("payout_method", "UPI")).strip().upper()
    destination_upi = safe_str(data.get("destination_upi", "")).strip()
    bank_account = safe_str(data.get("bank_account", "")).strip()
    bank_ifsc = safe_str(data.get("bank_ifsc", "")).strip().upper()
    beneficiary_name = safe_str(data.get("beneficiary_name") or user.get("name", "Student")).strip()

    if payout_method == "UPI":
        if not destination_upi or "@" not in destination_upi or " " in destination_upi:
            return JsonResponse({"error": "Please provide a valid UPI Virtual ID (e.g. yourname@oksbi)."}, status=400)
        destination_label = destination_upi
    elif payout_method in ["BANK", "BANK_IMPS"]:
        payout_method = "BANK"
        if not bank_account or len(bank_account) < 6:
            return JsonResponse({"error": "Please enter a valid bank account number."}, status=400)
        if not bank_ifsc or len(bank_ifsc) < 8:
            return JsonResponse({"error": "Please enter a valid 11-character Indian Financial System Code (IFSC)."}, status=400)
        if not beneficiary_name:
            return JsonResponse({"error": "Beneficiary account holder name is required for bank transfers."}, status=400)
        destination_label = f"A/C ...{bank_account[-4:]} ({bank_ifsc})"
    else:
        return JsonResponse({"error": "Invalid payout method. Choose 'UPI' or 'BANK'."}, status=400)

    amount = round(amount, 2)
    users_col = get_users_collection()
    withdrawals_col = get_withdrawals_collection()
    tx_col = get_wallet_transactions_collection()
    notifs_col = get_notifications_collection()

    now = datetime.now(timezone.utc)
    request_id = f"WDR-{random.randint(10000, 99999)}"

    # Immediately hold/deduct funds from active wallet balance with atomic condition to prevent double-spending race conditions
    update_res = users_col.update_one(
        {
            "_id": user["_id"],
            "wallet_balance": {"$gte": amount}
        },
        {
            "$inc": {"wallet_balance": -amount},
            "$set": {"updated_at": now}
        }
    )
    if update_res.modified_count == 0:
        return JsonResponse({
            "error": "Withdrawal request rejected: Insufficient wallet balance or concurrent transaction in progress."
        }, status=400)

    updated_user = users_col.find_one({"_id": user["_id"]})

    withdrawal_doc = {
        "request_id": request_id,
        "user_id": user["_id"],
        "user_name": user.get("name", "Student"),
        "user_email": user.get("email", ""),
        "college_id": user.get("college_id", "N/A"),
        "campus_name": user.get("campus_name", "N/A"),
        "phone": user.get("phone", "N/A"),
        "hostel_block": user.get("hostel_block", "N/A"),
        "trust_score": user.get("trust_score", 5.0),
        "amount": amount,
        "payout_method": payout_method,
        "destination_upi": destination_upi if payout_method == "UPI" else None,
        "bank_account": bank_account if payout_method == "BANK" else None,
        "bank_ifsc": bank_ifsc if payout_method == "BANK" else None,
        "beneficiary_name": beneficiary_name,
        "destination_label": destination_label,
        "status": "PENDING", # PENDING | DISBURSED | REJECTED
        "bank_utr_number": None,
        "admin_notes": None,
        "processing_window": "24 to 72 business hours",
        "created_at": now,
        "updated_at": now
    }
    insert_res = withdrawals_col.insert_one(withdrawal_doc)
    withdrawal_doc["_id"] = insert_res.inserted_id

    # Record in transaction ledger as held for withdrawal
    try:
        tx_col.insert_one({
            "user_id": user["_id"],
            "type": "WITHDRAWAL",
            "amount": -amount,
            "payout_method": payout_method,
            "destination": destination_label,
            "transaction_ref": request_id,
            "description": f"Payout Request #{request_id} to {destination_label} (Under Admin Audit)",
            "balance_after": updated_user.get("wallet_balance", 0.0),
            "status": "PENDING",
            "created_at": now
        })

        # Notify student of queued timeline
        notifs_col.insert_one({
            "recipient_id": user["_id"],
            "user_id": user["_id"],
            "type": "WITHDRAWAL_QUEUED",
            "title": "Withdrawal Queued (24-72h) ⏳",
            "message": f"Your payout request #{request_id} of ₹{amount:.2f} has been submitted. Our campus administrator will manually transfer funds to {destination_label} within 24 to 72 business hours.",
            "is_read": False,
            "created_at": now
        })
    except Exception as e:
        logger.error(f"Failed to write withdrawal ledger/notification: {e}")

    return JsonResponse({
        "message": f"Withdrawal request #{request_id} submitted! Processing typically takes 24 to 72 business hours for administrative verification and bank transfer.",
        "request_id": request_id,
        "amount": amount,
        "destination": destination_label,
        "status": "PENDING",
        "processing_window": "24 to 72 business hours",
        "wallet_balance": updated_user.get("wallet_balance", 0.0),
        "withdrawal": serialize_doc(withdrawal_doc)
    }, status=201)


@csrf_exempt
def admin_withdrawals_list_view(request):
    """
    GET /api/accounts/admin/withdrawals/
    Lists student withdrawal requests with filters (ALL, PENDING, DISBURSED, REJECTED)
    and full student destination credentials for manual payout.
    """
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed. Use GET."}, status=405)

    user = get_current_user_from_request(request)
    if not user or user.get("role") != "ADMIN":
        return JsonResponse({"error": "Administrative clearance required."}, status=403)

    withdrawals_col = get_withdrawals_collection()

    status_filter = request.GET.get("status", "").strip().upper()
    search = request.GET.get("search", "").strip()

    query = {}
    if status_filter and status_filter in ["PENDING", "DISBURSED", "REJECTED"]:
        query["status"] = status_filter

    if search:
        query["$or"] = [
            {"request_id": {"$regex": search, "$options": "i"}},
            {"user_name": {"$regex": search, "$options": "i"}},
            {"user_email": {"$regex": search, "$options": "i"}},
            {"college_id": {"$regex": search, "$options": "i"}},
            {"destination_label": {"$regex": search, "$options": "i"}},
            {"bank_utr_number": {"$regex": search, "$options": "i"}},
        ]

    withdrawals = list(withdrawals_col.find(query).sort([("created_at", -1)]))

    # Metric summary for admin badge
    total_pending = withdrawals_col.count_documents({"status": "PENDING"})
    total_disbursed = withdrawals_col.count_documents({"status": "DISBURSED"})
    total_rejected = withdrawals_col.count_documents({"status": "REJECTED"})

    pending_docs = list(withdrawals_col.find({"status": "PENDING"}, {"amount": 1}))
    total_pending_amount = round(sum(d.get("amount", 0) for d in pending_docs), 2)

    return JsonResponse({
        "withdrawals": serialize_doc(withdrawals),
        "total": len(withdrawals),
        "counts": {
            "pending": total_pending,
            "disbursed": total_disbursed,
            "rejected": total_rejected,
            "all": total_pending + total_disbursed + total_rejected,
            "pending_amount": total_pending_amount
        }
    }, status=200)


@csrf_exempt
def admin_disburse_withdrawal_view(request, withdrawal_id):
    """
    POST /api/accounts/admin/withdrawals/<withdrawal_id>/disburse/
    Administrator records manual bank/UPI transfer reference (UTR) and marks request DISBURSED.
    Dispatches immediate confirmation notification to student.
    """
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed. Use POST."}, status=405)

    admin_user = get_current_user_from_request(request)
    if not admin_user or admin_user.get("role") != "ADMIN":
        return JsonResponse({"error": "Administrative clearance required."}, status=403)

    obj_id = to_object_id(withdrawal_id)
    withdrawals_col = get_withdrawals_collection()
    
    query = {"_id": obj_id} if obj_id else {"request_id": withdrawal_id}
    withdrawal = withdrawals_col.find_one(query)
    if not withdrawal:
        return JsonResponse({"error": "Withdrawal request record not found."}, status=404)

    if withdrawal.get("status") == "DISBURSED":
        return JsonResponse({"error": "This withdrawal request has already been disbursed."}, status=400)

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
    except Exception:
        data = {}

    utr_number = safe_str(data.get("bank_utr_number", "")).strip()
    admin_notes = safe_str(data.get("admin_notes", "")).strip()

    if not utr_number or len(utr_number) < 4:
        return JsonResponse({"error": "Bank / UPI Transaction Reference (UTR Number) is strictly required to verify disbursal."}, status=400)

    now = datetime.now(timezone.utc)
    withdrawals_col.update_one(
        {"_id": withdrawal["_id"]},
        {
            "$set": {
                "status": "DISBURSED",
                "bank_utr_number": utr_number,
                "admin_notes": admin_notes,
                "disbursed_at": now,
                "disbursed_by": admin_user.get("name", "Campus Administrator"),
                "updated_at": now
            }
        }
    )

    # Update wallet_transactions record
    tx_col = get_wallet_transactions_collection()
    tx_col.update_one(
        {"transaction_ref": withdrawal["request_id"]},
        {
            "$set": {
                "status": "COMPLETED",
                "utr_number": utr_number,
                "description": f"Manual Bank Payout to {withdrawal['destination_label']} (UTR: {utr_number})"
            }
        }
    )

    # Dispatch notification to student with the real UTR and account details
    notifs_col = get_notifications_collection()
    try:
        notifs_col.insert_one({
            "recipient_id": withdrawal["user_id"],
            "user_id": withdrawal["user_id"],
            "type": "WITHDRAWAL_DISBURSED",
            "title": "Withdrawal Disbursed Successfully! 🏦",
            "message": f"₹{withdrawal['amount']:.2f} has been transferred to your {withdrawal['destination_label']}. Bank Reference / UTR Number: {utr_number}.",
            "request_id": withdrawal["request_id"],
            "is_read": False,
            "created_at": now
        })
    except Exception as e:
        logger.error(f"Failed to dispatch disbursal notification: {e}")

    updated_doc = withdrawals_col.find_one({"_id": withdrawal["_id"]})
    return JsonResponse({
        "message": f"Withdrawal #{withdrawal['request_id']} marked as DISBURSED with Bank UTR: {utr_number}.",
        "withdrawal": serialize_doc(updated_doc)
    }, status=200)


@csrf_exempt
def admin_reject_withdrawal_view(request, withdrawal_id):
    """
    POST /api/accounts/admin/withdrawals/<withdrawal_id>/reject/
    Administrator rejects payout (e.g. invalid IFSC or account mismatch).
    Automatically restores held funds back to the student's wallet and notifies them.
    """
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed. Use POST."}, status=405)

    admin_user = get_current_user_from_request(request)
    if not admin_user or admin_user.get("role") != "ADMIN":
        return JsonResponse({"error": "Administrative clearance required."}, status=403)

    obj_id = to_object_id(withdrawal_id)
    withdrawals_col = get_withdrawals_collection()

    query = {"_id": obj_id} if obj_id else {"request_id": withdrawal_id}
    withdrawal = withdrawals_col.find_one(query)
    if not withdrawal:
        return JsonResponse({"error": "Withdrawal request record not found."}, status=404)

    if withdrawal.get("status") in ["DISBURSED", "REJECTED"]:
        return JsonResponse({"error": f"Cannot reject withdrawal with current status '{withdrawal.get('status')}'."}, status=400)

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
    except Exception:
        data = {}

    reason = safe_str(data.get("rejection_reason", "Account details could not be validated by bank")).strip()
    now = datetime.now(timezone.utc)

    # 1. Restore funds to student's wallet balance
    users_col = get_users_collection()
    users_col.update_one(
        {"_id": withdrawal["user_id"]},
        {
            "$inc": {"wallet_balance": withdrawal["amount"]},
            "$set": {"updated_at": now}
        }
    )

    # 2. Mark withdrawal record as REJECTED
    withdrawals_col.update_one(
        {"_id": withdrawal["_id"]},
        {
            "$set": {
                "status": "REJECTED",
                "rejection_reason": reason,
                "rejected_at": now,
                "rejected_by": admin_user.get("name", "Campus Administrator"),
                "updated_at": now
            }
        }
    )

    # 3. Update wallet transaction
    tx_col = get_wallet_transactions_collection()
    tx_col.update_one(
        {"transaction_ref": withdrawal["request_id"]},
        {
            "$set": {
                "status": "REJECTED",
                "description": f"Payout Request #{withdrawal['request_id']} Rejected ({reason}) - ₹{withdrawal['amount']:.2f} Restored"
            }
        }
    )

    # 4. Notify student of rejection and balance refund
    notifs_col = get_notifications_collection()
    try:
        notifs_col.insert_one({
            "recipient_id": withdrawal["user_id"],
            "user_id": withdrawal["user_id"],
            "type": "WITHDRAWAL_REJECTED",
            "title": "Withdrawal Rejected & Refunded ⚠️",
            "message": f"Your payout request #{withdrawal['request_id']} of ₹{withdrawal['amount']:.2f} could not be processed: {reason}. The full amount has been refunded back to your B-Money wallet.",
            "request_id": withdrawal["request_id"],
            "is_read": False,
            "created_at": now
        })
    except Exception as e:
        logger.error(f"Failed to dispatch rejection notification: {e}")

    updated_doc = withdrawals_col.find_one({"_id": withdrawal["_id"]})
    return JsonResponse({
        "message": f"Withdrawal #{withdrawal['request_id']} rejected. ₹{withdrawal['amount']:.2f} has been refunded to the student's wallet.",
        "withdrawal": serialize_doc(updated_doc)
    }, status=200)


@csrf_exempt
def admin_real_transactions_view(request):
    """
    GET /api/accounts/admin/transactions/real/
    Returns real payment gateway transactions only (Razorpay verified top-ups and rental escrow payments).
    Excludes simulated sandbox records to give administrators a true financial audit trail.
    """
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed. Use GET."}, status=405)

    admin_user = get_current_user_from_request(request)
    if not admin_user or admin_user.get("role") != "ADMIN":
        return JsonResponse({"error": "Administrative clearance required."}, status=403)

    tx_col = get_wallet_transactions_collection()
    search = request.GET.get("search", "").strip()

    # Query authentic Razorpay gateway records:
    # Must have gateway == 'RAZORPAY' or payment_id starts with 'pay_' or order_id starts with 'order_'
    base_query = {
        "$or": [
            {"gateway": "RAZORPAY"},
            {"payment_id": {"$regex": "^pay_", "$options": "i"}},
            {"order_id": {"$regex": "^order_", "$options": "i"}},
            {"is_real_payment": True}
        ]
    }

    if search:
        query = {
            "$and": [
                base_query,
                {
                    "$or": [
                        {"payment_id": {"$regex": search, "$options": "i"}},
                        {"order_id": {"$regex": search, "$options": "i"}},
                        {"user_name": {"$regex": search, "$options": "i"}},
                        {"user_email": {"$regex": search, "$options": "i"}},
                        {"campus_name": {"$regex": search, "$options": "i"}},
                        {"description": {"$regex": search, "$options": "i"}}
                    ]
                }
            ]
        }
    else:
        query = base_query

    transactions = list(tx_col.find(query).sort([("created_at", -1)]))

    # Metric summaries
    all_real_txs = list(tx_col.find(base_query))
    total_inflow = round(sum(abs(t.get("amount", 0)) for t in all_real_txs if t.get("status") in ["SUCCESS", "COMPLETED"]), 2)

    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_real_txs = []
    for t in all_real_txs:
        cat = t.get("created_at")
        if isinstance(cat, datetime):
            if cat.tzinfo is None:
                cat = cat.replace(tzinfo=timezone.utc)
            if cat >= today_start:
                today_real_txs.append(t)

    today_inflow = round(sum(abs(t.get("amount", 0)) for t in today_real_txs if t.get("status") in ["SUCCESS", "COMPLETED"]), 2)

    return JsonResponse({
        "transactions": serialize_doc(transactions),
        "total": len(transactions),
        "metrics": {
            "total_real_inflow": total_inflow,
            "today_real_inflow": today_inflow,
            "total_real_transactions": len(all_real_txs),
            "gateway_status": "ONLINE",
            "gateway_provider": "Razorpay Standard Checkout (PCI-DSS)"
        }
    }, status=200)
