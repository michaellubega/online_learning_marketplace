import logging

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.classrooms.models import (
    LessonAttendance,
    LiveLesson,
    Subject,
    WaitingRoomEntry,
)
from apps.payments.models import (
    Payment,
    StudentAccess,
    StudentSubscription,
    SubscriptionCycle,
)
from apps.payments.services import activate_subscription
from apps.lecturers.models import LecturerProfile

User = get_user_model()
ADMIN_EMAIL = "michaeldieve@gmail.com"
PLAN_AMOUNTS = {1: 50000, 2: 100000}
logger = logging.getLogger(__name__)


class IsScienceHubAdmin(BasePermission):
    message = "Administrator access is required."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False
        return bool(
            user.is_superuser
            or (user.is_staff and user.role == User.Role.ADMIN)
            or user.email.strip().lower() == ADMIN_EMAIL
        )


class AdminOverviewView(APIView):
    permission_classes = [IsAuthenticated, IsScienceHubAdmin]

    def get(self, request):
        today = timezone.localdate()
        active_subscriptions = StudentSubscription.objects.filter(
            status=StudentSubscription.Status.ACTIVE,
            starts_on__lte=today,
            ends_on__gte=today,
        ).count()
        active_cycle = SubscriptionCycle.objects.filter(is_active=True).order_by("-starts_on").first()

        return Response({
            "users": User.objects.count(),
            "students": User.objects.filter(role=User.Role.STUDENT).count(),
            "teachers": User.objects.filter(role=User.Role.LECTURER).count(),
            "subjects": Subject.objects.count(),
            "active_subjects": Subject.objects.filter(is_active=True).count(),
            "live_lessons": LiveLesson.objects.filter(status=LiveLesson.Status.SCHEDULED).count(),
            "completed_lessons": LiveLesson.objects.filter(status=LiveLesson.Status.COMPLETED).count(),
            "attendance_records": LessonAttendance.objects.count(),
            "waiting_participants": WaitingRoomEntry.objects.filter(status=WaitingRoomEntry.Status.WAITING).count(),
            "active_subscriptions": active_subscriptions,
            "vip_students": StudentAccess.objects.filter(is_vip=True).count(),
            "pending_payments": Payment.objects.filter(status=Payment.Status.PENDING).count(),
            "completed_payments": Payment.objects.filter(status=Payment.Status.COMPLETED).count(),
            "active_cycle": {
                "name": active_cycle.name,
                "starts_on": active_cycle.starts_on,
                "ends_on": active_cycle.ends_on,
            } if active_cycle else None,
            "generated_at": timezone.now(),
        })


