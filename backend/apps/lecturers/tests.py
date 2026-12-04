from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase
from .models import LecturerApplication, LecturerProfile

User = get_user_model()

class LecturerOnboardingTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user(
            username="student@example.com", email="student@example.com",
            phone_number="+256700000010", password="Strong-Test-Password-2026!",
        )
        self.admin = User.objects.create_user(
            username="admin@example.com", email="admin@example.com",
            phone_number="+256700000011", password="Strong-Test-Password-2026!",
            is_staff=True, is_superuser=True, role=User.Role.ADMIN,
        )
        self.payload = {
            "first_name": "Test",
            "last_name": "Lecturer",
            "headline": "Python and Django instructor",
            "biography": "I teach backend web development.",
            "expertise": "Python, Django, APIs",
            "highest_qualification": "BSc Computer Science",
            "years_experience": 2,
            "document_type": "academic_certificate",
            "verification_document": SimpleUploadedFile("certificate.pdf", b"%PDF-1.4 test", content_type="application/pdf"),
        }

    def test_student_can_apply_but_remains_student_until_approval(self):
        self.client.force_authenticate(self.student)
        response = self.client.post("/api/v1/lecturers/applications/me/", self.payload, format="multipart")
        self.assertEqual(response.status_code, 201)
        self.student.refresh_from_db()
        self.assertEqual(self.student.role, User.Role.STUDENT)
        self.assertEqual(LecturerApplication.objects.get(user=self.student).status, "pending")

    def test_non_staff_cannot_review_applications(self):
        self.client.force_authenticate(self.student)
        response = self.client.post("/api/v1/lecturers/applications/00000000-0000-0000-0000-000000000000/review/", {"status": "approved"})
        self.assertEqual(response.status_code, 403)

    def test_private_document_is_only_available_to_staff(self):
        application = LecturerApplication.objects.create(
            user=self.student, first_name="Test", last_name="Lecturer",
            headline="Django tutor", biography="Backend tutor", expertise="Django",
            highest_qualification="BSc", years_experience=2,
            document_type="academic_certificate",
            verification_document=SimpleUploadedFile("certificate.pdf", b"%PDF-1.4 test", content_type="application/pdf"),
        )
        self.client.force_authenticate(self.student)
        denied = self.client.get(f"/api/v1/lecturers/applications/{application.id}/document/")
        self.assertEqual(denied.status_code, 403)
        self.client.force_authenticate(self.admin)
        allowed = self.client.get(f"/api/v1/lecturers/applications/{application.id}/document/")
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed["Cache-Control"], "private, no-store")

    def test_rejection_keeps_account_as_student(self):
        application = LecturerApplication.objects.create(
            user=self.student, first_name="Test", last_name="Lecturer",
            headline="Django tutor", biography="Backend tutor", expertise="Django",
            highest_qualification="BSc", years_experience=2,
            document_type="academic_certificate",
            verification_document=SimpleUploadedFile("certificate.pdf", b"%PDF-1.4 test", content_type="application/pdf"),
        )
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            f"/api/v1/lecturers/applications/{application.id}/review/",
            {"status": "rejected", "admin_notes": "Please submit a clearer certificate."},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.role, User.Role.STUDENT)
        self.assertFalse(LecturerProfile.objects.filter(user=self.student).exists())

    def test_admin_approval_creates_profile_and_grants_lecturer_role(self):
        application = LecturerApplication.objects.create(
            user=self.student, first_name="Test", last_name="Lecturer", headline="Django tutor", biography="Backend tutor",
            expertise="Django", highest_qualification="BSc", years_experience=2,
            document_type="academic_certificate",
            verification_document=SimpleUploadedFile("certificate.pdf", b"%PDF-1.4 test", content_type="application/pdf"),
        )
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            f"/api/v1/lecturers/applications/{application.id}/review/",
            {"status": "approved", "admin_notes": "Identity and qualification checked."},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.role, User.Role.LECTURER)
        self.assertTrue(LecturerProfile.objects.filter(user=self.student).exists())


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
