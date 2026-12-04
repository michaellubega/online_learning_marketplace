#!/bin/sh
set -eu

echo "Collecting Django static assets..."
python manage.py collectstatic --noinput

echo "Preparing Django database schema..."
python manage.py makemigrations --noinput
python manage.py migrate --run-syncdb --noinput
echo "Database migrations completed."

python manage.py seed_science_hub_orientation

exec "$@"