class AdminManagementView(APIView):
    permission_classes = [IsAuthenticated, IsScienceHubAdmin]

    def get(self, request):
        today = timezone.localdate()
        search = request.query_params.get("search", "").strip()
        users = User.objects.filter(role__in=(User.Role.STUDENT, User.Role.LECTURER, User.Role.ADMIN)).order_by("first_name", "email")
        if search:
            users = users.filter(email__icontains=search) | users.filter(first_name__icontains=search) | users.filter(last_name__icontains=search)
        access_rows = {str(row.user_id): row.is_vip for row in StudentAccess.objects.filter(user__in=users)}
        subscriptions = StudentSubscription.objects.filter(
            user__in=users,
            status=StudentSubscription.Status.ACTIVE,
            starts_on__lte=today,
            ends_on__gte=today,
        ).order_by("-ends_on")
        subscription_rows = {}
        for sub in subscriptions:
            subscription_rows.setdefault(str(sub.user_id), {
                "starts_on": sub.starts_on,
                "ends_on": sub.ends_on,
                "status": sub.status,
            })
        data = [{
            "id": str(user.id),
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "phone_number": user.phone_number,
            "role": user.role,
            "is_active": user.is_active,
            "is_vip": access_rows.get(str(user.id), False) if user.role == User.Role.STUDENT else False,
            "subscription": subscription_rows.get(str(user.id)) if user.role == User.Role.STUDENT else None,
        } for user in users]
        return Response({"users": data})

    def post(self, request):
        action = str(request.data.get("action", "")).strip()
        if action == "create_teacher":
            email = str(request.data.get("email", "")).strip().lower()
            phone = str(request.data.get("phone_number", "")).strip()
            password = str(request.data.get("password", ""))
            first_name = str(request.data.get("first_name", "")).strip()
            last_name = str(request.data.get("last_name", "")).strip()
            if not email or not phone or not password:
                return Response({"detail": "Email, phone number and temporary password are required."}, status=400)
            try:
                validate_password(password)
            except ValidationError as exc:
                return Response({"detail": list(exc.messages)}, status=400)
            if User.objects.filter(email__iexact=email).exists():
                return Response({"detail": "An account with this email already exists."}, status=400)
            if User.objects.filter(phone_number=phone).exists():
                return Response({"detail": "An account with this phone number already exists."}, status=400)
            with transaction.atomic():
                teacher = User.objects.create_user(
                    username=email, email=email, phone_number=phone, password=password,
                    first_name=first_name, last_name=last_name, role=User.Role.LECTURER,
                )
                LecturerProfile.objects.get_or_create(
                    user=teacher,
                    defaults={
                        "headline": "Teacher",
                        "biography": "Teacher profile pending completion.",
                        "expertise": "To be updated",
                        "highest_qualification": "Not provided",
                        "years_experience": 0,
                    },
                )
            return Response({"id": str(teacher.id), "detail": "Teacher account created."}, status=status.HTTP_201_CREATED)

        user_id = str(request.data.get("user_id", "")).strip()
        user = User.objects.filter(pk=user_id).first()
        if not user:
            return Response({"detail": "Account not found."}, status=404)

        if action == "promote_teacher_to_admin":
            # Only the platform owner can appoint administrators.
            if not (request.user.is_superuser or request.user.email.strip().lower() == ADMIN_EMAIL):
                return Response({"detail": "Only the primary platform administrator can appoint administrators."}, status=403)
            if user.role != User.Role.LECTURER:
                return Response({"detail": "Only teacher accounts can be promoted to administrator."}, status=400)
            with transaction.atomic():
                user.role = User.Role.ADMIN
                user.is_staff = True
                user.save(update_fields=("role", "is_staff"))
            return Response({
                "detail": "Teacher promoted to administrator. Administrator access is now active.",
                "id": str(user.id),
                "role": user.role,
            })

        if action == "set_teacher_active":
            if user.role != User.Role.LECTURER:
                return Response({"detail": "This account is not a teacher."}, status=400)
            user.is_active = bool(request.data.get("is_active"))
            user.save(update_fields=("is_active",))
            return Response({"detail": "Teacher account status updated.", "is_active": user.is_active})

        if action == "delete_account":
            if user.pk == request.user.pk:
                return Response({"detail": "You cannot delete the account you are signed in with."}, status=400)
            if user.email.strip().lower() == ADMIN_EMAIL:
                return Response({"detail": "The primary platform administrator cannot be removed."}, status=400)
            if user.role not in (User.Role.STUDENT, User.Role.LECTURER):
                return Response({"detail": "Only learner and teacher accounts can be removed."}, status=400)
            # Lessons use PROTECT, so a teacher who owns lessons cannot be hard
            # deleted. Deactivate instead of leaving the account usable.
            if user.role == User.Role.LECTURER and LiveLesson.objects.filter(teacher=user).exists():
                user.is_active = False
                user.save(update_fields=("is_active",))
                return Response({
                    "detail": "This teacher owns lessons, so the account was deactivated instead of removed.",
                    "removed": False,
                    "is_active": False,
                })
            email = user.email
            # Test accounts can be fully purged, including any payment rows that
            # otherwise protect the user row from deletion for audit purposes.
            purge = bool(request.data.get("purge"))

            def purge_account():
                with transaction.atomic():
                    if purge:
                        StudentSubscription.objects.filter(user=user).delete()
                        Payment.objects.filter(user=user).delete()
                    user.delete()

            try:
                purge_account()
            except Exception as exc:
                # Databases created from the legacy initial migration may be
                # missing the newer classroom tables. Create them once and retry
                # so account cleanup does not fail on a schema gap.
                if purge:
                    try:
                        call_command("ensure_classroom_message_table", verbosity=0)
                        purge_account()
                    except Exception as retry_exc:
                        exc = retry_exc
                    else:
                        return Response({
                            "detail": "Account and linked test records removed.",
                            "removed": True,
                            "email": email,
                        })
                # Payment history and other financial records use PROTECT for
                # audit purposes. Keep those records but close the account.
                # Catch broadly so an unexpected protected relation still
                # results in a closed account instead of a server error.
                logger.warning("Account deletion failed for %s: %s", email, exc)
                user.is_active = False
                user.save(update_fields=("is_active",))
                detail = "This account has linked records, so it was deactivated instead of removed."
                if purge:
                    detail = (
                        "Purge could not complete "
                        f"({type(exc).__name__}: {str(exc)[:300]}); the account was deactivated instead."
                    )
                return Response({
                    "detail": detail,
                    "removed": False,
                    "is_active": False,
                })
            return Response({"detail": "Account removed.", "removed": True, "email": email})

        if action == "promote_student_to_teacher":
            if user.role != User.Role.STUDENT:
                return Response({"detail": "Only student accounts can be promoted to teacher."}, status=400)
            with transaction.atomic():
                user.role = User.Role.LECTURER
                user.save(update_fields=("role",))
                LecturerProfile.objects.get_or_create(
                    user=user,
                    defaults={
                        "headline": "Teacher",
                        "biography": "Teacher profile pending completion.",
                        "expertise": "To be updated",
                        "highest_qualification": "Not provided",
                        "years_experience": 0,
                    },
                )
            return Response({
                "detail": "Student account promoted to teacher. Teacher privileges are now active.",
                "id": str(user.id),
                "role": user.role,
            })

        if user.role != User.Role.STUDENT:
            return Response({"detail": "This action is only available for student accounts."}, status=400)

        if action == "set_vip":
            access, _ = StudentAccess.objects.get_or_create(user=user)
            access.is_vip = bool(request.data.get("is_vip"))
            access.save(update_fields=("is_vip", "updated_at"))
            return Response({"detail": "VIP access updated.", "is_vip": access.is_vip})

        if action == "grant_subscription":
            try:
                months = int(request.data.get("months", 0))
            except (TypeError, ValueError):
                months = 0
            if months not in PLAN_AMOUNTS:
                return Response({"detail": "Choose a 1-month or 2-month subscription."}, status=400)
            with transaction.atomic():
                payment = Payment.objects.create(
                    user=user,
                    provider="admin_manual",
                    phone_number=user.phone_number,
                    amount=PLAN_AMOUNTS[months],
                    currency="UGX",
                    plan_months=months,
                    status=Payment.Status.PENDING,
                    provider_payload={"created_by_admin": str(request.user.id), "method": "manual_grant"},
                )
                subscription = activate_subscription(payment, {"created_by_admin": str(request.user.id), "method": "manual_grant"})
            return Response({
                "detail": "Subscription access granted.",
                "starts_on": subscription.starts_on,
                "ends_on": subscription.ends_on,
            }, status=status.HTTP_201_CREATED)

        if action == "revoke_subscription":
            updated = StudentSubscription.objects.filter(
                user=user, status=StudentSubscription.Status.ACTIVE
            ).update(status=StudentSubscription.Status.REVOKED)
            return Response({"detail": "Active subscription access revoked.", "updated": updated})

        return Response({"detail": "Unknown management action."}, status=400)
