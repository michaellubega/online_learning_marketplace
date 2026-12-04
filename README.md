# Online Learning Marketplace

Uganda-first multi-lecturer marketplace for live online education.

## Product baseline
- 10% platform commission
- Manual lecturer verification and payout approval
- MTN MoMo and Airtel Money planned
- Zoom and Google Meet planned
- Individual sessions, full courses and subscriptions planned
- Optional lecturer-controlled recordings
- UGX as the initial currency
- Responsive web first; Flutter mobile app later

## Milestone 1 foundation
- Django REST Framework backend
- Custom UUID user model
- Student registration, JWT login/refresh and current-user API
- PostgreSQL configuration
- Next.js + React + TypeScript frontend starter
- Docker Compose development environment
- Product, architecture and implementation documentation

Marketplace catalogue, lecturer onboarding workflow, payment gateway integrations, meeting authorization and finance ledger are future milestones. This repository is not production-ready yet.

## Run locally with Docker
1. Install Docker Desktop or Docker Engine with Compose.
2. Copy `.env.example` to `.env`.
3. Replace `DJANGO_SECRET_KEY` and `POSTGRES_PASSWORD` with strong private values.
4. Start services: `docker compose up --build`.
5. Generate the initial custom-user migration: `docker compose exec backend python manage.py makemigrations accounts`.
6. Apply migrations: `docker compose exec backend python manage.py migrate`.
7. Create an administrator: `docker compose exec backend python manage.py createsuperuser`.

Frontend: http://localhost:3000  
Backend: http://localhost:8000  
Swagger API docs: http://localhost:8000/api/schema/swagger-ui/  
Django admin: http://localhost:8000/admin/

## Initial API
- `POST /api/v1/auth/register/`
- `POST /api/v1/auth/token/`
- `POST /api/v1/auth/token/refresh/`
- `GET /api/v1/auth/me/`

Public registration creates student accounts only. A user cannot assign themselves lecturer, finance or administrator privileges.

## Security requirements before production
- Never commit `.env` or real provider credentials.
- Configure HTTPS, secure cookies, CSRF, CORS and production secrets.
- Verify payments server-to-server; browser redirects are not proof of payment.
- Make payment webhooks idempotent and reconcile provider references and amounts.
- Return private meeting links only after backend entitlement checks.
- Use an immutable balanced double-entry ledger for money movements.
- Add monitoring, backups, rate limits and security tests before launch.
