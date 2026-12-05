import json
import uuid
from django.conf import settings
from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Payment
from .services import MarzPayError, create_collection, fetch_collection, set_payment_status, verify_webhook_signature, user_has_subscription_access

PLAN_AMOUNTS = {1: 50000, 2: 100000}

def _unwrap(payload):
    data = payload.get("data", payload) if isinstance(payload, dict) else {}
    transaction_data = data.get("transaction", data) if isinstance(data, dict) else {}
    return data, transaction_data

class SubscriptionStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        from .models import StudentSubscription, StudentAccess
        today = timezone.localdate()
        subscription = StudentSubscription.objects.filter(user=request.user, status="active", starts_on__lte=today, ends_on__gte=today).order_by("-ends_on").first()
        vip = StudentAccess.objects.filter(user=request.user, is_vip=True).exists()
        return Response({"has_access": bool(vip or subscription), "is_vip": vip, "subscription": ({"starts_on": subscription.starts_on, "ends_on": subscription.ends_on, "status": subscription.status} if subscription else None), "plans": [{"months": 1, "amount": 50000, "currency": "UGX"}, {"months": 2, "amount": 100000, "currency": "UGX"}]})

class CreateSubscriptionPaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request):
        return Response({"detail": "Online payments are temporarily unavailable."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        # Retained below for a future reactivation after payment-provider approval.
        if getattr(request.user, "role", "") != "student":
            return Response({"detail": "Only student accounts can purchase subscriptions."}, status=status.HTTP_403_FORBIDDEN)
        try:
            months = int(request.data.get("months", 0))
        except (TypeError, ValueError):
            months = 0
        if months not in PLAN_AMOUNTS:
            return Response({"detail": "Choose the 1-month UGX 50,000 or 2-month UGX 100,000 plan."}, status=status.HTTP_400_BAD_REQUEST)
        phone = str(request.data.get("phone_number") or request.user.phone_number).strip().replace(" ", "").replace("-", "")
        if phone.startswith("0"):
            phone = "+256" + phone[1:]
        elif phone.startswith("256"):
            phone = "+" + phone
        elif len(phone) == 9 and phone[0] in "37":
            phone = "+256" + phone
        if not phone.startswith("+256") or len(phone) != 13:
            return Response({"detail": "Enter a valid Ugandan MTN or Airtel number, for example +2567XXXXXXXX."}, status=status.HTTP_400_BAD_REQUEST)
        callback_url = getattr(settings, "MARZPAY_WEBHOOK_URL", "") or __import__("os").getenv("MARZPAY_WEBHOOK_URL", "")
        if not callback_url:
            return Response({"detail": "Payment callback URL is not configured."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        payment = Payment.objects.create(user=request.user, phone_number=phone, amount=PLAN_AMOUNTS[months], plan_months=months)
        try:
            provider_response = create_collection(payment, callback_url)
            data, tx = _unwrap(provider_response)
            provider_uuid = tx.get("uuid") or data.get("uuid")
            if provider_uuid:
                payment.provider_transaction_id = str(provider_uuid)
            payment.provider_payload = provider_response
            payment.save(update_fields=("provider_transaction_id", "provider_payload"))
        except MarzPayError as exc:
            payment.status = Payment.Status.FAILED
            payment.provider_payload = {"error": str(exc)}
            payment.save(update_fields=("status", "provider_payload"))
            return Response({"detail": str(exc), "reference": str(payment.reference)}, status=status.HTTP_502_BAD_GATEWAY)
        return Response({"payment_id": str(payment.id), "reference": str(payment.reference), "status": payment.status, "amount": payment.amount, "currency": payment.currency, "provider": "marzpay", "provider_response": provider_response}, status=status.HTTP_201_CREATED)

class PaymentStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request, payment_id):
        payment = Payment.objects.filter(id=payment_id, user=request.user).first()
        if not payment:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response({"reference": str(payment.reference), "status": payment.status, "amount": payment.amount, "currency": payment.currency, "verified": payment.verified_at is not None})

@csrf_exempt
def marzpay_webhook(request):
    if request.method != "POST":
        return HttpResponse(status=405)
    raw_body = request.body
    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return HttpResponse(status=400)
    signature_result = verify_webhook_signature(raw_body, request.headers)
    if signature_result is False:
        return HttpResponse(status=401)
    data, tx = _unwrap(payload)
    reference = tx.get("reference") or data.get("reference")
    transaction_uuid = tx.get("uuid") or data.get("uuid")
    if not reference:
        return HttpResponse(status=200)  # Unknown/non-payment event; acknowledge to prevent retry storms.
    payment = Payment.objects.filter(reference=reference).first()
    if not payment:
        return HttpResponse(status=200)
    try:
        # If MarzPay webhook signing is not enabled, confirm every callback by querying MarzPay directly.
        verified_payload = payload
        if signature_result is None:
            if not transaction_uuid:
                return HttpResponse(status=202)
            verified_payload = fetch_collection(str(transaction_uuid))
            _, verified_tx = _unwrap(verified_payload)
            if str(verified_tx.get("reference", "")) != str(payment.reference):
                return HttpResponse(status=202)
            tx = verified_tx
        remote_status = str(tx.get("status") or data.get("status") or "").lower()
        amount_obj = tx.get("amount", {})
        remote_amount = amount_obj.get("raw") if isinstance(amount_obj, dict) else amount_obj
        if remote_amount is None or int(remote_amount) != payment.amount:
            return HttpResponse(status=202)
        currency = (amount_obj.get("currency") if isinstance(amount_obj, dict) else None) or tx.get("currency")
        if str(currency).upper() != payment.currency:
            return HttpResponse(status=202)
        if transaction_uuid:
            payment.provider_transaction_id = str(transaction_uuid)
            payment.save(update_fields=("provider_transaction_id",))
        event_type = str(data.get("event_type") or payload.get("event_type") or "").lower()
        completed = remote_status in ("completed", "complete", "successful", "success", "paid")
        failed = remote_status in ("failed", "failure")
        cancelled = remote_status in ("cancelled", "canceled")
        if signature_result is True:
            completed = completed or event_type.endswith(".completed")
            failed = failed or event_type.endswith(".failed")
            cancelled = cancelled or event_type.endswith(".cancelled")
        if completed:
            set_payment_status(payment, "completed", verified_payload)
        elif failed:
            set_payment_status(payment, "failed", verified_payload)
        elif cancelled:
            set_payment_status(payment, "cancelled", verified_payload)
        else:
            payment.provider_payload = verified_payload
            payment.save(update_fields=("provider_transaction_id", "provider_payload"))
    except (MarzPayError, ValueError, TypeError):
        return HttpResponse(status=202)
    except Exception:
        return HttpResponse(status=500)
    return HttpResponse(status=200)
