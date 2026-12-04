from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


admin.site.site_header = "Science Hub Control Centre"
admin.site.site_title = "Science Hub Administration"
admin.site.index_title = "Platform operations"


def health_check(request):
    return JsonResponse({"status": "ok", "service": "online-learning-marketplace-api"})


urlpatterns = [
    path("api/health/", health_check, name="health-check"),
    path("admin/", admin.site.urls),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/lecturers/", include("apps.lecturers.urls")),
    path("api/v1/classrooms/", include("apps.classrooms.urls")),
    path("api/v1/payments/", include("apps.payments.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/schema/swagger-ui/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]
