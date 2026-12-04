from django.db import transaction
from django.http import FileResponse
from pathlib import Path
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.accounts.permissions import IsPlatformStaff, IsLecturer
from django.contrib.auth import get_user_model
from .models import LecturerApplication, LecturerProfile
from .permissions import IsLecturerApplicant
from .serializers import (
    LecturerApplicationReviewSerializer,
    LecturerApplicationSerializer,
    LecturerProfileSerializer,
)

class MyLecturerApplicationView(APIView):
    permission_classes = [IsLecturerApplicant]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        application = LecturerApplication.objects.filter(user=request.user).first()
        if not application:
            return Response({"detail": "No lecturer application has been submitted."}, status=status.HTTP_404_NOT_FOUND)
        return Response(LecturerApplicationSerializer(application).data)

    @extend_schema(request=LecturerApplicationSerializer, responses={201: LecturerApplicationSerializer, 200: LecturerApplicationSerializer})
    def post(self, request):
        existing = LecturerApplication.objects.filter(user=request.user).first()
        if existing and existing.status != LecturerApplication.Status.REJECTED:
            raise ValidationError({"detail": "You already have an application under review or an approved application."})

        serializer = LecturerApplicationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if existing:
            # A rejected applicant may correct details and submit again.
            for field, value in serializer.validated_data.items():
                setattr(existing, field, value)
            existing.status = LecturerApplication.Status.PENDING
            existing.admin_notes = ""
            existing.reviewed_at = None
            existing.reviewed_by = None
            existing.submitted_at = timezone.now()
            existing.save()
            return Response(LecturerApplicationSerializer(existing).data, status=status.HTTP_200_OK)

        application = serializer.save(user=request.user)
        return Response(LecturerApplicationSerializer(application).data, status=status.HTTP_201_CREATED)

class LecturerApplicationAdminListView(generics.ListAPIView):
    serializer_class = LecturerApplicationSerializer
    permission_classes = [IsPlatformStaff]
    queryset = LecturerApplication.objects.select_related("user", "reviewed_by").all()

class ReviewLecturerApplicationView(APIView):
    permission_classes = [IsPlatformStaff]

    @extend_schema(request=LecturerApplicationReviewSerializer, responses={200: LecturerApplicationSerializer})
    def post(self, request, application_id):
        review = LecturerApplicationReviewSerializer(data=request.data)
        review.is_valid(raise_exception=True)

        with transaction.atomic():
            application = LecturerApplication.objects.select_for_update().select_related("user").filter(id=application_id).first()
            if not application:
                return Response({"detail": "Application not found."}, status=status.HTTP_404_NOT_FOUND)
            if application.status != LecturerApplication.Status.PENDING:
                raise ValidationError({"detail": "Only pending applications can be reviewed."})

            decision = review.validated_data["status"]
            application.status = decision
            application.admin_notes = review.validated_data.get("admin_notes", "")
            application.reviewed_at = timezone.now()
            application.reviewed_by = request.user
            application.save(update_fields=("status", "admin_notes", "reviewed_at", "reviewed_by"))

            if decision == LecturerApplication.Status.APPROVED:
                LecturerProfile.objects.update_or_create(
                    user=application.user,
                    defaults={
                        "headline": application.headline,
                        "biography": application.biography,
                        "expertise": application.expertise,
                        "highest_qualification": application.highest_qualification,
                        "years_experience": application.years_experience,
                    },
                )
                application.user.first_name = application.first_name
                application.user.last_name = application.last_name
                application.user.role = "lecturer"
                application.user.save(update_fields=("first_name", "last_name", "role"))

        return Response(LecturerApplicationSerializer(application).data)

class LecturerApplicationDocumentView(APIView):
    permission_classes = [IsPlatformStaff]

    def get(self, request, application_id):
        application = LecturerApplication.objects.filter(id=application_id).first()
        if not application or not application.verification_document:
            return Response({"detail": "Verification document not found."}, status=status.HTTP_404_NOT_FOUND)
        file_handle = application.verification_document.open("rb")
        filename = Path(application.verification_document.name).name
        response = FileResponse(file_handle, as_attachment=True, filename=filename, content_type="application/octet-stream")
        response["Cache-Control"] = "private, no-store"
        return response

class MyLecturerProfileView(generics.RetrieveAPIView):
    serializer_class = LecturerProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_object(self):
        if self.request.user.role != "lecturer":
            raise ValidationError({"detail": "Your lecturer account has not been approved."})
        return LecturerProfile.objects.get(user=self.request.user)


class AvailableLearnersView(generics.ListAPIView):
    """Expose the active learner directory to approved lecturers only."""
    permission_classes = [IsLecturer]

    def get_queryset(self):
        User = get_user_model()
        return User.objects.filter(
            role=User.Role.STUDENT,
            is_active=True,
        ).only("id", "first_name", "last_name", "email").order_by("first_name", "last_name", "email")

    def list(self, request, *args, **kwargs):
        learners = [
            {
                "id": str(user.id),
                "first_name": user.first_name,
                "last_name": user.last_name,
                "email": user.email,
                "display_name": user.get_full_name() or user.email,
            }
            for user in self.get_queryset()
        ]
        return Response({"count": len(learners), "learners": learners})
