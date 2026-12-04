# Implementation Plan

1. Foundation: Django, custom user, PostgreSQL, API schema, Docker and tests.
2. Identity: lecturer profiles, manual verification, organizations and memberships.
3. Marketplace: categories, courses, sessions, search and publishing.
4. Commerce: orders, MTN/Airtel provider adapters, webhook idempotency and reconciliation.
5. Entitlements: course/session access, Zoom/Meet join authorization and recordings.
6. Finance: commission snapshots, double-entry ledger, manual payout requests and refunds.
7. Frontend: student, lecturer, institution and administrator portals.
8. Production: security review, load testing, monitoring, backups and pilot launch.

## Milestone 1 acceptance
- Registration creates student accounts only.
- Privileged roles cannot be self-assigned.
- JWT login and refresh endpoints work.
- Authenticated current-user endpoint works.
- PostgreSQL is configured.
- API schema is available.
