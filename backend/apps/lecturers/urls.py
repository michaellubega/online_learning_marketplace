from django.urls import path
from .views import (
    LecturerApplicationAdminListView,
    MyLecturerApplicationView,
    LecturerApplicationDocumentView,
    MyLecturerProfileView,
    AvailableLearnersView,
    ReviewLecturerApplicationView,
)

urlpatterns = [
    path("applications/me/", MyLecturerApplicationView.as_view(), name="my-lecturer-application"),
    path("applications/", LecturerApplicationAdminListView.as_view(), name="lecturer-application-list"),
    path("applications/<uuid:application_id>/review/", ReviewLecturerApplicationView.as_view(), name="review-lecturer-application"),
    path("applications/<uuid:application_id>/document/", LecturerApplicationDocumentView.as_view(), name="lecturer-application-document"),
    path("profile/me/", MyLecturerProfileView.as_view(), name="my-lecturer-profile"),
    path("learners/available/", AvailableLearnersView.as_view(), name="available-learners"),
]
