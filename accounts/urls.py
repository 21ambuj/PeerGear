"""
Accounts App URLs
Aligned with INT253 Unit II: Creating Views and Mapping to URLs.
"""

from django.urls import path
from accounts import views
from accounts import razorpay_views
from accounts import finance_views

urlpatterns = [
    path('register/', views.register_view, name='account-register'),
    path('verify-email-otp/', views.verify_email_otp_view, name='account-verify-email-otp'),
    path('resend-email-otp/', views.resend_email_otp_view, name='account-resend-email-otp'),
    path('upload-id-card/', views.upload_id_card_view, name='account-upload-id-card'),
    path('login/', views.login_view, name='account-login'),
    path('forgot-password/', views.forgot_password_view, name='account-forgot-password'),
    path('verify-reset-otp/', views.verify_reset_otp_view, name='account-verify-reset-otp'),
    path('reset-password/', views.reset_password_view, name='account-reset-password'),
    path('profile/', views.profile_view, name='account-profile'),
    path('wallet/', views.wallet_view, name='account-wallet'),
    path('wallet/withdraw/', finance_views.request_withdrawal_view, name='account-wallet-withdraw'),
    path('withdraw/', finance_views.request_withdrawal_view, name='account-withdraw'),
    path('wallet-history/', views.wallet_history_view, name='account-wallet-history'),
    path('students/', views.students_list_view, name='students-list'),
    path('campuses/', views.campuses_list_view, name='campuses-list'),
    path('update-campus/', views.update_campus_view, name='update-campus'),
    
    # Razorpay Payment Gateway Routes
    path('razorpay/create-order/', razorpay_views.create_order_view, name='razorpay-create-order'),
    path('razorpay/verify-payment/', razorpay_views.verify_payment_view, name='razorpay-verify-payment'),
    path('create-order/', razorpay_views.create_order_view, name='account-create-order'),
    path('verify-payment/', razorpay_views.verify_payment_view, name='account-verify-payment'),
    
    # Campus Administration & Moderation Endpoints
    path('admin/login/', views.admin_login_view, name='admin-login'),
    path('admin/users/', views.admin_users_list_view, name='admin-users-list'),
    path('admin/users/<str:user_id>/verify-id/', views.admin_verify_id_view, name='admin-verify-id'),
    path('admin/users/<str:user_id>/toggle-block/', views.admin_toggle_block_view, name='admin-toggle-block'),
    path('admin/users/<str:user_id>/update-student/', views.admin_update_student_view, name='admin-update-student'),

    # Campus Administration Financial Ledger & Manual Payouts
    path('admin/transactions/real/', finance_views.admin_real_transactions_view, name='admin-real-transactions'),
    path('admin/withdrawals/', finance_views.admin_withdrawals_list_view, name='admin-withdrawals-list'),
    path('admin/withdrawals/<str:withdrawal_id>/disburse/', finance_views.admin_disburse_withdrawal_view, name='admin-disburse-withdrawal'),
    path('admin/withdrawals/<str:withdrawal_id>/reject/', finance_views.admin_reject_withdrawal_view, name='admin-reject-withdrawal'),
]
