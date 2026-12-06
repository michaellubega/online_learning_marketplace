# LiveLearn implementation plan

This document distinguishes current product behavior from work that still requires validation. A committed change or successful APK build is not, by itself, proof of production readiness.

## Current product baseline

- LiveLearn web platform with Django backend and Next.js frontend.
- Android companion app with native screen-capture integration.
- LiveKit-powered live classroom.
- Administrator-managed teacher accounts and role privileges.
- Manual subscription payment instructions and administrator-approved access.
- Core science subjects: Mathematics, Biology, Chemistry and Physics.

## Classroom behavior to preserve

- Teacher camera and microphone are available to the teacher.
- Students cannot publish camera.
- Student microphone and screen sharing require teacher invitation.
- Android screen sharing also requires the system MediaProjection consent prompt.
- Only students can raise hands; the teacher sees the raised-hand indicator on the matching participant card.
- Teacher can disable/re-enable chat; reactions remain independently available.
- Teacher can end a lesson early.
- Mobile classroom should follow the web classroom layout; teacher feed fills the stage and shared content remains fitted.

## Remaining validation and hardening

1. Run two-device teacher/student acceptance tests for every permission transition.
2. Verify invitation and revocation are enforced by the backend, not just client controls.
3. Verify raised-hand state reaches the teacher participant list promptly and clears when lowered.
4. Verify chat enable/disable and reaction delivery under reconnect conditions.
5. Verify early lesson termination closes the LiveKit room and disconnects all participants.
6. Test camera-stage cover behavior and screen-share contain behavior across phone/tablet aspect ratios.
7. Test Android MediaProjection cancellation, approval, rotation and app background/foreground behavior.
8. Resolve outstanding general CI failures and keep backend, frontend and Android results separately reported.
9. Perform security, load, monitoring, backup and production-readiness reviews.

## Release process

- Commit changes to the intended branch.
- Confirm the Android release workflow uses the exact intended commit.
- Confirm the release workflow succeeds and signature verification passes.
- Test the resulting APK on physical devices with teacher and student accounts.
- Check the separate general CI workflow; do not infer its result from the Android build.
- Verify the deployed web/API services independently before announcing a live deployment.