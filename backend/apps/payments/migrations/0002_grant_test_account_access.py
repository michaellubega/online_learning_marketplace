from django.conf import settings
from django.db import migrations


TEST_TEACHER_EMAIL = "michaeldieve@gmail.com"
TEST_STUDENT_EMAIL = "michaeldieve1@gmail.com"


def grant_test_access(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    StudentAccess = apps.get_model("payments", "StudentAccess")

    # Keep the designated test lecturer as a lecturer, without granting staff/admin rights.
    User.objects.filter(email__iexact=TEST_TEACHER_EMAIL).update(role="lecturer")

    # Grant VIP only if the designated test student account already exists.
    student = User.objects.filter(email__iexact=TEST_STUDENT_EMAIL, role="student").first()
    if student:
        StudentAccess.objects.update_or_create(
            user_id=student.pk,
            defaults={"is_vip": True},
        )


def reverse_test_access(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    StudentAccess = apps.get_model("payments", "StudentAccess")
    student = User.objects.filter(email__iexact=TEST_STUDENT_EMAIL).first()
    if student:
        StudentAccess.objects.filter(user_id=student.pk).update(is_vip=False)


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("payments", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(grant_test_access, reverse_test_access),
    ]
