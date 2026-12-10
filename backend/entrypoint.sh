#!/bin/sh
set -eu

echo "Collecting Django static assets..."
python manage.py collectstatic --noinput

echo "Preparing Django database schema..."
python manage.py makemigrations --noinput
python manage.py migrate --run-syncdb --noinput
python manage.py ensure_classroom_message_table
python manage.py ensure_lesson_recording_table
echo "Database migrations completed."

python manage.py seed_science_hub_orientation || echo "seed_science_hub_orientation not present; skipped"

exec "$@"
