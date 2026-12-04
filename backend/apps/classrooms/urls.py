from django.urls import path
from .views import SubjectListView, LessonListCreateView, LessonJoinTokenView, PublicLessonListView, PublicLessonJoinView, PublicLessonHostView, PublicWaitingRoomRequestView, PublicWaitingRoomStatusView, PublicWaitingRoomQueueView, PublicWaitingRoomDecisionView
urlpatterns = [
    path("subjects/", SubjectListView.as_view(), name="subject-list"),
    path("lessons/", LessonListCreateView.as_view(), name="lesson-list-create"),
    path("lessons/<uuid:lesson_id>/join-token/", LessonJoinTokenView.as_view(), name="lesson-join-token"),
    path("public-lessons/", PublicLessonListView.as_view(), name="public-lesson-list"),
    path("public-lessons/<uuid:lesson_id>/join-token/", PublicLessonJoinView.as_view(), name="public-lesson-join"),
    path("public-lessons/<uuid:lesson_id>/host-token/", PublicLessonHostView.as_view(), name="public-lesson-host"),
    path("public-lessons/<uuid:lesson_id>/waiting-room/", PublicWaitingRoomRequestView.as_view(), name="public-waiting-room-request"),
    path("public-lessons/<uuid:lesson_id>/waiting-room/<uuid:request_id>/status/", PublicWaitingRoomStatusView.as_view(), name="public-waiting-room-status"),
    path("public-lessons/<uuid:lesson_id>/waiting-room/queue/", PublicWaitingRoomQueueView.as_view(), name="public-waiting-room-queue"),
    path("public-lessons/<uuid:lesson_id>/waiting-room/<uuid:request_id>/decision/", PublicWaitingRoomDecisionView.as_view(), name="public-waiting-room-decision"),
]
