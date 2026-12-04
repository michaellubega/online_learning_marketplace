# Implementation Plan

1. Foundation: Django, custom user, PostgreSQL, API schema, Docker and tests.
2. Lecturer onboarding: profile applications, private verification documents, staff-only review, approval/rejection and lecturer profiles. (Backend API implemented; runtime tests pending.)
3. Organizations: institution profiles, staff memberships and institution-level permissions.
4. Marketplace: categories, courses, sessions, search and publishing.
5. Commerce: orders, MTN/Airtel provider adapters, webhook idempotency and reconciliation.
6. Entitlements: course/session access, Zoom/Meet join authorization and recordings.
7. Finance: commission snapshots, double-entry ledger, manual payout requests and refunds.
8. Frontend: student, lecturer, institution and administrator portals.
9. Production: security review, load testing, monitoring, backups and pilot launch.

## Milestone 1 acceptance
- Registration creates student accounts only.
- Privileged roles cannot be self-assigned.
- JWT login and refresh endpoints work.
- Authenticated current-user endpoint works.
- PostgreSQL is configured.
- API schema is available.
