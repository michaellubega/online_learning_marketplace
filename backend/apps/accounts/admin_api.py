from django.contrib.auth import get_user_model
from django.utils import timezone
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

User = get_user_model()


class IsScienceHubAdmin(BasePermission):
    message = "Administrator access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (
                user.is_superuser
                or (user.is_staff and user.role == User.Role.ADMIN)
            )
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
