from django.core.management.base import BaseCommand
from django.db import connection

from apps.classrooms.models import ClassroomMessage


class Command(BaseCommand):
    help = "Create the classroom message table when upgrading a database with the legacy initial migration."

    def handle(self, *args, **options):
        table_name = ClassroomMessage._meta.db_table
        with connection.cursor() as cursor:
            existing_tables = connection.introspection.table_names(cursor)

        if table_name in existing_tables:
            self.stdout.write(self.style.SUCCESS("Classroom message table is ready."))
            return

        # The classroom app's original initial migration may already be marked
        # applied in databases created before ClassroomMessage existed.
        with connection.schema_editor() as schema_editor:
            schema_editor.create_model(ClassroomMessage)

        self.stdout.write(self.style.SUCCESS("Created the classroom message table."))
