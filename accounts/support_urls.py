"""
Support & Technical Help Desk URLs
"""

from django.urls import path
from accounts import support_views

urlpatterns = [
    # Student / User Ticket Routes
    path('tickets/', support_views.tickets_root_view, name='support-tickets-root'),
    path('tickets/create/', support_views.create_ticket_view, name='support-create-ticket-alt'),
    path('create-ticket/', support_views.create_ticket_view, name='support-create-ticket'),
    path('tickets/<str:ticket_id>/', support_views.get_ticket_detail_view, name='support-ticket-detail'),
    path('tickets/<str:ticket_id>/message/', support_views.send_ticket_message_view, name='support-send-message'),

    # Admin Help Desk Routes
    path('admin/tickets/', support_views.admin_list_tickets_view, name='support-admin-tickets-list'),
    path('admin/tickets/<str:ticket_id>/status/', support_views.admin_update_ticket_status_view, name='support-admin-ticket-status'),
]
