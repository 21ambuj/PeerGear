"""
RentAxe Customer Support & Technical Help Desk Views
Allows students to ask questions, report technical issues, and query escrow deposits.
Enables campus administrators to manage tickets, reply in real-time, and resolve issues.
"""

import json
import random
from datetime import datetime, timezone
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from bson import ObjectId

from campusshare_backend.db import (
    get_support_tickets_collection,
    get_notifications_collection,
    to_object_id,
    serialize_doc
)
from campusshare_backend.security import sanitize_text, safe_str
from accounts.utils import get_current_user_from_request

VALID_CATEGORIES = [
    "TECHNICAL_ISSUE",
    "PAYMENT_ESCROW",
    "ID_VERIFICATION",
    "RENTAL_DISPUTE",
    "GENERAL_QUERY"
]

VALID_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"]


@csrf_exempt
def tickets_root_view(request):
    """
    Route dispatcher for /api/support/tickets/
    GET: List user tickets
    POST: Create a new support ticket
    """
    if request.method == "POST":
        return create_ticket_view(request)
    elif request.method == "GET":
        return get_my_tickets_view(request)
    else:
        return JsonResponse({"error": "Method not allowed. Use GET or POST."}, status=405)


@csrf_exempt
def create_ticket_view(request):
    """
    POST /api/support/tickets/
    Creates a new customer support ticket / technical issue thread.
    Accessible to both logged-in students and visitors.
    """
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed. Use POST."}, status=405)

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
    except Exception:
        data = {}

    user = get_current_user_from_request(request)

    subject = sanitize_text(safe_str(data.get("subject", ""))).strip()
    category = safe_str(data.get("category", "GENERAL_QUERY")).strip().upper()
    priority = safe_str(data.get("priority", "NORMAL")).strip().upper()
    initial_message = sanitize_text(safe_str(data.get("message", ""))).strip()
    attachment = safe_str(data.get("attachment", "")).strip()

    if not subject:
        return JsonResponse({"error": "Subject is required."}, status=400)
    if not initial_message:
        return JsonResponse({"error": "Message description is required."}, status=400)

    if category not in VALID_CATEGORIES:
        category = "GENERAL_QUERY"
    if priority not in ["NORMAL", "URGENT"]:
        priority = "NORMAL"

    # User identification
    if user:
        user_id = user["_id"]
        user_name = user.get("name", "Student")
        user_email = user.get("email", "")
        college_id = user.get("college_id", "")
        campus_name = user.get("campus_name", "RentAxe Campus Network")
        sender_role = "STUDENT"
    else:
        guest_name = sanitize_text(safe_str(data.get("guest_name", "Student Visitor"))).strip()
        guest_email = safe_str(data.get("guest_email", "visitor@college.edu")).strip().lower()
        if not guest_email or "@" not in guest_email:
            return JsonResponse({"error": "Valid email address is required to create a support ticket."}, status=400)
        user_id = None
        user_name = guest_name or "Student Visitor"
        user_email = guest_email
        college_id = ""
        campus_name = "Campus Network"
        sender_role = "GUEST"

    # Generate unique human-readable ticket number
    tickets_col = get_support_tickets_collection()
    ticket_number = f"TICK-{random.randint(10000, 99999)}"

    now = datetime.now(timezone.utc)
    ticket_doc = {
        "ticket_number": ticket_number,
        "user_id": user_id,
        "user_name": user_name,
        "user_email": user_email,
        "college_id": college_id,
        "campus_name": campus_name,
        "category": category,
        "subject": subject,
        "priority": priority,
        "status": "OPEN",
        "unread_by_admin": True,
        "unread_by_student": False,
        "created_at": now,
        "updated_at": now,
        "messages": [
            {
                "sender_role": sender_role,
                "sender_id": str(user_id) if user_id else "guest",
                "sender_name": user_name,
                "content": initial_message,
                "attachment": attachment,
                "timestamp": now
            }
        ]
    }

    insert_result = tickets_col.insert_one(ticket_doc)
    ticket_doc["_id"] = insert_result.inserted_id

    # Create acknowledgment notification for the student if logged in
    if user:
        try:
            notifs_col = get_notifications_collection()
            notifs_col.insert_one({
                "user_id": user_id,
                "type": "SUPPORT_TICKET_CREATED",
                "title": f"Support Ticket #{ticket_number} Created",
                "message": f"Your inquiry '{subject}' has been submitted to campus administration.",
                "ticket_id": str(insert_result.inserted_id),
                "ticket_number": ticket_number,
                "is_read": False,
                "created_at": now
            })
        except Exception:
            pass

    return JsonResponse({
        "message": f"Support ticket #{ticket_number} created successfully!",
        "ticket": serialize_doc(ticket_doc)
    }, status=201)


