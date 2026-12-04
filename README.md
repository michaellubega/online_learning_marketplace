# Online Learning Marketplace

Uganda-first live online learning platform. The high-school product is built around scheduled live lessons taught by one assigned, verified teacher per subject.

## Product baseline
- High-school levels: lower secondary S1-S4 and upper secondary S5-S6
- Subjects include Mathematics, Biology, Chemistry, Physics and the wider secondary curriculum
- One active assigned teacher per subject; teachers set and manage lesson timetables
- Students enrol in a subject/class and join scheduled live lessons
- LiveKit Cloud hosted video infrastructure; no video servers are hosted by this project
- Live classroom is embedded inside the marketplace website
- 10% platform commission
- Manual lecturer verification and payout approval
- MTN MoMo and Airtel Money planned
- Optional lecturer-controlled recordings, subject to provider pricing
- UGX as the initial currency
- Responsive web first; Flutter mobile app later

## High-school live classroom workflow

1. An administrator manually verifies each lecturer and assigns one teacher to each subject and eligible school level.
2. The teacher schedules a lesson by choosing the subject, level, topic, date/time and duration.
3. The backend creates a LiveKit Cloud room automatically.
4. Enrolled students see the lesson in their dashboard and timetable.
5. At the permitted time, students click **Join Live Class** and the classroom opens embedded in the marketplace website.
6. The teacher joins the same embedded classroom with moderator permissions.
7. Attendance and lesson status are recorded. Recordings are off until separately approved.

See [High-school live classroom specification](docs/HIGH_SCHOOL_LIVE_CLASSROOM.md) for the data model, API contract, LiveKit token security model and acceptance tests.

## Hosted provider and free-tier limits

The initial provider is LiveKit Cloud Build (free). LiveKit hosts the media infrastructure; Django creates rooms and issues short-lived participant tokens. The current published free allowance is 5,000 WebRTC participant minutes, 50 GB downstream transfer and up to 100 concurrent participants. The free allowance is a hard cap, not unlimited service. It is suitable for development and a small pilot, not unlimited school teaching. Confirm current quotas before launch.

## Existing foundation
- Django REST Framework backend
- Custom UUID user model
- Student registration, JWT login/refresh and current-user API
- PostgreSQL configuration
- Next.js + React + TypeScript frontend starter
- Docker Compose development environment
- Lecturer application and manual approval workflow

The live classroom specification is approved, but the live lesson models, LiveKit integration, timetable, enrolment and payment gates still need implementation. Do not treat the current site as a production-ready teaching platform.

## Run locally with Docker
1. Install Docker Desktop or Docker Engine with Compose.
2. Copy `.env.example` to `.env`.
3. Replace `DJANGO_SECRET_KEY` and `POSTGRES_PASSWORD` with strong private values.
4. Start services: `docker compose up --build`.
5. Generate initial migrations: `docker compose exec backend python manage.py makemigrations accounts lecturers`.
6. Apply migrations: `docker compose exec backend python manage.py migrate`.
7. Create an administrator: `docker compose exec backend python manage.py createsuperuser`.

Frontend: http://localhost:3000  
Backend: http://localhost:8000  
Swagger API docs: http://localhost:8000/api/schema/swagger-ui/  
Django admin: http://localhost:8000/admin/

## Lecturer onboarding API
- `POST /api/v1/lecturers/applications/me/` — submit an application as multipart form data.
- `GET /api/v1/lecturers/applications/me/` — view your application status.
- `GET /api/v1/lecturers/applications/` — staff-only application queue.
- `POST /api/v1/lecturers/applications/{application_id}/review/` — staff-only approval or rejection.
- `GET /api/v1/lecturers/applications/{application_id}/document/` — staff-only private document download.
- `GET /api/v1/lecturers/profile/me/` — retrieve the approved lecturer profile.

Required application fields: `first_name`, `last_name`, `headline`, `biography`, `expertise`, `highest_qualification`, `years_experience`, `document_type` and `verification_document`. Documents must be PDF/JPG/PNG and no larger than 5 MB. Rejected applicants may correct and resubmit. The account remains a student until staff approval.

## Initial API
- `POST /api/v1/auth/register/`
- `POST /api/v1/auth/token/`
- `POST /api/v1/auth/token/refresh/`
- `GET /api/v1/auth/me/`

Public registration creates student accounts only. A user cannot assign themselves lecturer, finance or administrator privileges.

## LiveKit integration requirements
- Create a LiveKit Cloud project and configure its server URL, API key and API secret as backend-only environment variables.
- Use the LiveKit server SDK from Django to create rooms and issue short-lived participant tokens.
- Use LiveKit's web SDK/React components in the Next.js classroom page.
- Keep the LiveKit API secret out of frontend bundles and public environment variables.
- A user must pass enrolment, entitlement, role and lesson-time checks before Django issues a room token.
- Do not expose long-lived provider credentials to students.
- Confirm current free-tier quotas before launch.

## Security requirements before production
- Never commit `.env` or real provider credentials.
- Configure HTTPS, secure cookies, CSRF, CORS and production secrets.
- Verify payments server-to-server; browser redirects are not proof of payment.
- Make payment and LiveKit webhooks idempotent and verify provider signatures.
- Keep private meeting details out of public API responses.
- Use an immutable balanced double-entry ledger for money movements.
- Add monitoring, backups, rate limits and security tests before launch.
