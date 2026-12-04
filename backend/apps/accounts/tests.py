from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase
User = get_user_model()

class RegistrationTests(APITestCase):
    def test_registration_creates_student(self):
        response = self.client.post("/api/v1/auth/register/", {"email": "student@example.com", "phone_number": "+256700000001", "password": "Strong-Test-Password-2026!"}, format="json")
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email="student@example.com")
        self.assertEqual(user.role, User.Role.STUDENT)
        self.assertFalse(user.is_staff)
    def test_registration_cannot_assign_privileged_role(self):
        response = self.client.post("/api/v1/auth/register/", {"email": "attacker@example.com", "phone_number": "+256700000002", "password": "Strong-Test-Password-2026!", "role": "admin", "is_staff": True}, format="json")
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email="attacker@example.com")
        self.assertEqual(user.role, User.Role.STUDENT)
        self.assertFalse(user.is_staff)
