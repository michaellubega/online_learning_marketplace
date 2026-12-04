import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone

class SubscriptionCycle(models.Model):
    name = models.CharField(max_length=100, default="Standard subscription cycle")
    starts_on = models.DateField()
    ends_on = models.DateField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-starts_on",)

    def __str__(self):
        return f"{self.name} ({self.starts_on} to {self.ends_on})"

class StudentAccess(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="student_access")
    is_vip = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user} — {'VIP' if self.is_vip else 'Standard'}"

class Payment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="subscription_payments")
    provider = models.CharField(max_length=30, default="marzpay")
    reference = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    provider_transaction_id = models.CharField(max_length=120, blank=True, null=True, unique=True)
    phone_number = models.CharField(max_length=24)
    amount = models.PositiveIntegerField()
    currency = models.CharField(max_length=3, default="UGX")
    plan_months = models.PositiveSmallIntegerField(choices=((1, "1 month"), (2, "2 months")))
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    provider_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self):
        return f"{self.user} — UGX {self.amount:,} — {self.status}"

class StudentSubscription(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        EXPIRED = "expired", "Expired"
        REVOKED = "revoked", "Revoked"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscriptions")
    payment = models.OneToOneField(Payment, on_delete=models.PROTECT, related_name="subscription")
    cycle = models.ForeignKey(SubscriptionCycle, on_delete=models.PROTECT, related_name="subscriptions")
    starts_on = models.DateField()
    ends_on = models.DateField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-ends_on",)

    @property
    def is_current(self):
        today = timezone.localdate()
        return self.status == self.Status.ACTIVE and self.starts_on <= today <= self.ends_on

    def __str__(self):
        return f"{self.user} — {self.starts_on} to {self.ends_on} ({self.status})"
