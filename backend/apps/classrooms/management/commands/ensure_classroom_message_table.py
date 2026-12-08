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

        # Existing databases may have the legacy LiveLesson table even when
        # Django considers the app migrated. Add topic fields idempotently.
        # PostgreSQL's IF NOT EXISTS also makes this safe across repeated deploys.
        lesson_table = LiveLesson._meta.db_table
        if connection.vendor == "postgresql":
            quote = connection.ops.quote_name
            with connection.cursor() as cursor:
                for field_name in ("topic", "subtopic"):
                    field = LiveLesson._meta.get_field(field_name)
                    column_type = field.db_type(connection)
                    cursor.execute(
                        f"ALTER TABLE {quote(lesson_table)} "
                        f"ADD COLUMN IF NOT EXISTS {quote(field.column)} {column_type} NOT NULL DEFAULT ''"
                    )
                    cursor.execute(
                        f"ALTER TABLE {quote(lesson_table)} "
                        f"ALTER COLUMN {quote(field.column)} DROP DEFAULT"
                    )
                    created.append(f"{lesson_table}.{field.column} (verified)")
        else:
            with connection.cursor() as cursor:
                columns = {column.name for column in connection.introspection.get_table_description(cursor, lesson_table)}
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
