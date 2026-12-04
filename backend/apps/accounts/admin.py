from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    model = User
    list_display = ("email", "phone_number", "role", "is_staff", "is_active")
    ordering = ("email",)
    fieldsets = UserAdmin.fieldsets + (("Marketplace profile", {"fields": ("phone_number", "role", "is_email_verified", "is_phone_verified")}),)
    add_fieldsets = UserAdmin.add_fieldsets + (("Marketplace profile", {"fields": ("email", "phone_number", "role")}),)
