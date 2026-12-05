import os
import secrets
import uuid
from datetime import timedelta
from django.utils import timezone
from django.db import transaction
from django.db.models import Q
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Subject, SubjectTeachingAssignment, SubjectEnrolment, LiveLesson, LiveMeeting, LessonAttendance, WaitingRoomEntry, ClassroomMessage
from .serializers import SubjectSerializer, LiveLessonSerializer
from .services import create_or_get_meeting, issue_livekit_token, issue_livekit_guest_token, remove_livekit_participant, set_livekit_participant_publish_permission, end_livekit_room
from apps.payments.services import user_has_subscription_access


def _complete_expired_lessons():
    """Close scheduled lessons at their exact configured end time."""
    now = timezone.now()
    expired_ids = []
    for lesson in LiveLesson.objects.filter(status=LiveLesson.Status.SCHEDULED).only("id", "starts_at", "duration_minutes").iterator():
        if lesson.ends_at <= now:
            expired_ids.append(lesson.id)
    if expired_ids:
        LiveLesson.objects.filter(id__in=expired_ids, status=LiveLesson.Status.SCHEDULED).update(status=LiveLesson.Status.COMPLETED)
        LiveMeeting.objects.filter(lesson_id__in=expired_ids, status=LiveMeeting.Status.CREATED).update(
            status=LiveMeeting.Status.ENDED, ended_at=now
        )

class SubjectListView(generics.ListAPIView):
    serializer_class = SubjectSerializer
    permission_classes = [permissions.AllowAny]
    queryset = Subject.objects.filter(is_active=True).select_related("teaching_assignment__lecturer")

class PublicLessonListView(generics.ListAPIView):
    serializer_class = LiveLessonSerializer
    permission_classes = [permissions.AllowAny]
    def get_queryset(self):
        _complete_expired_lessons()
        return LiveLesson.objects.filter(is_public=True, is_free=True, status=LiveLesson.Status.SCHEDULED).filter(Q(is_general_meeting=True) | Q(starts_at__date=timezone.localdate())).select_related("subject", "teacher")

