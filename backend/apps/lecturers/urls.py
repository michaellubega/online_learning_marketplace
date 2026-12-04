from django.urls import path
from .views import MyLecturerProfileView, AvailableLearnersView

urlpatterns = [
    path("profile/me/", MyLecturerProfileView.as_view(), name="my-lecturer-profile"),
    path("learners/available/", AvailableLearnersView.as_view(), name="available-learners"),
]