@csrf_exempt
def get_my_tickets_view(request):
    """
    GET /api/support/tickets/
    Retrieves all support tickets belonging to the authenticated student.
    """
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed. Use GET."}, status=405)

    user = get_current_user_from_request(request)
    if not user:
        return JsonResponse({"error": "Authentication required."}, status=401)

    tickets_col = get_support_tickets_collection()
    query = {
        "$or": [
            {"user_id": user["_id"]},
            {"user_email": user.get("email", "").lower()}
        ]
    }

    tickets = list(tickets_col.find(query).sort("updated_at", -1))
    return JsonResponse({
        "tickets": serialize_doc(tickets),
        "total": len(tickets)
    }, status=200)


@csrf_exempt
def get_ticket_detail_view(request, ticket_id):
    """
    GET /api/support/tickets/<ticket_id>/
    Fetches full message thread for a specific ticket and marks as read for the caller.
    """
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed. Use GET."}, status=405)

    user = get_current_user_from_request(request)
    if not user:
        return JsonResponse({"error": "Authentication required."}, status=401)

    obj_id = to_object_id(ticket_id)
    if not obj_id:
        return JsonResponse({"error": "Invalid ticket ID format."}, status=400)

    tickets_col = get_support_tickets_collection()
    ticket = tickets_col.find_one({"_id": obj_id})
    if not ticket:
        return JsonResponse({"error": "Support ticket not found."}, status=404)

    is_admin = user.get("role") == "ADMIN"
    is_owner = (ticket.get("user_id") and ticket["user_id"] == user["_id"]) or (ticket.get("user_email") == user.get("email"))

    if not is_admin and not is_owner:
        return JsonResponse({"error": "Unauthorized to view this ticket."}, status=403)

    # Clear unread flags
    if is_admin:
        tickets_col.update_one({"_id": obj_id}, {"$set": {"unread_by_admin": False}})
        ticket["unread_by_admin"] = False
    elif is_owner:
        tickets_col.update_one({"_id": obj_id}, {"$set": {"unread_by_student": False}})
        ticket["unread_by_student"] = False

    return JsonResponse({"ticket": serialize_doc(ticket)}, status=200)


@csrf_exempt
def send_ticket_message_view(request, ticket_id):
    """
    POST /api/support/tickets/<ticket_id>/message/
    Sends a reply message to an active support ticket.
    """
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed. Use POST."}, status=405)

    user = get_current_user_from_request(request)
    if not user:
        return JsonResponse({"error": "Authentication required."}, status=401)

    obj_id = to_object_id(ticket_id)
    if not obj_id:
        return JsonResponse({"error": "Invalid ticket ID format."}, status=400)

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
    except Exception:
        data = {}

    content = sanitize_text(safe_str(data.get("message", ""))).strip()
    attachment = safe_str(data.get("attachment", "")).strip()

    if not content:
        return JsonResponse({"error": "Message content is required."}, status=400)

    tickets_col = get_support_tickets_collection()
    ticket = tickets_col.find_one({"_id": obj_id})
    if not ticket:
        return JsonResponse({"error": "Support ticket not found."}, status=404)

    is_admin = user.get("role") == "ADMIN"
    is_owner = (ticket.get("user_id") and ticket["user_id"] == user["_id"]) or (ticket.get("user_email") == user.get("email"))

    if not is_admin and not is_owner:
        return JsonResponse({"error": "Unauthorized to message on this ticket."}, status=403)

    now = datetime.now(timezone.utc)
    sender_role = "ADMIN" if is_admin else "STUDENT"

    new_msg = {
        "sender_role": sender_role,
        "sender_id": str(user["_id"]),
        "sender_name": user.get("name", "Support Staff" if is_admin else "Student"),
        "content": content,
        "attachment": attachment,
        "timestamp": now
    }

    update_fields = {
        "updated_at": now
    }

    if is_admin:
        update_fields["unread_by_student"] = True
        update_fields["unread_by_admin"] = False
        if ticket.get("status") == "OPEN":
            update_fields["status"] = "IN_PROGRESS"

        # Notify the student
        if ticket.get("user_id"):
            try:
                notifs_col = get_notifications_collection()
                preview = content[:65] + ("..." if len(content) > 65 else "")
                notifs_col.insert_one({
                    "user_id": ticket["user_id"],
                    "type": "SUPPORT_REPLY",
                    "title": f"Support Replied (#{ticket.get('ticket_number')})",
                    "message": f"Administrator: \"{preview}\"",
                    "ticket_id": str(ticket["_id"]),
                    "ticket_number": ticket.get("ticket_number"),
                    "is_read": False,
                    "created_at": now
                })
            except Exception:
                pass
    else:
        update_fields["unread_by_admin"] = True
        update_fields["unread_by_student"] = False
        if ticket.get("status") == "RESOLVED":
            update_fields["status"] = "IN_PROGRESS"

    tickets_col.update_one(
        {"_id": obj_id},
        {
            "$push": {"messages": new_msg},
            "$set": update_fields
        }
    )

    updated_ticket = tickets_col.find_one({"_id": obj_id})
    return JsonResponse({
        "message": "Reply posted successfully.",
        "ticket": serialize_doc(updated_ticket)
    }, status=200)


