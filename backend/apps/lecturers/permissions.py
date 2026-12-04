from rest_framework.permissions import BasePermission

class IsLecturerApplicant(BasePermission):
    message = "Only student accounts can submit a lecturer application."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == "student" and not request.user.is_staff)
