from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    model = User
    list_display = (
        "email",
        "first_name",
        "last_name",
        "phone_number",
        "role",
        "is_active",
        "is_staff",
        "date_joined",
    )
    list_filter = ("role", "is_active", "is_staff", "is_email_verified", "is_phone_verified")
    search_fields = ("email", "first_name", "last_name", "phone_number")
    ordering = ("-date_joined",)
    date_hierarchy = "date_joined"
    list_per_page = 30

    fieldsets = (
        ("Login details", {"fields": ("email", "username", "password")}),
        ("Personal information", {"fields": ("first_name", "last_name", "phone_number")}),
        ("Platform role", {"fields": ("role",)}),
        ("Verification", {"fields": ("is_email_verified", "is_phone_verified")}),
        ("Permissions", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Important dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        ("Create account", {
            "classes": ("wide",),
            "fields": ("email", "username", "phone_number", "role", "password1", "password2"),
        }),
    )
    readonly_fields = ("last_login", "date_joined")
