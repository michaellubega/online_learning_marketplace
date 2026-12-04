import uuid
from pathlib import Path

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.db import models
from django.utils import timezone

# Verification files are stored outside MEDIA_ROOT. Do not expose this directory
# through Nginx, WhiteNoise, or a public object-storage bucket.
class PrivateDocumentStorage(FileSystemStorage):
    """Filesystem storage that deliberately refuses to generate public URLs."""
    def url(self, name):
        raise ValueError("Verification documents are private and have no public URL.")

private_document_storage = PrivateDocumentStorage(
    location=Path(settings.BASE_DIR) / "private_uploads",
    base_url=None,
)

def lecturer_document_path(instance, filename):
    suffix = Path(filename).suffix.lower()
    return f"lecturer-applications/{instance.user_id}/{uuid.uuid4().hex}{suffix}"

class LecturerApplication(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    class DocumentType(models.TextChoices):
        NATIONAL_ID = "national_id", "National ID"
        PASSPORT = "passport", "Passport"
        ACADEMIC_CERTIFICATE = "academic_certificate", "Academic certificate"
        PROFESSIONAL_CERTIFICATE = "professional_certificate", "Professional certificate"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lecturer_application")
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    headline = models.CharField(max_length=160)
    biography = models.TextField()
    expertise = models.CharField(max_length=500, help_text="Comma-separated subjects or skills")
    highest_qualification = models.CharField(max_length=160)
    years_experience = models.PositiveSmallIntegerField(default=0)
    document_type = models.CharField(max_length=32, choices=DocumentType.choices)
    verification_document = models.FileField(upload_to=lecturer_document_path, storage=private_document_storage)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    admin_notes = models.TextField(blank=True)
    submitted_at = models.DateTimeField(default=timezone.now)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="reviewed_lecturer_applications")

    class Meta:
        ordering = ("-submitted_at",)

    def __str__(self):
        return f"{self.user.email} - {self.get_status_display()}"

class LecturerProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lecturer_profile")
    headline = models.CharField(max_length=160)
    biography = models.TextField()
    expertise = models.CharField(max_length=500)
    highest_qualification = models.CharField(max_length=160)
    years_experience = models.PositiveSmallIntegerField(default=0)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.user.get_full_name() or self.user.email
