# Architecture

## Current stack

- Django and Django REST Framework backend.
- PostgreSQL data store.
- Next.js, React and TypeScript web frontend.
- Android companion app for mobile classroom participation and native screen capture.
- LiveKit Cloud for real-time audio/video/data transport.
- Render hosting for deployed services.

The application is a modular backend with a web client and an Android client. LiveKit carries real-time media; application authorization, lesson state and user roles remain controlled by the backend.

## Core domains

- Accounts and role-based access.
- Subject catalogue and teacher assignments.
- Lessons, classroom sessions and attendance.
- Subscriptions and administrator-approved access.
- Classroom messages, participation permissions and moderation.
- Administrative management of teachers, students and privileges.

## Classroom authorization model

The backend must authorize every sensitive classroom operation. The frontend must not be trusted to decide a user's role, room identity, lesson access or publishing permissions.

| Capability | Teacher | Student |
|---|---|---|
| Camera publishing | Allowed | Denied |
| Microphone publishing | Allowed | Only after teacher invitation |
| Screen-share publishing | Allowed | Only after teacher invitation |
| Raise hand | Not applicable | Allowed |
| Chat | Allowed unless disabled by host | Allowed unless disabled by host |
| Reactions | Allowed | Allowed |
| End lesson | Authorized teacher/host | Denied |

Student invitation state must gate both microphone and screen-share publishing. Android screen capture additionally requires explicit operating-system consent. Student camera publishing must remain unavailable regardless of invitation state.

The teacher participant list should show a raised-hand indicator on the card belonging to the student who raised their hand. Teachers do not raise hands.

## Media layout

The web classroom is the visual reference for the Android classroom. The teacher's camera feed fills the primary stage using cover behavior. Screen-share content uses a fit behavior to preserve the full shared frame. Participant cards and controls are separate from the primary stage.

## Security and reliability

- Keep LiveKit API credentials on the backend only.
- Issue short-lived, room-scoped participant tokens after checking identity, role, lesson state and entitlement.
- Apply publishing permissions server-side, not only through client UI.
- Validate teacher invitation and revocation actions on the server.
- Treat Android MediaProjection consent as a required device-level permission.
- Audit lesson termination and permission changes.
- Handle participant disconnects, room closure, reconnects and provider errors.
- Never commit environment files, private signing keys or production secrets.

## Deployment and validation

Web/API deployment status, Android release build status and general CI status are independent. A successful Android artifact is not proof that backend/frontend tests passed. Record and verify each result separately.