import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

class Command(BaseCommand):
    help = "Provision the initial Science Hub administrator, lecturer and student test accounts from environment variables."

    def handle(self, *args, **options):
        password = os.environ.get("SCIENCE_HUB_TEST_PASSWORD")
        if not password:
            raise CommandError("SCIENCE_HUB_TEST_PASSWORD is required.")
        User = get_user_model()
        accounts = [
            ("SCIENCE_HUB_ADMIN_EMAIL", User.Role.ADMIN, "+999000000001", True, True),
            ("SCIENCE_HUB_LECTURER_EMAIL", User.Role.LECTURER, "+999000000002", False, False),
            ("SCIENCE_HUB_STUDENT_EMAIL", User.Role.STUDENT, "+999000000003", False, False),
        ]
        for env_key, role, phone, is_staff, is_superuser in accounts:
            email = os.environ.get(env_key, "").strip().lower()
            if not email:
                raise CommandError(f"{env_key} is required.")
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "username": email,
                    "phone_number": phone,
                    "role": role,
                    "is_staff": is_staff,
                    "is_superuser": is_superuser,
                },
            )
            user.username = email
            user.role = role
            user.phone_number = phone
            user.is_active = True
            user.is_staff = is_staff
            user.is_superuser = is_superuser
            user.set_password(password)
            user.save()
            self.stdout.write(self.style.SUCCESS(
                f"{'Created' if created else 'Updated'} {role} account: {email}"
            ))
