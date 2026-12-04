# Online Learning Marketplace

Uganda-first live online learning platform. The high-school product is built around scheduled live lessons taught by one assigned, verified teacher per subject.

## Product baseline
- High-school levels: lower secondary S1-S4 and upper secondary S5-S6
- Subjects include Mathematics, Biology, Chemistry, Physics and the wider secondary curriculum
- One active assigned teacher per subject; teachers set and manage lesson timetables
- Students enrol in a subject/class and join scheduled live lessons
- Zoom Meeting SDK embedded inside the platform; students should not be redirected to the Zoom app
- Zoom meetings are created automatically when teachers schedule lessons
- Meeting access is issued only after backend enrolment/entitlement and time-window checks
- 10% platform commission
- Manual lecturer verification and payout approval
- MTN MoMo and Airtel Money planned
- Optional lecturer-controlled recordings
- UGX as the initial currency
- Responsive web first; Flutter mobile app later

## High-school live classroom workflow

1. An administrator manually verifies each lecturer and assigns one teacher to each subject and eligible school level.
2. The teacher schedules a lesson by choosing the subject, level, topic, date/time and duration.
3. The backend creates the Zoom meeting and stores its private meeting reference.
4. Enrolled students see the lesson in their dashboard and timetable.
5. At the permitted time, students click **Join Live Class** and the meeting opens embedded in the marketplace website.
6. The teacher joins the same embedded classroom with host permissions.
7. Attendance and lesson status are recorded. Recordings are optional and off by default.

See [High-school live classroom specification](docs/HIGH_SCHOOL_LIVE_CLASSROOM.md) for the data model, API contract, Zoom security model and acceptance tests.

## Existing foundation
- Django REST Framework backend
- Custom UUID user model
- Student registration, JWT login/refresh and current-user API
- PostgreSQL configuration
- Next.js + React + TypeScript frontend starter
- Docker Compose development environment
- Lecturer application and manual approval workflow

The live classroom specification is approved, but the live lesson models, Zoom integration, timetable, enrolment and payment gates still need implementation. Do not treat the current site as a production-ready teaching platform.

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

## Zoom integration requirements
- Use a Zoom Meeting SDK General app for in-platform joining and a Server-to-Server OAuth app for backend meeting management.
- Keep all Zoom secrets in backend environment variables; never expose them to the frontend.
- Add the production website origin to Zoom's allowed domains.
- A user must pass enrolment, entitlement, role and lesson-time checks before the backend issues a short-lived SDK signature.
- Do not expose ordinary Zoom join/start URLs to students.
- Confirm Zoom plan limits and SDK feature support before launch.

## Security requirements before production
- Never commit `.env` or real provider credentials.
- Configure HTTPS, secure cookies, CSRF, CORS and production secrets.
- Verify payments server-to-server; browser redirects are not proof of payment.
- Make payment and Zoom webhooks idempotent and verify provider signatures.
- Keep private meeting details out of public API responses.
- Use an immutable balanced double-entry ledger for money movements.
- Add monitoring, backups, rate limits and security tests before launch.
