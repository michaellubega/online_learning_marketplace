from django.contrib import admin
from .models import Payment, StudentAccess, StudentSubscription, SubscriptionCycle

@admin.register(SubscriptionCycle)
class SubscriptionCycleAdmin(admin.ModelAdmin):
    list_display = ("name", "starts_on", "ends_on", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name",)

@admin.register(StudentAccess)
class StudentAccessAdmin(admin.ModelAdmin):
    list_display = ("user", "is_vip", "updated_at")
    list_filter = ("is_vip",)
    search_fields = ("user__email", "user__phone_number")

@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("user", "amount", "currency", "plan_months", "status", "provider", "created_at", "verified_at")
    list_filter = ("status", "provider", "plan_months", "created_at")
    search_fields = ("user__email", "phone_number", "reference", "provider_transaction_id")
    readonly_fields = ("id", "reference", "provider_transaction_id", "provider_payload", "created_at", "verified_at")

@admin.register(StudentSubscription)
class StudentSubscriptionAdmin(admin.ModelAdmin):
    list_display = ("user", "cycle", "starts_on", "ends_on", "status")
    list_filter = ("status", "cycle")
    search_fields = ("user__email",)
