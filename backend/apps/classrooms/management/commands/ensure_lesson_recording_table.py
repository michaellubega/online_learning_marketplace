from django.core.management.base import BaseCommand, CommandError
from django.db import connection

from apps.classrooms.models import LessonRecording


class Command(BaseCommand):
    help = "Ensure the LessonRecording table exists even when legacy migration history marks the initial migration as applied."

    def handle(self, *args, **options):
        table_name = LessonRecording._meta.db_table
        with connection.cursor() as cursor:
            existing = set(connection.introspection.table_names(cursor))

        if table_name not in existing:
            self.stdout.write(f"Creating missing database table: {table_name}")
            with connection.schema_editor() as schema_editor:
                schema_editor.create_model(LessonRecording)

        with connection.cursor() as cursor:
            verified = table_name in connection.introspection.table_names(cursor)

        if not verified:
            raise CommandError(f"Database table {table_name} is still missing after repair.")

        self.stdout.write(self.style.SUCCESS(f"Recording database table is ready: {table_name}"))
