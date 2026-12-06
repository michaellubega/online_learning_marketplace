from django.core.management.base import BaseCommand
from django.db import connection

from apps.classrooms.models import ClassroomHandRaise, ClassroomMessage


class Command(BaseCommand):
    help = "Create classroom messaging tables when upgrading a database with the legacy initial migration."

    def handle(self, *args, **options):
        models = (ClassroomMessage, ClassroomHandRaise)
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

        if created:
            self.stdout.write(self.style.SUCCESS("Created classroom tables: " + ", ".join(created)))
        else:
            self.stdout.write(self.style.SUCCESS("Classroom messaging tables are ready."))
