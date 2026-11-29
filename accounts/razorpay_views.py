"""
Razorpay Standard Checkout Views
1. create_order_view: POST /api/create-order
2. verify_payment_view: POST /api/verify-payment
"""

import json
import hmac
import hashlib
import time
import random
import logging
from datetime import datetime, timezone
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.conf import settings
import razorpay
from campusshare_backend.db import (
    get_users_collection, 
    get_wallet_transactions_collection, 
    get_notifications_collection
)
from accounts.utils import get_current_user_from_request
from campusshare_backend.security import safe_str, safe_float

logger = logging.getLogger(__name__)

def get_razorpay_client():
    key_id = getattr(settings, 'RAZORPAY_KEY_ID', '') or ''
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '') or ''
    if not key_id or not key_secret:
        return None
    return razorpay.Client(auth=(key_id, key_secret))

@csrf_exempt
def create_order_view(request):
    """
    POST /api/create-order or /api/accounts/razorpay/create-order/
    Creates a new Razorpay Order with specified amount in paise.
    Minimum amount: 100 paise (₹1.00).
    """
    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed. Use POST.'}, status=405)

    key_id = getattr(settings, 'RAZORPAY_KEY_ID', '')
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '')
    if not key_id or not key_secret:
        return JsonResponse({'error': 'Razorpay credentials not configured on server.'}, status=500)

    try:
        data = json.loads(request.body.decode('utf-8'))
        if not isinstance(data, dict):
            return JsonResponse({'error': 'Invalid JSON format: expected object.'}, status=400)
    except Exception:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    # Accept amount in paise
    raw_amount = data.get('amount')
    if raw_amount is None:
        return JsonResponse({'error': 'Amount is required.'}, status=400)

    try:
        amount_paise = int(raw_amount)
    except (ValueError, TypeError):
        return JsonResponse({'error': 'Amount must be an integer in paise.'}, status=400)

    # Minimum amount validation: 100 paise (₹1)
    if amount_paise < 100:
        return JsonResponse({'error': 'Minimum amount is 100 paise (₹1.00).'}, status=400)

    currency = safe_str(data.get('currency', 'INR')).upper() or 'INR'
    receipt = safe_str(data.get('receipt', f"rcpt_{int(time.time())}_{random.randint(1000, 9999)}"))

    user = get_current_user_from_request(request)
    notes = data.get('notes', {})
    if not isinstance(notes, dict):
        notes = {}
    if user:
        notes['user_id'] = str(user.get('_id', ''))
        notes['student_email'] = user.get('email', '')

    try:
        client = get_razorpay_client()
        order_payload = {
            'amount': amount_paise,
            'currency': currency,
            'receipt': receipt,
            'notes': notes
        }
        order = client.order.create(data=order_payload)

        return JsonResponse({
            'order_id': order['id'],
            'amount': order['amount'],
            'currency': order['currency'],
            'key_id': key_id,
            'receipt': receipt
        }, status=200)

    except Exception as e:
        logger.error(f"Razorpay order creation failed: {e}")
        return JsonResponse({'error': f'Failed to create Razorpay order: {str(e)}'}, status=500)

@csrf_exempt
def verify_payment_view(request):
    """
    POST /api/verify-payment or /api/accounts/razorpay/verify-payment/
    Verifies payment signature using HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET).
    On success, updates user wallet and records transaction in ledger.
    """
    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed. Use POST.'}, status=405)

    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '')
    if not key_secret:
        return JsonResponse({'error': 'Razorpay key secret not configured.'}, status=500)

    try:
        data = json.loads(request.body.decode('utf-8'))
        if not isinstance(data, dict):
            return JsonResponse({'error': 'Invalid JSON format: expected object.'}, status=400)
    except Exception:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    order_id = safe_str(data.get('razorpay_order_id') or data.get('order_id', '')).strip()
    payment_id = safe_str(data.get('razorpay_payment_id') or data.get('payment_id', '')).strip()
    signature = safe_str(data.get('razorpay_signature') or data.get('signature', '')).strip()

    if not order_id or not payment_id or not signature:
        return JsonResponse({
            'error': 'Missing required fields: order_id, payment_id, and signature are required.',
            'success': False
        }, status=400)

    # Compute expected signature: HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
    message = f"{order_id}|{payment_id}"
    expected_signature = hmac.new(
        key_secret.encode('utf-8'),
        message.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(expected_signature, signature):
        logger.warning(f"Razorpay signature mismatch for order {order_id}, payment {payment_id}")
        return JsonResponse({
            'error': 'Signature verification failed. Invalid payment signature.',
            'success': False
        }, status=400)

    # Signature is mathematically verified!
    user = get_current_user_from_request(request)
    now = datetime.now(timezone.utc)
    
    amount_paise = data.get('amount')
    amount_rupees = 0.0
    if amount_paise:
        try:
            amount_rupees = round(float(amount_paise) / 100.0, 2)
        except Exception:
            pass

    # If user is authenticated, credit their wallet balance and record transaction
    if user and amount_rupees > 0:
        tx_col = get_wallet_transactions_collection()
        # Replay protection: ensure unique payment_id
        existing_tx = tx_col.find_one({'payment_id': payment_id})
        if existing_tx:
            return JsonResponse({
                'success': True,
                'message': 'Payment already verified and credited to wallet.',
                'order_id': order_id,
                'payment_id': payment_id
            }, status=200)

        users_col = get_users_collection()
        users_col.update_one(
            {'_id': user['_id']},
            {
                '$inc': {'wallet_balance': amount_rupees},
                '$set': {'updated_at': now}
            }
        )
        updated_user = users_col.find_one({'_id': user['_id']})

        # Record in ledger with full authentic gateway metadata
        tx_col.insert_one({
            'user_id': user['_id'],
            'user_name': user.get('name', 'Student'),
            'user_email': user.get('email', ''),
            'college_id': user.get('college_id', ''),
            'campus_name': user.get('campus_name', ''),
            'type': 'TOPUP',
            'amount': amount_rupees,
            'gateway': 'RAZORPAY',
            'order_id': order_id,
            'payment_id': payment_id,
            'signature': signature,
            'is_real_payment': True,
            'status': 'COMPLETED',
            'description': f"B-Money Wallet Top-up via Razorpay ({payment_id})",
            'balance_after': updated_user.get('wallet_balance', 0.0),
            'created_at': now
        })

        # Send notification
        notifs_col = get_notifications_collection()
        notifs_col.insert_one({
            'recipient_id': user['_id'],
            'type': 'WALLET_TOPUP',
            'title': 'Wallet Recharged with Razorpay 💳',
            'message': f"₹{amount_rupees:.2f} successfully credited to your campus escrow wallet via Razorpay (Payment ID: {payment_id}).",
            'is_read': False,
            'created_at': now
        })

    return JsonResponse({
        'success': True,
        'message': 'Payment verified successfully.',
        'order_id': order_id,
        'payment_id': payment_id
    }, status=200)
