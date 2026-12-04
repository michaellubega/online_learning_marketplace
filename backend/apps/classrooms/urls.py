from django.urls import path
from .views import SubjectListView, LessonListCreateView, LessonJoinTokenView

urlpatterns = [
    path("subjects/", SubjectListView.as_view(), name="subject-list"),
    path("lessons/", LessonListCreateView.as_view(), name="lesson-list-create"),
    path("lessons/<uuid:lesson_id>/join-token/", LessonJoinTokenView.as_view(), name="lesson-join-token"),
]
