from django.contrib import admin

from .models import Payment, StudentAccess, StudentSubscription, SubscriptionCycle


@admin.register(SubscriptionCycle)
class SubscriptionCycleAdmin(admin.ModelAdmin):
    list_display = ("name", "starts_on", "ends_on", "is_active", "created_at")
    list_filter = ("is_active", "starts_on", "ends_on")
    search_fields = ("name",)
    ordering = ("-starts_on",)
    list_editable = ("is_active",)

    def save_model(self, request, obj, form, change):
        if obj.is_active:
            SubscriptionCycle.objects.exclude(pk=obj.pk).update(is_active=False)
        super().save_model(request, obj, form, change)


@admin.register(StudentAccess)
class StudentAccessAdmin(admin.ModelAdmin):
    list_display = ("user", "is_vip", "updated_at")
    list_filter = ("is_vip", "updated_at")
    search_fields = ("user__email", "user__phone_number")
    autocomplete_fields = ("user",)
    list_editable = ("is_vip",)
    list_per_page = 30


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "amount",
        "currency",
        "plan_months",
        "status",
        "provider",
        "phone_number",
        "created_at",
        "verified_at",
    )
    list_filter = ("status", "provider", "plan_months", "currency", "created_at")
    search_fields = ("user__email", "phone_number", "reference", "provider_transaction_id")
    readonly_fields = (
        "id",
        "user",
        "provider",
        "reference",
        "provider_transaction_id",
        "phone_number",
        "amount",
        "currency",
        "plan_months",
        "status",
        "provider_payload",
        "created_at",
        "verified_at",
    )
    date_hierarchy = "created_at"
    ordering = ("-created_at",)
    list_per_page = 50

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(StudentSubscription)
class StudentSubscriptionAdmin(admin.ModelAdmin):
    list_display = ("user", "cycle", "starts_on", "ends_on", "status", "created_at")
    list_filter = ("status", "cycle", "starts_on", "ends_on")
    search_fields = ("user__email", "user__phone_number")
    autocomplete_fields = ("user", "payment", "cycle")
    date_hierarchy = "created_at"
    list_editable = ("status",)
    list_per_page = 30
