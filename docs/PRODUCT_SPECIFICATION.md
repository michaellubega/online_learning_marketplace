# LiveLearn Product Specification

## Product overview

LiveLearn is an Uganda-focused platform for live online secondary-school learning. The initial core subjects are Mathematics, Biology, Chemistry and Physics. Students attend lessons through the web platform or Android companion app.

## Roles

- **Student:** discovers and joins eligible lessons, participates in class and manages their profile.
- **Teacher:** hosts lessons and manages classroom participation.
- **Administrator:** creates/manages teacher accounts, manages roles and profiles, and grants or manages VIP/subscription access.

Teacher accounts are managed by administrators. Public registration must not allow users to self-assign teacher or administrator privileges.

## Lessons and access

A teacher can host a live lesson through the platform. Lesson access may be open or restricted to students with the required subscription/VIP entitlement. The backend must enforce access rules before admitting a participant or issuing media credentials.

Teachers can end their live lesson before its scheduled end. Ending a lesson closes the room and disconnects participants.

## Subscription

Current communicated options:
- UGX 50,000 for one month.
- UGX 100,000 for two months.

Manual payment instructions and administrator-approved access are used while automated payment processing is disabled. Do not advertise an active automated payment gateway unless it has been explicitly re-enabled and tested.

## Classroom permissions

| Feature | Teacher | Student |
|---|---|---|
| Camera | Enabled | Not permitted |
| Microphone | Enabled | After teacher invitation |
| Screen sharing | Enabled | After teacher invitation |
| Raise hand | Not available | Enabled |
| Chat | Enabled unless teacher disables conversations | Enabled unless teacher disables conversations |
| Reactions | Enabled | Enabled |
| End lesson | Authorized teacher | Not permitted |

Student microphone and screen-share access are invitation-gated. On Android, screen sharing additionally requires the operating system's screen-capture consent. Student camera access is never granted, including after invitation.

The raised-hand indicator must appear on the relevant student card in the teacher's participant list. Teachers do not raise hands. Teachers can disable and re-enable classroom chat. Reactions are independent of the chat toggle.

## User experience

The web classroom is the visual reference for Android. The main teacher camera feed fills the available stage area. Shared screen content is fitted to preserve the complete shared image. Participant cards and controls remain accessible on mobile.

## Technical and security requirements

- Django backend, Next.js web client, Android companion app and LiveKit media infrastructure.
- Backend authorization for roles, lesson access and publishing permissions.
- Short-lived LiveKit credentials; provider secrets remain server-side.
- No student camera publishing.
- Invitation state required for student microphone and screen-share publishing.
- Native Android screen-capture consent required.
- Audit teacher permission changes and early lesson termination.
- Protect user data and never commit production secrets or signing credentials.

## Release quality

A successful signed Android APK build and successful general CI are separate checks. Each release must be tied to an exact source commit, signature-verified and tested on physical devices with both teacher and student accounts.