class PublicLessonJoinView(APIView):
    permission_classes = [permissions.AllowAny]
    def _lesson(self, lesson_id):
        _complete_expired_lessons()
        return LiveLesson.objects.select_related("subject", "teacher").filter(id=lesson_id, is_public=True, is_free=True, status=LiveLesson.Status.SCHEDULED).first()
    def _connection(self, lesson, identity, name, host=False):
        now = timezone.now()
        # Public free sessions may be opened early by the host on the scheduled Kampala date.
        # This lets the host start the room before the advertised start time without changing the timetable.
        same_local_day = timezone.localdate(now) == timezone.localdate(lesson.starts_at)
        if now >= lesson.ends_at:
            raise PermissionDenied("This lesson has ended. Its classroom link is no longer available.")
        if not lesson.is_general_meeting and now < lesson.starts_at - timedelta(minutes=15) and not same_local_day:
            raise PermissionDenied("This free lesson is not within its joining window.")
        meeting = create_or_get_meeting(lesson)
        from livekit import api
        import os
        server_url, key, secret = os.getenv("LIVEKIT_URL"), os.getenv("LIVEKIT_API_KEY"), os.getenv("LIVEKIT_API_SECRET")
        if not all((server_url, key, secret)):
            raise RuntimeError("LiveKit is not configured.")
        grants = api.VideoGrants(room_join=True, room=meeting.room_name, can_publish=host, can_subscribe=True, can_publish_data=True, room_admin=host)
        token = api.AccessToken(key, secret).with_identity(identity).with_name(name).with_grants(grants).to_jwt()
        return {"provider":"livekit","server_url":server_url,"room_name":meeting.room_name,"token":token,"role":"host" if host else "student","lesson":LiveLessonSerializer(lesson).data}
    def post(self, request, lesson_id):
        lesson = self._lesson(lesson_id)
        if not lesson:
            return Response({"detail":"Free lesson not found."}, status=status.HTTP_404_NOT_FOUND)
        # Normal guest entry is direct. The teacher can move a disruptive
        # participant into the waiting room later using the moderation action.
        name = str(request.data.get("name", "")).strip()[:120] or "Guest"
        identity = "guest-" + uuid.uuid4().hex[:20]
        try:
            connection = self._connection(lesson, identity, name, host=False)
            connection["teacher_identity"] = str(lesson.teacher_id or "")
            return Response(connection)
        except PermissionDenied as exc:
            raise exc
        except Exception:
            return Response({"detail":"The classroom could not be prepared. Please try again."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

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
        _complete_expired_lessons()
        user = self.request.user
        if user.is_staff or user.role == "admin":
            return LiveLesson.objects.select_related("subject", "teacher")
        if user.role == "lecturer":
            return LiveLesson.objects.filter(teacher=user).select_related("subject", "teacher")
        # Every learner can discover every scheduled lesson. The join-token
        # endpoint below is the authority that gates paid classrooms.
        return LiveLesson.objects.filter(status=LiveLesson.Status.SCHEDULED).select_related("subject", "teacher")
    @transaction.atomic
    def perform_create(self, serializer):
        user = self.request.user
        if user.role != "lecturer":
            raise PermissionDenied("Only approved teachers can start lessons.")
        subject = serializer.validated_data.get("subject")
        is_general_meeting = bool(serializer.validated_data.get("is_general_meeting", False))
        if is_general_meeting and subject is not None:
            raise ValidationError({"subject": "A general meeting cannot be attached to a subject."})
        if not is_general_meeting and (subject is None or not subject.is_active):
            raise ValidationError({"subject": "Choose an active subject for a subject lesson."})
        if serializer.validated_data["starts_at"] < timezone.now() - timedelta(minutes=1):
            raise ValidationError({"starts_at": "A lesson cannot be scheduled in the past."})
        if not 15 <= serializer.validated_data["duration_minutes"] <= 180:
            raise ValidationError({"duration_minutes": "Lesson duration must be between 15 and 180 minutes."})
        # A teacher has one active classroom at a time. Close their previous
        # in-progress lesson before creating the new one; retain records for admin history.
        now = timezone.now()
        previous_lessons = list(
            LiveLesson.objects.select_for_update()
            .filter(teacher=user, status=LiveLesson.Status.SCHEDULED, starts_at__lte=now)
        )
        for previous in previous_lessons:
            meeting = getattr(previous, "meeting", None)
            if meeting and meeting.status == LiveMeeting.Status.CREATED:
                try:
                    end_livekit_room(meeting.room_name)
                except Exception:
                    # Database access is still revoked below even if the video provider
                    # is temporarily unavailable; report operational issues in logs.
                    import logging
                    logging.getLogger(__name__).exception("Could not close previous LiveKit room %s", meeting.room_name)
                meeting.status = LiveMeeting.Status.ENDED
                meeting.ended_at = now
                meeting.save(update_fields=("status", "ended_at"))
            previous.status = LiveLesson.Status.COMPLETED
            previous.save(update_fields=("status",))
        # Free teacher-started classes are public so guests can discover and request entry; paid classes remain subscriber/VIP only.
        is_free = True if is_general_meeting else bool(serializer.validated_data["is_free"])
        serializer.save(teacher=user, is_public=(is_free or is_general_meeting), is_free=is_free, is_general_meeting=is_general_meeting)

class LessonJoinTokenView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, lesson_id):
        _complete_expired_lessons()
        lesson = LiveLesson.objects.select_related("subject", "teacher").filter(id=lesson_id, status=LiveLesson.Status.SCHEDULED).first()
        if not lesson:
            return Response({"detail": "Lesson not found or unavailable."}, status=status.HTTP_404_NOT_FOUND)
        user = request.user
        moderation_entry = WaitingRoomEntry.objects.filter(lesson=lesson, participant_identity=str(user.pk)).first()
        if moderation_entry and moderation_entry.status != WaitingRoomEntry.Status.ADMITTED:
            raise PermissionDenied("You are in the waiting room. The teacher must admit you before you can rejoin.")
        is_teacher = user.pk == lesson.teacher_id and user.role == "lecturer"
        # Free lessons are open to every authenticated student; paid lessons
        # require an active subscription or VIP entitlement.
        is_student = user.role == "student" and (lesson.is_general_meeting or lesson.is_free or user_has_subscription_access(user))
        if not (is_teacher or is_student or user.is_staff):
            raise PermissionDenied("You must be this lesson's teacher or have an active subscription/VIP entitlement to join.")
        now = timezone.now()
        if now >= lesson.ends_at:
            _complete_expired_lessons()
            raise PermissionDenied("This lesson has ended. Its classroom link is no longer available.")
        if not lesson.is_general_meeting and now < lesson.starts_at - timedelta(minutes=15):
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

class TeacherScreenShareTokenView(APIView):
    """Issue a short-lived, screen-only LiveKit identity for the lesson teacher."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, lesson_id):
        _complete_expired_lessons()
        lesson = LiveLesson.objects.select_related("teacher").filter(
            id=lesson_id, status=LiveLesson.Status.SCHEDULED
        ).first()
        if not lesson:
            return Response({"detail": "Lesson not found or unavailable."}, status=status.HTTP_404_NOT_FOUND)
        if request.user.pk != lesson.teacher_id and not request.user.is_staff:
            raise PermissionDenied("Only the teacher can share their screen from the Android app.")
        if lesson.ends_at <= timezone.now():
            raise PermissionDenied("This lesson has ended.")
        try:
            meeting = create_or_get_meeting(lesson)
            server_url, key, secret = os.getenv("LIVEKIT_URL"), os.getenv("LIVEKIT_API_KEY"), os.getenv("LIVEKIT_API_SECRET")
            if not all((server_url, key, secret)):
                raise RuntimeError("LiveKit is not configured.")
            from livekit import api
            identity = f"{request.user.pk}-screen"
            grants = api.VideoGrants(
                room_join=True, room=meeting.room_name, can_publish=True,
                can_subscribe=False, can_publish_data=False,
                can_publish_sources=["screen_share"],
            )
            token = (
                api.AccessToken(key, secret).with_identity(identity)
                .with_name((request.user.get_full_name() or request.user.email or "Teacher") + " screen")
                .with_grants(grants).to_jwt()
            )
            return Response({"server_url": server_url, "room_name": meeting.room_name, "token": token, "identity": identity})
        except PermissionDenied:
            raise
        except Exception:
            return Response({"detail": "Could not prepare native screen sharing. Please try again."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)





class LessonMessagesView(APIView):
    """Persist teacher announcements and private learner messages."""

    permission_classes = [permissions.IsAuthenticated]

    def _lesson(self, lesson_id):
        _complete_expired_lessons()
        lesson = LiveLesson.objects.select_related("teacher").filter(
            id=lesson_id, status=LiveLesson.Status.SCHEDULED
        ).first()
        if not lesson or lesson.ends_at <= timezone.now():
            return None
        return lesson

    @staticmethod
    def _serialize(message):
        return {
            "id": str(message.id),
            "kind": message.kind,
            "text": message.text,
            "sender_name": message.sender.get_full_name() or message.sender.email,
            "created_at": message.created_at,
        }

    def get(self, request, lesson_id):
        lesson = self._lesson(lesson_id)
        if not lesson:
            return Response({"detail": "Lesson not found or unavailable."}, status=status.HTTP_404_NOT_FOUND)
        is_teacher = request.user.pk == lesson.teacher_id or request.user.is_staff
        if is_teacher:
            messages = lesson.classroom_messages.filter(
                Q(kind=ClassroomMessage.Kind.ANNOUNCEMENT) |
                Q(kind=ClassroomMessage.Kind.PRIVATE, recipient=request.user)
            ).select_related("sender")
        else:
            if not LessonAttendance.objects.filter(lesson=lesson, user=request.user).exists():
                raise PermissionDenied("Join this lesson before accessing its messages.")
            messages = lesson.classroom_messages.filter(
                Q(kind=ClassroomMessage.Kind.ANNOUNCEMENT) |
                Q(kind=ClassroomMessage.Kind.PRIVATE, sender=request.user)
            ).select_related("sender")
        return Response({"messages": [self._serialize(item) for item in messages[:100]]})

    def post(self, request, lesson_id):
        lesson = self._lesson(lesson_id)
        if not lesson:
            return Response({"detail": "Lesson not found or unavailable."}, status=status.HTTP_404_NOT_FOUND)
        text = str(request.data.get("text", "")).strip()
        kind = str(request.data.get("kind", "")).strip()
        if not text:
            return Response({"detail": "Write a message first."}, status=status.HTTP_400_BAD_REQUEST)
        if len(text) > 1000:
            return Response({"detail": "Messages must be 1,000 characters or fewer."}, status=status.HTTP_400_BAD_REQUEST)

        is_teacher = request.user.pk == lesson.teacher_id or request.user.is_staff
        if is_teacher:
            if kind != ClassroomMessage.Kind.ANNOUNCEMENT:
                raise PermissionDenied("Teachers can send classroom announcements here.")
            recipient = None
        else:
            if kind != ClassroomMessage.Kind.PRIVATE:
                raise PermissionDenied("Only the teacher can send classroom announcements.")
            if not LessonAttendance.objects.filter(lesson=lesson, user=request.user).exists():
                raise PermissionDenied("Join this lesson before messaging the teacher.")
            recipient = lesson.teacher

        message = ClassroomMessage.objects.create(
            lesson=lesson, sender=request.user, recipient=recipient, kind=kind, text=text
        )
        return Response(self._serialize(message), status=status.HTTP_201_CREATED)


def _verify_public_host_code(request):
    supplied = str(request.data.get("host_code", ""))
    expected = os.getenv("SCIENCE_HUB_HOST_CODE", "")
    return bool(expected and secrets.compare_digest(supplied, expected))


class PublicWaitingRoomRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    def post(self, request, lesson_id):
        lesson = PublicLessonJoinView()._lesson(lesson_id)
        if not lesson:
            return Response({"detail": "Free lesson not found."}, status=status.HTTP_404_NOT_FOUND)
        if timezone.now() >= lesson.ends_at:
            _complete_expired_lessons()
            raise PermissionDenied("This lesson has ended. Its waiting room is closed.")
        name = str(request.data.get("name", "")).strip()[:120] or "Student"
        entry = WaitingRoomEntry.objects.create(
            lesson=lesson, participant_identity="guest-" + uuid.uuid4().hex[:20],
            participant_name=name,
        )
        return Response({"request_id": str(entry.id), "status": entry.status}, status=status.HTTP_201_CREATED)


class PublicWaitingRoomStatusView(APIView):
    permission_classes = [permissions.AllowAny]
    def get(self, request, lesson_id, request_id):
        _complete_expired_lessons()
        entry = WaitingRoomEntry.objects.select_related("lesson").filter(id=request_id, lesson_id=lesson_id).first()
        if not entry:
            return Response({"detail": "Waiting room request not found."}, status=status.HTTP_404_NOT_FOUND)
        if entry.lesson.status != LiveLesson.Status.SCHEDULED or entry.lesson.ends_at <= timezone.now():
            return Response({"detail": "This lesson has ended. Its classroom link is no longer available."}, status=status.HTTP_410_GONE)
        payload = {"status": entry.status, "participant_name": entry.participant_name}
        if entry.status == WaitingRoomEntry.Status.ADMITTED:
            try:
                meeting = create_or_get_meeting(entry.lesson)
                payload.update(issue_livekit_guest_token(entry.participant_identity, entry.participant_name, meeting))
                payload.update({"role": "student", "teacher_identity": str(entry.lesson.teacher_id or ""), "lesson": LiveLessonSerializer(entry.lesson).data})
            except Exception:
                return Response({"detail": "Your place was approved, but the classroom is preparing. Please retry."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(payload)


class PublicWaitingRoomQueueView(APIView):
    permission_classes = [permissions.AllowAny]
    def post(self, request, lesson_id):
        lesson = PublicLessonJoinView()._lesson(lesson_id)
        if not lesson:
            return Response({"detail": "Free lesson not found."}, status=status.HTTP_404_NOT_FOUND)
        if not _verify_public_host_code(request):
            return Response({"detail": "Host access code is incorrect."}, status=status.HTTP_403_FORBIDDEN)
        entries = WaitingRoomEntry.objects.filter(lesson=lesson, status=WaitingRoomEntry.Status.WAITING).order_by("requested_at")
        return Response({"requests": [{"id": str(e.id), "name": e.participant_name, "requested_at": e.requested_at} for e in entries]})


class PublicWaitingRoomDecisionView(APIView):
    permission_classes = [permissions.AllowAny]
    def post(self, request, lesson_id, request_id):
        lesson = PublicLessonJoinView()._lesson(lesson_id)
        if not lesson:
            return Response({"detail": "Free lesson not found."}, status=status.HTTP_404_NOT_FOUND)
        if not _verify_public_host_code(request):
            return Response({"detail": "Host access code is incorrect."}, status=status.HTTP_403_FORBIDDEN)
        entry = WaitingRoomEntry.objects.filter(id=request_id, lesson=lesson, status=WaitingRoomEntry.Status.WAITING).first()
        if not entry:
            return Response({"detail": "This request is no longer waiting."}, status=status.HTTP_404_NOT_FOUND)
        decision = request.data.get("decision")
        if decision not in ("admit", "deny"):
            return Response({"detail": "Decision must be admit or deny."}, status=status.HTTP_400_BAD_REQUEST)
        entry.status = WaitingRoomEntry.Status.ADMITTED if decision == "admit" else WaitingRoomEntry.Status.DENIED
        entry.decided_at = timezone.now()
        entry.save(update_fields=("status", "decided_at"))
        return Response({"id": str(entry.id), "status": entry.status})


class TeacherWaitingRoomQueueView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request, lesson_id):
        _complete_expired_lessons()
        lesson = LiveLesson.objects.filter(id=lesson_id).first()
        if not lesson:
            return Response({"detail":"Lesson not found."}, status=status.HTTP_404_NOT_FOUND)
        if lesson.status != LiveLesson.Status.SCHEDULED:
            return Response({"detail":"This lesson has ended; its waiting room is closed."}, status=status.HTTP_410_GONE)
        if request.user.pk != lesson.teacher_id and not request.user.is_staff:
            raise PermissionDenied("Only this lesson's teacher can manage its waiting room.")
        entries = WaitingRoomEntry.objects.filter(lesson=lesson, status=WaitingRoomEntry.Status.WAITING).order_by("requested_at")
        return Response({"requests":[{"id":str(e.id),"name":e.participant_name,"requested_at":e.requested_at} for e in entries]})

class TeacherWaitingRoomDecisionView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, lesson_id, request_id):
        _complete_expired_lessons()
        lesson = LiveLesson.objects.filter(id=lesson_id).first()
        if not lesson:
            return Response({"detail":"Lesson not found."}, status=status.HTTP_404_NOT_FOUND)
        if request.user.pk != lesson.teacher_id and not request.user.is_staff:
            raise PermissionDenied("Only this lesson's teacher can manage its waiting room.")
        entry = WaitingRoomEntry.objects.filter(id=request_id, lesson=lesson, status=WaitingRoomEntry.Status.WAITING).first()
        if not entry:
            return Response({"detail":"This participant is no longer waiting."}, status=status.HTTP_404_NOT_FOUND)
        decision = request.data.get("decision")
        if decision not in ("admit", "deny"):
            return Response({"detail":"Decision must be admit or deny."}, status=status.HTTP_400_BAD_REQUEST)
        entry.status = WaitingRoomEntry.Status.ADMITTED if decision == "admit" else WaitingRoomEntry.Status.DENIED
        entry.decided_at = timezone.now()
        entry.save(update_fields=("status","decided_at"))
        return Response({"id":str(entry.id),"status":entry.status})

class TeacherMoveParticipantToWaitingRoomView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, lesson_id):
        _complete_expired_lessons()
        lesson = LiveLesson.objects.select_related("teacher").filter(id=lesson_id, status=LiveLesson.Status.SCHEDULED).first()
        if not lesson:
            return Response({"detail":"Lesson not found or unavailable."}, status=status.HTTP_404_NOT_FOUND)
        if request.user.pk != lesson.teacher_id and not request.user.is_staff:
            raise PermissionDenied("Only this lesson's teacher can move participants to the waiting room.")
        identity = str(request.data.get("participant_identity","")).strip()
        name = str(request.data.get("participant_name","")).strip()[:120] or "Participant"
        if not identity or identity == str(request.user.pk):
            return Response({"detail":"Choose a participant other than yourself."}, status=status.HTTP_400_BAD_REQUEST)
        meeting = getattr(lesson, "meeting", None)
        if not meeting:
            return Response({"detail":"The live meeting is not ready."}, status=status.HTTP_409_CONFLICT)
        try:
            remove_livekit_participant(meeting, identity)
        except Exception:
            return Response({"detail":"Could not move this participant out of the live room. Please try again."}, status=status.HTTP_502_BAD_GATEWAY)
        entry, created = WaitingRoomEntry.objects.get_or_create(
            participant_identity=identity,
            defaults={"lesson":lesson,"participant_name":name,"status":WaitingRoomEntry.Status.WAITING},
        )
        if not created:
            entry.lesson=lesson
            entry.participant_name=name
            entry.status=WaitingRoomEntry.Status.WAITING
            entry.decided_at=None
            entry.save(update_fields=("lesson","participant_name","status","decided_at"))
        return Response({"request_id":str(entry.id),"status":entry.status},status=status.HTTP_201_CREATED)


class TeacherSpeakingPermissionView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, lesson_id):
        _complete_expired_lessons()
        lesson = LiveLesson.objects.filter(id=lesson_id, status=LiveLesson.Status.SCHEDULED).first()
        if not lesson:
            return Response({"detail":"Lesson not found or unavailable."}, status=status.HTTP_404_NOT_FOUND)
        if request.user.pk != lesson.teacher_id and not request.user.is_staff:
            raise PermissionDenied("Only this lesson's teacher can control who speaks.")
        identity = str(request.data.get("participant_identity","")).strip()
        allowed = request.data.get("allow") is True
        if not identity or identity == str(request.user.pk):
            return Response({"detail":"Choose a learner in this lesson."}, status=status.HTTP_400_BAD_REQUEST)
        meeting = getattr(lesson,"meeting",None)
        if not meeting:
            return Response({"detail":"The live meeting is not ready."}, status=status.HTTP_409_CONFLICT)
        try:
            set_livekit_participant_publish_permission(meeting, identity, allowed)
        except Exception:
            return Response({"detail":"Could not update the learner's microphone permission."}, status=status.HTTP_502_BAD_GATEWAY)
        return Response({"participant_identity":identity,"can_speak":allowed})
