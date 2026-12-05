from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import RegisterView, CurrentUserView
from .admin_api import AdminOverviewView, AdminManagementView

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("me/", CurrentUserView.as_view(), name="current_user"),
    path("admin/overview/", AdminOverviewView.as_view(), name="admin-overview"),
    path("admin/manage/", AdminManagementView.as_view(), name="admin-manage"),
]
