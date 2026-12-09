"""Remove a user's personal data after a verified deletion request."""

import logging
import uuid

from django.db import transaction
from django.utils import timezone

logger = logging.getLogger(__name__)


def erase_account_personal_data(user):
    """Erase linked account data; preserve only a scrubbed payment ledger.

    This is called by the staff-only deletion command after the support team has
    verified the request and checked for a legal preservation hold.
    """
    from apps.classrooms.models import (
        ClassroomHandRaise,
        ClassroomMessage,
        LessonAttendance,
        LessonRecording,
        LiveLesson,
        LiveMeeting,
        SubjectEnrolment,
        SubjectTeachingAssignment,
        WaitingRoomEntry,
    )
    from apps.classrooms.services import (
        delete_recording_object,
        end_livekit_room,
        remove_livekit_participant_if_present,
        stop_livekit_recording,
    )
    from apps.lecturers.models import LecturerApplication, LecturerProfile
    from apps.payments.models import Payment, StudentAccess, StudentSubscription

    User = type(user)
    user_id = user.pk

    # Block new sign-ins and API requests before making external deletion calls.
    User.objects.filter(pk=user_id).update(is_active=False)
    user.refresh_from_db()

    lessons = LiveLesson.objects.filter(teacher_id=user_id)
    teacher_lesson_ids = set(lessons.values_list("id", flat=True))
    attended_lesson_ids = LessonAttendance.objects.filter(user_id=user_id).values_list("lesson_id", flat=True)
    related_lesson_ids = teacher_lesson_ids | set(attended_lesson_ids)
    meetings = list(
        LiveMeeting.objects.filter(lesson_id__in=related_lesson_ids, status=LiveMeeting.Status.CREATED)
        .select_related("lesson")
    )

    recordings = list(
        LessonRecording.objects.filter(lesson_id__in=related_lesson_ids)
        .exclude(object_key="")
        .select_related("lesson")
    )
    for recording in recordings:
        if recording.egress_id and recording.status in (
            LessonRecording.Status.STARTING,
            LessonRecording.Status.RECORDING,
        ):
            stop_livekit_recording(recording.lesson)

    # End rooms hosted by the account; remove a learner from other open rooms.
    for meeting in meetings:
        try:
            if meeting.lesson.teacher_id == user_id:
                end_livekit_room(meeting.room_name)
            else:
                remove_livekit_participant_if_present(meeting, str(user_id))
        except Exception:
            logger.exception("Could not remove a participant while processing account deletion")
            raise RuntimeError("Live classroom data could not be disconnected. Retry this request.")

    for recording in recordings:
        try:
            delete_recording_object(recording.object_key)
        except Exception:
            logger.exception("Could not remove a lesson recording during account deletion")
            raise RuntimeError("Lesson recordings could not be removed. Retry this request.")

    applications = list(LecturerApplication.objects.filter(user_id=user_id))
    for application in applications:
        document = application.verification_document
        if document and document.name:
            try:
                document.storage.delete(document.name)
            except Exception:
                logger.exception("Could not remove a private lecturer document during account deletion")
                raise RuntimeError("Private account documents could not be removed. Retry this request.")

    with transaction.atomic():
        locked_user = User.objects.select_for_update().get(pk=user_id)
        payments = list(Payment.objects.filter(user_id=user_id))

        ClassroomMessage.objects.filter(sender_id=user_id).delete()
        ClassroomMessage.objects.filter(recipient_id=user_id).delete()
        LessonAttendance.objects.filter(user_id=user_id).delete()
        ClassroomHandRaise.objects.filter(user_id=user_id).delete()
        SubjectEnrolment.objects.filter(student_id=user_id).delete()
        WaitingRoomEntry.objects.filter(participant_identity=str(user_id)).delete()
        StudentSubscription.objects.filter(user_id=user_id).delete()
        StudentAccess.objects.filter(user_id=user_id).delete()
        LecturerApplication.objects.filter(user_id=user_id).delete()
        LecturerProfile.objects.filter(user_id=user_id).delete()
        SubjectTeachingAssignment.objects.filter(lecturer_id=user_id).delete()

        LessonRecording.objects.filter(lesson_id__in=related_lesson_ids).delete()
        lessons.update(teacher=None, status=LiveLesson.Status.CANCELLED)
        LiveMeeting.objects.filter(lesson_id__in=teacher_lesson_ids).update(
            status=LiveMeeting.Status.ENDED,
            ended_at=timezone.now(),
        )

        if payments:
            # Keep only the minimum ledger fields needed for legal accounting or
            # a valid dispute. Remove contact details and provider payloads.
            Payment.objects.filter(user_id=user_id).update(
                phone_number="",
                provider_transaction_id=None,
                provider_payload={},
            )
            anonymized = uuid.uuid4().hex
            locked_user.email = f"deleted-{anonymized}@deleted.invalid"
            locked_user.username = f"deleted-{anonymized}"
            locked_user.phone_number = f"deleted-{anonymized[:12]}"
            locked_user.first_name = ""
            locked_user.last_name = ""
            locked_user.is_active = False
            locked_user.is_email_verified = False
            locked_user.is_phone_verified = False
            locked_user.is_staff = False
            locked_user.is_superuser = False
            locked_user.role = "student"
            locked_user.last_login = None
            locked_user.set_unusable_password()
            locked_user.save(update_fields=(
                "email", "username", "phone_number", "first_name", "last_name",
                "is_active", "is_email_verified", "is_phone_verified", "is_staff",
                "is_superuser", "role", "last_login", "password",
            ))
            locked_user.groups.clear()
            locked_user.user_permissions.clear()
        else:
            locked_user.delete()

