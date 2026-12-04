from django.urls import path
from .views import SubjectListView, LessonListCreateView, LessonJoinTokenView, PublicLessonListView, PublicLessonJoinView, PublicLessonHostView
urlpatterns = [
    path("subjects/", SubjectListView.as_view(), name="subject-list"),
    path("lessons/", LessonListCreateView.as_view(), name="lesson-list-create"),
    path("lessons/<uuid:lesson_id>/join-token/", LessonJoinTokenView.as_view(), name="lesson-join-token"),
    path("public-lessons/", PublicLessonListView.as_view(), name="public-lesson-list"),
    path("public-lessons/<uuid:lesson_id>/join-token/", PublicLessonJoinView.as_view(), name="public-lesson-join"),
    path("public-lessons/<uuid:lesson_id>/host-token/", PublicLessonHostView.as_view(), name="public-lesson-host"),
]