@csrf_exempt
def admin_list_tickets_view(request):
    """
    GET /api/support/admin/tickets/
    Administrative endpoint to list and search all campus support tickets.
    """
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed. Use GET."}, status=405)

    user = get_current_user_from_request(request)
    if not user or user.get("role") != "ADMIN":
        return JsonResponse({"error": "Administrative privileges required."}, status=403)

    tickets_col = get_support_tickets_collection()

    status_filter = request.GET.get("status", "").strip().upper()
    category_filter = request.GET.get("category", "").strip().upper()
    search = request.GET.get("search", "").strip()

    query = {}
    if status_filter and status_filter in VALID_STATUSES:
        query["status"] = status_filter
    if category_filter and category_filter in VALID_CATEGORIES:
        query["category"] = category_filter
    if search:
        query["$or"] = [
            {"ticket_number": {"$regex": search, "$options": "i"}},
            {"subject": {"$regex": search, "$options": "i"}},
            {"user_name": {"$regex": search, "$options": "i"}},
            {"user_email": {"$regex": search, "$options": "i"}},
            {"campus_name": {"$regex": search, "$options": "i"}}
        ]

    tickets = list(tickets_col.find(query).sort([("unread_by_admin", -1), ("updated_at", -1)]))

    # Metric counts for admin badges
    total_open = tickets_col.count_documents({"status": "OPEN"})
    total_in_progress = tickets_col.count_documents({"status": "IN_PROGRESS"})
    total_resolved = tickets_col.count_documents({"status": "RESOLVED"})
    unread_count = tickets_col.count_documents({"unread_by_admin": True})

    return JsonResponse({
        "tickets": serialize_doc(tickets),
        "total": len(tickets),
        "counts": {
            "open": total_open,
            "in_progress": total_in_progress,
            "resolved": total_resolved,
            "unread": unread_count,
            "all": total_open + total_in_progress + total_resolved
        }
    }, status=200)


@csrf_exempt
def admin_update_ticket_status_view(request, ticket_id):
    """
    POST /api/support/admin/tickets/<ticket_id>/status/
    Administrator endpoint to change ticket status (OPEN, IN_PROGRESS, RESOLVED).
    """
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed. Use POST."}, status=405)

    user = get_current_user_from_request(request)
    if not user or user.get("role") != "ADMIN":
        return JsonResponse({"error": "Administrative privileges required."}, status=403)

    obj_id = to_object_id(ticket_id)
    if not obj_id:
        return JsonResponse({"error": "Invalid ticket ID format."}, status=400)

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
    except Exception:
        data = {}

    status = safe_str(data.get("status", "")).strip().upper()
    resolution_note = sanitize_text(safe_str(data.get("resolution_note", ""))).strip()

    if status not in VALID_STATUSES:
        return JsonResponse({"error": f"Invalid status '{status}'. Must be one of {VALID_STATUSES}."}, status=400)

    tickets_col = get_support_tickets_collection()
    ticket = tickets_col.find_one({"_id": obj_id})
    if not ticket:
        return JsonResponse({"error": "Support ticket not found."}, status=404)

    now = datetime.now(timezone.utc)
    set_fields = {
        "status": status,
        "updated_at": now,
        "unread_by_student": True
    }

    if status == "RESOLVED":
        set_fields["resolved_at"] = now
        set_fields["resolved_by"] = user.get("name", "Administrator")
        if resolution_note:
            set_fields["resolution_note"] = resolution_note

    # If resolution note provided, append as system/admin message
    push_data = {}
    if resolution_note:
        push_data["messages"] = {
            "sender_role": "ADMIN",
            "sender_id": str(user["_id"]),
            "sender_name": user.get("name", "Administrator"),
            "content": f"[RESOLUTION NOTE] {resolution_note}",
            "attachment": "",
            "timestamp": now
        }

    update_op = {"$set": set_fields}
    if push_data:
        update_op["$push"] = push_data

    tickets_col.update_one({"_id": obj_id}, update_op)

    # Notify student
    if ticket.get("user_id"):
        try:
            notifs_col = get_notifications_collection()
            notifs_col.insert_one({
                "user_id": ticket["user_id"],
                "type": "SUPPORT_RESOLVED" if status == "RESOLVED" else "SUPPORT_UPDATED",
                "title": f"Ticket #{ticket.get('ticket_number')} {status.replace('_', ' ').title()}",
                "message": f"Your inquiry '{ticket.get('subject')}' is now marked as {status.replace('_', ' ').title()}." + (f" Note: {resolution_note}" if resolution_note else ""),
                "ticket_id": str(ticket["_id"]),
                "ticket_number": ticket.get("ticket_number"),
                "is_read": False,
                "created_at": now
            })
        except Exception:
            pass

    updated_ticket = tickets_col.find_one({"_id": obj_id})
    return JsonResponse({
        "message": f"Ticket status updated to {status}.",
        "ticket": serialize_doc(updated_ticket)
    }, status=200)
