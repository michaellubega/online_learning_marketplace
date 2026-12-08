from django.core.management.base import BaseCommand

from apps.classrooms.views import _complete_expired_lessons


class Command(BaseCommand):
    help = "Stop expired LiveLearn classrooms and their active recordings."

    def handle(self, *args, **options):
        _complete_expired_lessons()
        self.stdout.write(self.style.SUCCESS("Expired lesson cleanup completed."))
