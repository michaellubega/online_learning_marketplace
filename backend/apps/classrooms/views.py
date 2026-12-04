import os
import secrets
import uuid
from datetime import timedelta
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Subject, SubjectTeachingAssignment, SubjectEnrolment, LiveLesson, LessonAttendance
from .serializers import SubjectSerializer, LiveLessonSerializer
from .services import create_or_get_meeting, issue_livekit_token

class SubjectListView(generics.ListAPIView):
    serializer_class = SubjectSerializer
    permission_classes = [permissions.AllowAny]
    queryset = Subject.objects.filter(is_active=True).select_related("teaching_assignment__lecturer")

class PublicLessonListView(generics.ListAPIView):
    serializer_class = LiveLessonSerializer
    permission_classes = [permissions.AllowAny]
    def get_queryset(self):
        return LiveLesson.objects.filter(is_public=True, is_free=True, status=LiveLesson.Status.SCHEDULED, starts_at__date=timezone.localdate()).select_related("subject", "teacher")

class PublicLessonJoinView(APIView):
    permission_classes = [permissions.AllowAny]
    def _lesson(self, lesson_id):
        return LiveLesson.objects.select_related("subject", "teacher").filter(id=lesson_id, is_public=True, is_free=True, status=LiveLesson.Status.SCHEDULED).first()
    def _connection(self, lesson, identity, name, host=False):
        now = timezone.now()
        # Public free sessions may be opened early by the host on the scheduled Kampala date.
        # This lets the host start the room before the advertised start time without changing the timetable.
        same_local_day = timezone.localdate(now) == timezone.localdate(lesson.starts_at)
        if (now < lesson.starts_at - timedelta(minutes=15) and not same_local_day) or now > lesson.ends_at + timedelta(minutes=30):
            raise PermissionDenied("This free lesson is not within its joining window.")
        meeting = create_or_get_meeting(lesson)
        from livekit import api
        import os
        server_url, key, secret = os.getenv("LIVEKIT_URL"), os.getenv("LIVEKIT_API_KEY"), os.getenv("LIVEKIT_API_SECRET")
        if not all((server_url, key, secret)):
            raise RuntimeError("LiveKit is not configured.")
        grants = api.VideoGrants(room_join=True, room=meeting.room_name, can_publish=True, can_subscribe=True, can_publish_data=True, room_admin=host)
        token = api.AccessToken(key, secret).with_identity(identity).with_name(name).with_grants(grants).to_jwt()
        return {"provider":"livekit","server_url":server_url,"room_name":meeting.room_name,"token":token,"role":"host" if host else "student","lesson":LiveLessonSerializer(lesson).data}
    def post(self, request, lesson_id):
        lesson = self._lesson(lesson_id)
        if not lesson:
            return Response({"detail":"Free lesson not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            return Response(self._connection(lesson, f"guest-{uuid.uuid4().hex[:16]}", "Science Hub Guest"))
        except PermissionDenied as exc:
            raise exc
        except Exception:
            return Response({"detail":"The classroom is not ready yet. Please try again shortly."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

class PublicLessonHostView(PublicLessonJoinView):
    def post(self, request, lesson_id):
        lesson = self._lesson(lesson_id)
        if not lesson:
            return Response({"detail":"Free lesson not found."}, status=status.HTTP_404_NOT_FOUND)
        supplied = str(request.data.get("host_code", ""))
        expected = os.getenv("SCIENCE_HUB_HOST_CODE", "")
        if not expected or not secrets.compare_digest(supplied, expected):
            return Response({"detail":"The host access code is incorrect."}, status=status.HTTP_403_FORBIDDEN)
        try:
            return Response(self._connection(lesson, f"science-hub-host-{uuid.uuid4().hex[:10]}", "Science Hub Host", host=True))
        except PermissionDenied as exc:
            raise exc
        except Exception:
            return Response({"detail":"The host classroom could not be opened."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

class LessonListCreateView(generics.ListCreateAPIView):
    serializer_class = LiveLessonSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == "admin":
            return LiveLesson.objects.select_related("subject", "teacher")
        if user.role == "lecturer":
            return LiveLesson.objects.filter(teacher=user).select_related("subject", "teacher")
        enrolled = SubjectEnrolment.objects.filter(student=user, status=SubjectEnrolment.Status.ACTIVE).values_list("subject_id", flat=True)
        return LiveLesson.objects.filter(subject_id__in=enrolled, status=LiveLesson.Status.SCHEDULED).select_related("subject", "teacher")
    def perform_create(self, serializer):
        user = self.request.user
        if user.role != "lecturer" or not SubjectTeachingAssignment.objects.filter(lecturer=user, subject_id=serializer.validated_data["subject"].id).exists():
            raise PermissionDenied("Only the assigned lecturer can schedule lessons for this subject.")
        if serializer.validated_data["starts_at"] < timezone.now() - timedelta(minutes=1):
            raise ValidationError({"starts_at": "A lesson cannot be scheduled in the past."})
        if not 15 <= serializer.validated_data["duration_minutes"] <= 180:
            raise ValidationError({"duration_minutes": "Lesson duration must be between 15 and 180 minutes."})
        serializer.save(teacher=user)

class LessonJoinTokenView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, lesson_id):
        lesson = LiveLesson.objects.select_related("subject", "teacher").filter(id=lesson_id, status=LiveLesson.Status.SCHEDULED).first()
        if not lesson:
            return Response({"detail": "Lesson not found or unavailable."}, status=status.HTTP_404_NOT_FOUND)
        user = request.user
        is_teacher = user.pk == lesson.teacher_id and SubjectTeachingAssignment.objects.filter(lecturer=user, subject=lesson.subject).exists()
        is_student = SubjectEnrolment.objects.filter(student=user, subject=lesson.subject, status=SubjectEnrolment.Status.ACTIVE).exists()
        if not (is_teacher or is_student or user.is_staff):
            raise PermissionDenied("You must be the assigned teacher or have an active enrolment to join.")
        now = timezone.now()
        if now < lesson.starts_at - timedelta(minutes=15) or now > lesson.ends_at + timedelta(minutes=30):
            raise PermissionDenied("This classroom is not within its scheduled join window.")
        try:
            meeting = create_or_get_meeting(lesson)
            connection = issue_livekit_token(user, meeting, is_teacher=is_teacher or user.is_staff)
        except Exception:
            return Response({"detail": "The video room could not be prepared.", "code": "VIDEO_PROVIDER_ERROR"}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        attendance, created = LessonAttendance.objects.get_or_create(lesson=lesson, user=user)
        if not created:
            attendance.last_seen_at = now
            attendance.join_count += 1
            attendance.save(update_fields=("last_seen_at", "join_count"))
        return Response({"lesson": LiveLessonSerializer(lesson).data, "role": "teacher" if is_teacher or user.is_staff else "student", **connection})
