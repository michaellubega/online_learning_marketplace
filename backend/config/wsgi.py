import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

from django.core.management import call_command
from django.db import connection
from django.core.wsgi import get_wsgi_application

# Render's configured Docker command launches Gunicorn directly, bypassing
# backend/entrypoint.sh. Initialise the schema here so every deployment gets
# the database ready before the API starts serving requests.
def initialise_database():
    lock_acquired = False
    try:
        if connection.vendor == "postgresql":
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_lock(918273645)")
            lock_acquired = True

        call_command("migrate", run_syncdb=True, interactive=False, verbosity=1)
        call_command("seed_science_hub_orientation", verbosity=1)
    finally:
        if lock_acquired:
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_unlock(918273645)")

application = get_wsgi_application()
initialise_database()
