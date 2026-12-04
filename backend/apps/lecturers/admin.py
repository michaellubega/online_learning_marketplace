from django.contrib import admin
from .models import LecturerApplication, LecturerProfile

@admin.register(LecturerApplication)
class LecturerApplicationAdmin(admin.ModelAdmin):
    list_display = ("user", "status", "document_type", "submitted_at", "reviewed_at")
    list_filter = ("status", "document_type")
    search_fields = ("user__email", "first_name", "last_name", "user__first_name", "user__last_name")
    readonly_fields = ("id", "submitted_at", "reviewed_at", "reviewed_by", "document_filename")
    fields = ("id", "user", "first_name", "last_name", "headline", "biography", "expertise",
              "highest_qualification", "years_experience", "document_type", "document_filename",
              "status", "admin_notes", "submitted_at", "reviewed_at", "reviewed_by")

    @admin.display(description="Private verification document")
    def document_filename(self, obj):
        return obj.verification_document.name if obj.verification_document else "No document"

@admin.register(LecturerProfile)
class LecturerProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "headline", "is_published", "created_at")
    list_filter = ("is_published",)
    search_fields = ("user__email", "headline", "expertise")
