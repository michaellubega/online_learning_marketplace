from django.contrib import admin
from .models import LecturerApplication, LecturerProfile

@admin.register(LecturerApplication)
class LecturerApplicationAdmin(admin.ModelAdmin):
    list_display = ("user", "status", "document_type", "submitted_at", "reviewed_at")
    list_filter = ("status", "document_type")
    search_fields = ("user__email", "user__first_name", "user__last_name")
    readonly_fields = ("id", "submitted_at", "reviewed_at", "reviewed_by", "verification_document")
    fields = ("id", "user", "headline", "biography", "expertise", "highest_qualification",
              "years_experience", "document_type", "verification_document", "status",
              "admin_notes", "submitted_at", "reviewed_at", "reviewed_by")

@admin.register(LecturerProfile)
class LecturerProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "headline", "is_published", "created_at")
    list_filter = ("is_published",)
    search_fields = ("user__email", "headline", "expertise")
