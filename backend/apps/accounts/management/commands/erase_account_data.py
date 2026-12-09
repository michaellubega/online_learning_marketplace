from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from apps.accounts.deletion import erase_account_personal_data


class Command(BaseCommand):
    help = "Erase or anonymize personal data after a verified account deletion request."

    def add_arguments(self, parser):
        parser.add_argument("--user-id", required=True, help="LiveLearn account UUID")
        parser.add_argument(
            "--legal-hold-cleared",
            action="store_true",
            required=True,
            help="Confirm that no law-enforcement, legal, safety, or fraud hold applies.",
        )

    def handle(self, *args, **options):
        User = get_user_model()
        try:
            user = User.objects.get(pk=options["user_id"])
        except (User.DoesNotExist, ValueError) as exc:
            raise CommandError("LiveLearn account not found.") from exc

        self.stdout.write(
            "This will remove profile, classroom, media, and verification data. "
            "A minimal payment ledger may remain anonymized."
        )
        if input("Type DELETE to continue: ").strip() != "DELETE":
            self.stdout.write(self.style.WARNING("Deletion cancelled."))
            return

        try:
            erase_account_personal_data(user)
        except Exception as exc:
            raise CommandError(str(exc)) from exc
        self.stdout.write(self.style.SUCCESS("Account data erased or anonymized."))
