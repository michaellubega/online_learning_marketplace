# LiveLearn live classroom specification

Status: current product behavior and implementation requirements. Confirm deployment and device behavior before treating any item as production-verified.

## Product model

LiveLearn provides live online lessons for secondary-school students. Initial core subjects are Mathematics, Biology, Chemistry and Physics. Teachers are added and managed by administrators; students must not be able to grant themselves teacher or administrator privileges.

Lessons may be open to all eligible students or restricted to students with the required subscription/VIP entitlement. The backend decides whether a participant may join.

## Roles and classroom permissions

| Capability | Teacher | Student |
|---|---|---|
| Camera | Yes | No |
| Microphone | Yes | Only after teacher invitation |
| Screen sharing | Yes | Only after teacher invitation |
| Raise hand | No | Yes |
| Chat | Yes, unless disabled by teacher | Yes, unless disabled by teacher |
| Reactions | Yes | Yes |
| End lesson early | Yes, for an authorized hosted lesson | No |

### Student participation invitation

A student starts with microphone and screen-sharing publishing disabled. The teacher may invite that student to participate. Once invited:
- The student may request/enable microphone access, subject to browser/device permission.
- The student may start screen sharing, subject to the platform permission and, on Android, the system MediaProjection consent prompt.
- The student camera remains disabled and must not be enabled by the invitation.
- If the teacher revokes the invitation, the student's microphone and screen-sharing publishing must be stopped or blocked.

The server must enforce the invitation state. Client-side disabled buttons alone are insufficient.

### Raise hand

Only students may raise or lower a hand. When a student raises a hand, the teacher must see a clear hand indicator on that same student's participant card in the participant list. The indicator remains while the hand is raised and clears when the student lowers it. Teachers must not see a raise-hand action for themselves.

### Chat and reactions

The teacher can disable and re-enable classroom conversations. When chat is disabled, students cannot send messages and the interface should clearly communicate that chat is unavailable. Teachers retain the ability to manage the conversation setting. Reactions are a separate interaction and should remain available unless a future product rule explicitly changes this.

## Classroom layout

The web classroom is the reference UI for mobile. The Android classroom should use the same overall information hierarchy, participant cards and control arrangement while retaining native Android screen-capture consent.

- The teacher camera feed is the main stage and fills the available stage area.
- Camera video uses cover/crop behavior to avoid letterboxing.
- Shared-screen content uses contain/fit behavior so slides and text are not cropped.
- Student cards remain visible in the participant area; raised-hand status appears on the corresponding card.
- Teachers have camera, microphone, screen-share, chat, reactions, participant management and end-lesson controls.
- Students have microphone and screen-share controls only after invitation, plus hand raise/lower, chat and reactions. Students have no camera control.

## Lesson lifecycle

Teachers may end a live lesson before its scheduled end. Ending the lesson must close the provider room and transition the lesson to its completed/ended state. Participants should be disconnected and returned to an appropriate platform screen. A student must not be able to end the lesson.

## LiveKit and authorization

LiveKit Cloud provides real-time media transport. The backend owns room creation, token issuance and authorization.

- Keep API keys and secrets on the backend.
- Use short-lived participant tokens scoped to one room and identity.
- Derive role and participant identity from authenticated server-side records.
- Check lesson state and access entitlement before issuing a token.
- Apply student camera denial and invitation-gated microphone/screen-share publishing in server-side permissions.
- Do not trust role, identity, room name or invitation state supplied by the client.
- Handle provider disconnects, room deletion, token expiry and reconnect states.
- Recording remains off unless separately approved with cost, consent and retention requirements.

## Operational test matrix

Test with at least one teacher and one student account on separate devices.

1. Student camera publishing is unavailable.
2. Student microphone is unavailable before invitation.
3. Student screen sharing is unavailable before invitation.
4. After invitation, microphone permission and Android screen-capture consent work.
5. Teacher revocation stops or blocks student publishing.
6. Student can raise and lower a hand.
7. Teacher sees the hand indicator on the correct student card; teacher has no raise-hand control.
8. Chat can be disabled and re-enabled by the teacher.
9. Reactions are delivered to other participants.
10. Teacher camera fills the main stage without empty bars; shared-screen content remains fully visible.
11. Teacher can end a lesson early; students are disconnected and cannot continue publishing.
12. Unauthorized users cannot join restricted lessons or invoke teacher-only controls.

## Commercial/access rules

The currently communicated subscription options are UGX 50,000 for one month and UGX 100,000 for two months. Payment instructions and access approval are administered manually while automated payment processing is disabled. Do not describe a payment as verified merely because a user submitted a receipt or completed a browser redirect.