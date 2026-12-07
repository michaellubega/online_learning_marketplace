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

class AdminTeacherManagementTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="admin@example.com", email="admin@example.com",
            phone_number="+256700000101", password="Strong-Test-Password-2026!",
            role=User.Role.ADMIN, is_staff=True, is_superuser=True,
        )
        self.student = User.objects.create_user(
            username="student@example.com", email="student@example.com",
            phone_number="+256700000102", password="Strong-Test-Password-2026!",
        )
        self.client.force_authenticate(self.admin)

    def test_admin_can_create_teacher_with_profile(self):
        response = self.client.post("/api/v1/auth/admin/manage/", {
            "action": "create_teacher",
            "email": "newteacher@example.com",
            "phone_number": "+256700000103",
            "password": "Teacher-Temporary-Password-2026!",
            "first_name": "New",
            "last_name": "Teacher",
        }, format="json")
        self.assertEqual(response.status_code, 201)
        teacher = User.objects.get(email="newteacher@example.com")
        self.assertEqual(teacher.role, User.Role.LECTURER)
        self.assertTrue(hasattr(teacher, "lecturer_profile"))

    def test_admin_can_promote_student_to_teacher(self):
        response = self.client.post("/api/v1/auth/admin/manage/", {
            "action": "promote_student_to_teacher",
            "user_id": str(self.student.id),
        }, format="json")
        self.assertEqual(response.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.role, User.Role.LECTURER)
        self.assertTrue(hasattr(self.student, "lecturer_profile"))

    def test_non_admin_cannot_create_teacher(self):
        self.client.force_authenticate(self.student)
        response = self.client.post("/api/v1/auth/admin/manage/", {
            "action": "create_teacher",
            "email": "blockedteacher@example.com",
            "phone_number": "+256700000104",
            "password": "Teacher-Temporary-Password-2026!",
        }, format="json")
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(email="blockedteacher@example.com").exists())

    def test_duplicate_teacher_email_is_rejected(self):
        response = self.client.post("/api/v1/auth/admin/manage/", {
            "action": "create_teacher",
            "email": self.student.email,
            "phone_number": "+256700000105",
            "password": "Teacher-Temporary-Password-2026!",
        }, format="json")
        self.assertEqual(response.status_code, 400)

    def test_admin_can_delete_student_account(self):
        response = self.client.post("/api/v1/auth/admin/manage/", {
            "action": "delete_account",
            "user_id": str(self.student.id),
        }, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["removed"])
        self.assertFalse(User.objects.filter(pk=self.student.pk).exists())

    def test_admin_cannot_delete_own_account(self):
        response = self.client.post("/api/v1/auth/admin/manage/", {
            "action": "delete_account",
            "user_id": str(self.admin.id),
        }, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.admin.pk).exists())

    def test_admin_can_purge_student_with_payment_history(self):
        from apps.payments.models import Payment
        Payment.objects.create(
            user=self.student,
            phone_number="+256700000102",
            amount=50000,
            plan_months=1,
        )
        response = self.client.post("/api/v1/auth/admin/manage/", {
            "action": "delete_account",
            "user_id": str(self.student.id),
        }, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["removed"])
        self.student.refresh_from_db()
        self.assertFalse(self.student.is_active)

        response = self.client.post("/api/v1/auth/admin/manage/", {
            "action": "delete_account",
            "user_id": str(self.student.id),
            "purge": True,
        }, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["removed"])
        self.assertFalse(User.objects.filter(pk=self.student.pk).exists())
        self.assertFalse(Payment.objects.filter(user_id=self.student.pk).exists())

