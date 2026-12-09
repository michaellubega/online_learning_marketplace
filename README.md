# LiveLearn

LiveLearn is an Uganda-focused online learning platform for live secondary-school science lessons. The current teaching experience is delivered through the LiveLearn web app and its Android companion app.

Website: https://learn.orion13.us/

## Current product

- Core subjects: Mathematics, Biology, Chemistry and Physics.
- Account roles include students, teachers and administrators. Teachers are added and managed by administrators; public registration must not grant privileged roles.
- Teachers can host live lessons in the platform using LiveKit.
- Lessons can be open or restricted to eligible subscribers/VIP students, according to the configured lesson access rules.
- Subscription instructions currently support manual payment and administrator-approved access; do not assume an automated payment gateway is enabled.
- UGX subscription options: UGX 50,000 for one month and UGX 100,000 for two months.
- The Android app provides a mobile classroom experience aligned with the web classroom.

## Live classroom permissions

| Capability | Teacher | Student |
|---|---|---|
| Camera | Available | Not available |
| Microphone | Available | Only after teacher invitation |
| Screen sharing | Available | Only after teacher invitation |
| Raise hand | Not available | Available |
| Chat | Available, subject to classroom chat setting | Available, subject to classroom chat setting |
| Reactions | Available | Available |
| End lesson early | Teacher/authorized host | Not available |

A student's raised-hand state is shown on that student's participant card in the teacher's participant list. Teachers can enable or disable classroom conversations. When a teacher ends a lesson, participants should be disconnected and the lesson should be treated as ended.

Students do not receive camera publishing permission. An invitation is required before a student can use microphone or screen sharing. Android screen capture also requires the operating system's screen-capture consent prompt.

## Classroom layout

The web classroom is the reference experience for the Android classroom. The teacher's main video feed should fill the available stage area. Camera video uses a cover-style crop to avoid empty bars; shared screen content should remain fitted so that text and slides are not unintentionally cropped. Student participant cards and classroom controls remain available around the main stage.

## Technology

- Backend: Django and Django REST Framework.
- Database: PostgreSQL.
- Web frontend: Next.js, React and TypeScript.
- Live media: LiveKit Cloud.
- Android: native Android integration for screen capture and LiveKit classroom participation.
- Hosting: Render for the deployed application.

## Local development

1. Install Docker Desktop/Engine with Compose, JDK 17 and the project-required Node.js/Gradle versions.
2. Copy `.env.example` to `.env` and set private development credentials.
3. Start the backend/database services with `docker compose up --build`.
4. Apply migrations with `docker compose exec backend python manage.py migrate`.
5. Start the frontend using the instructions in `frontend/`.
6. Never commit secrets, signing keys, production credentials or real user data.

## Android release

See [Android build and classroom notes](android/README.md). Release APKs are produced by the GitHub Actions workflow. Use the artifact from the workflow run for the exact commit being tested; do not distribute an older APK as though it contains newer classroom changes.

## Documentation

- [Product specification](docs/PRODUCT_SPECIFICATION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Live classroom specification](docs/HIGH_SCHOOL_LIVE_CLASSROOM.md)
- [Implementation status and remaining work](docs/IMPLEMENTATION_PLAN.md)
- [Account deletion operations](docs/ACCOUNT_DELETION.md)

## Operational notes

The classroom and subscription features must be tested with separate teacher and student accounts on real devices. Validate permissions, screen sharing, raised-hand visibility, chat, reactions, lesson termination, network reconnect behavior and Android screen-capture consent before a production rollout. Automated CI status and Android release-build status are separate; a successful APK build does not mean every backend/frontend test has passed.
