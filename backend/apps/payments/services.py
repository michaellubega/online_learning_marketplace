import base64
import calendar
import hashlib
import hmac
import json
import os
import time
import urllib.error
import urllib.request
from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from .models import Payment, StudentAccess, StudentSubscription, SubscriptionCycle

BASE_URL = os.getenv("MARZPAY_BASE_URL", "https://wallet.wearemarz.com/api/v1").rstrip("/")

class MarzPayError(Exception):
    pass

def _authorization():
    key, secret = os.getenv("MARZPAY_API_KEY", ""), os.getenv("MARZPAY_API_SECRET", "")
    if not key or not secret:
        raise MarzPayError("MarzPay credentials are not configured on the server.")
    encoded = base64.b64encode(f"{key}:{secret}".encode()).decode()
    return f"Basic {encoded}"

def _request(method, path, payload=None):
    body = json.dumps(payload).encode() if payload is not None else None
    request = urllib.request.Request(
        f"{BASE_URL}{path}", data=body, method=method,
        headers={"Authorization": _authorization(), "Accept": "application/json", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=25) as response:
            return json.loads(response.read().decode() or "{}")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors="replace")[:1000]
        if exc.code == 403 and ("browser_signature_banned" in detail or "Error 1010" in detail):
            raise MarzPayError(
                "MarzPay's Cloudflare protection rejected this server request (Error 1010: browser signature banned). "
                "No collection was created. Do not retry until MarzPay support authorizes this Render server/API client. "
                "Ask MarzPay to allow the service's outbound IP or provide its approved server-to-server API access method."
            ) from exc
        raise MarzPayError(f"MarzPay returned HTTP {exc.code}: {detail}") from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise MarzPayError("Could not reach MarzPay. Please retry shortly.") from exc

def create_collection(payment, callback_url):
    return _request("POST", "/collect-money", {
        "amount": payment.amount,
        "phone_number": payment.phone_number,
        "country": "UG",
        "reference": str(payment.reference),
        "description": f"Science Hub {payment.plan_months}-month subscription",
        "callback_url": callback_url,
        "metadata": {"payment_id": str(payment.id), "user_id": str(payment.user_id), "plan_months": payment.plan_months},
    })

def fetch_collection(transaction_uuid):
    return _request("GET", f"/collect-money/{transaction_uuid}")

def verify_webhook_signature(raw_body, headers):
    secret = os.getenv("MARZPAY_WEBHOOK_SECRET", "")
    if not secret:
        return None  # Caller must perform a server-to-server transaction lookup.
    timestamp = headers.get("X-MarzPay-Timestamp", "")
    signature_header = headers.get("X-MarzPay-Signature", "")
    try:
        if abs(int(time.time()) - int(timestamp)) > 300:
            return False
    except (TypeError, ValueError):
        return False
    supplied = ""
    for item in signature_header.split(","):
        if item.strip().startswith("v1="):
            supplied = item.strip()[3:]
            break
    if not supplied:
        return False
    signed = timestamp.encode() + b"." + raw_body
    expected = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, supplied)

def _add_months(day, months):
    month_index = day.month - 1 + months
    year = day.year + month_index // 12
    month = month_index % 12 + 1
    return day.replace(year=year, month=month, day=min(day.day, calendar.monthrange(year, month)[1]))

def _current_cycle():
    today = timezone.localdate()
    cycle = SubscriptionCycle.objects.filter(is_active=True, starts_on__lte=today, ends_on__gte=today).order_by("-starts_on").first()
    if cycle:
        return cycle
    # Create one shared cycle on the first successful payment if the admin has not configured one yet.
    return SubscriptionCycle.objects.create(name="Default Science Hub cycle", starts_on=today, ends_on=_add_months(today, 1) - timedelta(days=1), is_active=True)

@transaction.atomic
def activate_subscription(payment, provider_payload):
    payment = Payment.objects.select_for_update().get(pk=payment.pk)
    if payment.status == Payment.Status.COMPLETED and StudentSubscription.objects.filter(payment=payment).exists():
        return payment.subscription
    payment.status = Payment.Status.COMPLETED
    payment.provider_payload = provider_payload
    payment.verified_at = timezone.now()
    payment.save(update_fields=("status", "provider_payload", "verified_at"))
    cycle = _current_cycle()
    starts_on = cycle.starts_on
    ends_on = _add_months(cycle.ends_on + timedelta(days=1), payment.plan_months - 1) - timedelta(days=1)
    existing = StudentSubscription.objects.filter(user=payment.user, status=StudentSubscription.Status.ACTIVE, ends_on__gte=timezone.localdate()).order_by("-ends_on").first()
    if existing:
        starts_on = min(starts_on, existing.starts_on)
        ends_on = max(ends_on, existing.ends_on)
    subscription, _ = StudentSubscription.objects.get_or_create(
        payment=payment,
        defaults={"user": payment.user, "cycle": cycle, "starts_on": starts_on, "ends_on": ends_on, "status": StudentSubscription.Status.ACTIVE},
    )
    return subscription

def set_payment_status(payment, status, payload):
    if status == "completed":
        return activate_subscription(payment, payload)
    if payment.status == Payment.Status.PENDING:
        payment.status = status
        payment.provider_payload = payload
        payment.save(update_fields=("status", "provider_payload"))
    return None

def user_has_subscription_access(user):
    access = StudentAccess.objects.filter(user=user, is_vip=True).exists()
    if access:
        return True
    today = timezone.localdate()
    return StudentSubscription.objects.filter(user=user, status=StudentSubscription.Status.ACTIVE, starts_on__lte=today, ends_on__gte=today).exists()
