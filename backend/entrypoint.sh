#!/bin/sh
set -eu
python manage.py makemigrations accounts lecturers classrooms --noinput
python manage.py migrate --noinput
python manage.py seed_science_hub_orientation
exec "$@"
