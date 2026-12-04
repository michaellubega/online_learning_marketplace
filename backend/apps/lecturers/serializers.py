from pathlib import Path

from rest_framework import serializers
from .models import LecturerApplication, LecturerProfile

MAX_DOCUMENT_SIZE = 5 * 1024 * 1024
ALLOWED_DOCUMENT_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}

class LecturerApplicationSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    verification_document = serializers.FileField(write_only=True)

    class Meta:
        model = LecturerApplication
        fields = (
            "id", "first_name", "last_name", "headline", "biography", "expertise", "highest_qualification",
            "years_experience", "document_type", "verification_document",
            "status", "status_display", "admin_notes", "submitted_at", "reviewed_at",
        )
        read_only_fields = ("id", "status", "status_display", "admin_notes", "submitted_at", "reviewed_at")

    def validate_verification_document(self, file):
        extension = Path(file.name).suffix.lower()
        if extension not in ALLOWED_DOCUMENT_EXTENSIONS:
            raise serializers.ValidationError("Upload a PDF, JPG or PNG document.")
        if file.size > MAX_DOCUMENT_SIZE:
            raise serializers.ValidationError("The verification document must not exceed 5 MB.")
        return file

    def validate_years_experience(self, value):
        if value > 60:
            raise serializers.ValidationError("Enter a realistic number of years (0–60).")
        return value

class LecturerApplicationReviewSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=("approved", "rejected"))
    admin_notes = serializers.CharField(required=False, allow_blank=True, max_length=3000)

class LecturerProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = LecturerProfile
        fields = ("id", "full_name", "headline", "biography", "expertise",
                  "highest_qualification", "years_experience", "is_published", "created_at")

    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.email
