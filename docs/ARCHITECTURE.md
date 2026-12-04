# Architecture

## Approach
Django modular monolith + Django REST Framework + PostgreSQL + Next.js/React/TypeScript. Redis/Celery will be introduced for asynchronous jobs.

## Planned Django apps
accounts, organizations, lecturers, catalog, courses, sessions, meetings, orders, payments, enrollments, subscriptions, attendance, finance and notifications.

## Design rules
- Custom user model from the first migration.
- UUID identifiers for public-facing entities.
- Decimal fields for money.
- Snapshot price and commission on each order item.
- Idempotent payment webhooks and entitlement activation.
- Backend authorization for all meeting and recording access.
- Immutable double-entry financial ledger.
- Manual payout approval and reconciliation.
- Store timestamps in UTC; display Africa/Kampala time by default.


## Lecturer onboarding
Student accounts submit a lecturer application with profile details and a private verification document. The application remains pending until staff review. Approval creates a lecturer profile and changes the account role inside a database transaction. Rejection leaves the account as a student and allows corrected resubmission. Uploaded verification documents are stored outside the public media directory; never expose their storage paths in public API responses.
