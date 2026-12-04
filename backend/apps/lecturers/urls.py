from django.urls import path
from .views import (
    LecturerApplicationAdminListView,
    MyLecturerApplicationView,
    MyLecturerProfileView,
    ReviewLecturerApplicationView,
)

urlpatterns = [
    path("applications/me/", MyLecturerApplicationView.as_view(), name="my-lecturer-application"),
    path("applications/", LecturerApplicationAdminListView.as_view(), name="lecturer-application-list"),
    path("applications/<uuid:application_id>/review/", ReviewLecturerApplicationView.as_view(), name="review-lecturer-application"),
    path("profile/me/", MyLecturerProfileView.as_view(), name="my-lecturer-profile"),
]
