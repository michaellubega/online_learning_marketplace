from django.core.management.base import BaseCommand
from django.db import connection

from apps.classrooms.models import ClassroomHandRaise, ClassroomMessage, LiveLesson, LessonRecording


class Command(BaseCommand):
    help = "Create classroom messaging tables when upgrading a database with the legacy initial migration."

    def handle(self, *args, **options):
        models = (ClassroomMessage, ClassroomHandRaise, LessonRecording)
        with connection.cursor() as cursor:
            existing_tables = set(connection.introspection.table_names(cursor))

        created = []
        for model in models:
            table_name = model._meta.db_table
            if table_name in existing_tables:
                continue
            # The classroom app's original initial migration may already be
            # marked applied in databases created before these models existed.
            with connection.schema_editor() as schema_editor:
                schema_editor.create_model(model)
            existing_tables.add(table_name)
            created.append(table_name)

        # Existing installations may have the original LiveLesson table but no
        # columns for newly introduced topic metadata. Add only missing columns.
        lesson_table = LiveLesson._meta.db_table
        with connection.cursor() as cursor:
            columns = {c.name for c in connection.introspection.get_table_description(cursor, lesson_table)}
        for field_name in ("topic", "subtopic"):
            field = LiveLesson._meta.get_field(field_name)
            if field.column not in columns:
                with connection.schema_editor() as schema_editor:
                    schema_editor.add_field(LiveLesson, field)
                columns.add(field.column)
                created.append(f"{lesson_table}.{field.column}")

        if created:
            self.stdout.write(self.style.SUCCESS("Created classroom tables: " + ", ".join(created)))
        else:
            self.stdout.write(self.style.SUCCESS("Classroom messaging tables are ready."))
