from django.urls import path
from .views import SubscriptionStatusView, CreateSubscriptionPaymentView, PaymentStatusView, marzpay_webhook

urlpatterns = [
    path("subscription/status/", SubscriptionStatusView.as_view(), name="subscription-status"),
    path("subscription/checkout/", CreateSubscriptionPaymentView.as_view(), name="subscription-checkout"),
    path("payments/<uuid:payment_id>/", PaymentStatusView.as_view(), name="payment-status"),
    path("marzpay/webhook/", marzpay_webhook, name="marzpay-webhook"),
]
