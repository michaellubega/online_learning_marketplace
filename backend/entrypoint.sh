#!/bin/sh
set -eu
# The initial project apps did not yet contain checked-in migrations.
# Generate their initial migrations before applying them to the database.
python manage.py makemigrations accounts lecturers classrooms --noinput
python manage.py migrate --noinput
exec "$@"
