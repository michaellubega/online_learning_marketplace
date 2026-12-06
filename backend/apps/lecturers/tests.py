from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

User = get_user_model()

class AvailableLearnersAccessTests(APITestCase):
    def setUp(self):
        self.teacher = User.objects.create_user(
            username="teacher@example.com", email="teacher@example.com",
            phone_number="+256700000021", password="Strong-Test-Password-2026!",
            role=User.Role.LECTURER,
        )
        self.student = User.objects.create_user(
            username="learner@example.com", email="learner@example.com",
            phone_number="+256700000022", password="Strong-Test-Password-2026!",
            first_name="Available", last_name="Learner",
        )

    def test_only_approved_lecturer_can_view_available_learners(self):
        self.client.force_authenticate(self.student)
        denied = self.client.get("/api/v1/lecturers/learners/available/")
        self.assertEqual(denied.status_code, 403)

        self.client.force_authenticate(self.teacher)
        allowed = self.client.get("/api/v1/lecturers/learners/available/")
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.data["count"], 1)
        self.assertEqual(allowed.data["learners"][0]["email"], self.student.email)

    def test_unauthenticated_users_cannot_view_available_learners(self):
        response = self.client.get("/api/v1/lecturers/learners/available/")
        self.assertEqual(response.status_code, 401)
