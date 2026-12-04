from datetime import datetime
from zoneinfo import ZoneInfo
from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.classrooms.models import Subject, LiveLesson

class Command(BaseCommand):
    help = "Create the public free Science Hub orientation lesson for 4 December 2026."
    def handle(self, *args, **options):
        subject, _ = Subject.objects.get_or_create(
            code="science-hub-orientation",
            defaults={"name":"Science Hub Orientation", "level":Subject.Level.BOTH, "description":"A free public introduction to The Science Hub online classes."},
        )
        start = timezone.make_aware(datetime(2026, 12, 4, 14, 30), ZoneInfo("Africa/Kampala"))
        lesson, created = LiveLesson.objects.get_or_create(
            title="The Science Hub — Free Orientation Meeting",
            starts_at=start,
            defaults={
                "subject":subject,
                "teacher":None,
                "description":"Meet the tutors, understand the class structure and weekly timetable, discover learning resources, and ask questions. Open to everyone at no cost.",
                "duration_minutes":60,
                "is_public":True,
                "is_free":True,
            },
        )
        if not lesson.is_public or not lesson.is_free:
            lesson.is_public=True
            lesson.is_free=True
            lesson.save(update_fields=("is_public","is_free"))
        self.stdout.write(self.style.SUCCESS(f"Science Hub orientation {'created' if created else 'already exists'}: {lesson.pk}"))
