# High-school live classroom specification

Status: approved product direction; implementation pending.

## Product model

The high-school experience is a live-teaching service, not a self-paced course marketplace. Each supported subject has one assigned, manually verified teacher. A teacher may teach the subject across multiple school levels (S1-S4 and/or S5-S6), but the system must prevent a second active teacher assignment to the same subject unless an administrator explicitly changes the assignment.

Students discover subjects, choose their school level, enrol in the subject/class, and attend scheduled live lessons. The teacher controls the timetable.

## Subjects and levels

Initial subjects include Mathematics, Biology, Chemistry, Physics, Agriculture, Computer Studies/ICT, Geography, General Science, Environmental Science, Food and Nutrition, Technical Drawing, English, Kiswahili, French, History, Religious Education, Economics and Entrepreneurship.

Levels:
- Lower secondary: S1-S4
- Upper secondary: S5-S6

An administrator maintains the subject catalogue and assigns one approved teacher per subject. Subject-level assignments can be restricted to the levels the teacher is approved to teach.

## Teacher workflow

1. Teacher applies and is manually verified by an administrator.
2. Administrator assigns the approved teacher to a subject and eligible levels.
3. Teacher opens the lecturer timetable and creates a lesson with subject, level/class, topic, description, start time, duration and enrolment audience.
4. Django creates a LiveKit Cloud room automatically and stores the provider room name and metadata.
5. The lesson appears in enrolled students' timetable. Join Live Class is disabled until the permitted join window.
6. At lesson time, the teacher starts/hosts from the platform classroom page. Students join from that same page.
7. Attendance, lesson status and optional recording metadata are recorded against the lesson.

Teachers can reschedule or cancel. Changes notify enrolled students. A cancelled lesson cannot be joined. A reschedule updates the room metadata and student timetable.

## Student workflow

1. Browse subject catalogue and select S1-S4 or S5-S6.
2. Enrol in the subject/class. Access is granted only after the relevant enrolment/payment entitlement is confirmed.
3. View upcoming lessons and lesson details in the student dashboard.
4. Join within the configured join window using the embedded classroom route.
5. Leave the meeting and return to the platform dashboard without opening an external meeting app or browser tab.

## Hosted video provider: LiveKit Cloud

Use LiveKit Cloud's hosted Build/free plan for the initial implementation. The platform will not run or maintain its own video servers. LiveKit operates the media infrastructure; our application only creates rooms and issues short-lived participant tokens.

- Create a LiveKit Cloud project and use the project's server URL, API key and API secret as backend environment variables.
- Use the official LiveKit server SDK from Django to create/delete rooms and generate participant access tokens.
- Use LiveKit's web client SDK and React components to render the classroom inside a dedicated Next.js route.
- The API secret must remain on the Django backend. Never place it in Next.js public environment variables or client bundles.
- Django issues a short-lived token only after authenticating the user and checking that the user is the assigned teacher/host or an enrolled student with valid entitlement and that the lesson is within its join window.
- Students receive participant permissions only. The assigned teacher receives moderator/host permissions. Do not trust a role or room name supplied by the browser.
- Use a random, non-guessable room name per lesson; never derive it from a public subject name or sequential lesson ID.
- Configure participant identity and metadata from trusted server-side user records.
- Handle waiting/not-started, ended, cancelled, expired token, permission denial, microphone/camera failure and reconnect states.
- Browser camera/microphone permissions remain controlled by the student's device/browser. Students should not need to install or open a separate meeting app.
- Recording is not included in the initial free-tier design. Add cloud recording only after checking current provider pricing and storage costs.

### Free-tier limitation and cost protection

LiveKit Cloud's free Build plan currently includes 5,000 WebRTC participant minutes, 50 GB downstream data transfer and up to 100 concurrent participants. The free allowance is a hard cap: when it is exhausted, new operations/sessions can fail until the allowance resets; it does not automatically become a paid overage under the free Build plan. Limits and pricing can change, so check the provider dashboard before each school term.

Participant minutes are cumulative across everyone in the room. Example: one teacher plus 25 students in a 60-minute class consumes 1,560 participant minutes. Therefore the free plan is suitable for development, demonstrations and a small pilot, not a promise of unlimited free school teaching. Do not launch paid student subscriptions relying on this free allowance without a capacity and cost plan.

## Data model additions

### Subject
- id (UUID)
- name, slug, description, category
- is_active
- sort_order

### SubjectTeachingAssignment
- id (UUID)
- subject -> Subject
- lecturer -> approved LecturerProfile
- levels (one or more of S1-S4, S5-S6)
- is_active, approved_by, approved_at
- unique active assignment per subject (enforced transactionally and with a conditional database constraint where supported)

### SubjectEnrolment
- id (UUID)
- student -> User
- subject -> Subject
- level
- status: pending, active, suspended, completed, cancelled
- entitlement/payment reference
- enrolled_at
- unique student + subject + level for active enrolment

### LiveLesson
- id (UUID)
- subject -> Subject
- teaching_assignment -> SubjectTeachingAssignment
- level
- topic, description
- starts_at, ends_at, duration_minutes
- status: scheduled, starting, live, completed, cancelled, rescheduled
- created_by, created_at, updated_at
- timezone-aware datetimes; display in Africa/Kampala by default
- optional recording_enabled flag

### LiveMeeting
- id (UUID)
- lesson -> LiveLesson (one-to-one)
- provider (livekit initially)
- provider_room_name (random and non-guessable)
- provider status and timestamps
- no provider API secrets or long-lived tokens in database/API responses

### LessonAttendance
- id (UUID)
- lesson -> LiveLesson
- student -> User
- joined_at, left_at, duration_seconds
- attendance_status
- provider participant reference (non-secret)
- unique lesson + student, with multiple join/leave intervals handled through attendance events if required

### MeetingAuditEvent
- id (UUID)
- lesson, actor, event_type, metadata, created_at
- audit schedule changes, host start, student join/leave, cancellation and provider API errors

## Required API surface

- GET /api/v1/subjects/
- GET /api/v1/subjects/{slug}/
- GET /api/v1/subjects/{slug}/lessons/ (published upcoming lessons only; no provider secrets)
- POST /api/v1/lecturer/lessons/ (assigned teacher only)
- PATCH /api/v1/lecturer/lessons/{id}/ (assigned teacher only)
- POST /api/v1/lecturer/lessons/{id}/cancel/
- GET /api/v1/students/lessons/ (active enrolled students only)
- POST /api/v1/lessons/{id}/join-token/ (entitlement + time-window authorization; returns short-lived LiveKit token and minimum connection details)
- POST /api/v1/lessons/{id}/attendance-events/ (validated provider events; do not rely solely on browser-submitted attendance for high-stakes certification)
- LiveKit webhook endpoint with signature verification and idempotent event processing.

## Scheduling and access rules

- Store timestamps in UTC; present times in Africa/Kampala unless the user selects another supported timezone.
- Default join window: 15 minutes before scheduled start until scheduled end plus 30 minutes; make configurable.
- A student may obtain a participant token only if enrolled and entitlement is active.
- A teacher may obtain a moderator token only if they own the active subject assignment and are assigned to that lesson.
- Admin/finance users do not automatically get moderator rights.
- Tokens are short-lived and scoped to one room and one participant identity.
- Rate-limit token requests and audit them.
- Room creation/deletion operations must be idempotent and recover safely from provider API timeouts.
- Never rely on a frontend redirect or a hidden button as an access-control boundary.

## Payment and commercial rules

Keep the previously agreed 10% platform commission and manual lecturer payouts. Payment verification remains server-to-server and webhook-driven. Subject enrolment becomes active only after verified payment or an administrator-approved free/sponsored enrolment. A lesson is not separately purchasable unless the product owner later enables per-lesson pricing.

## Acceptance tests

- Only one active teacher can be assigned to a subject.
- An unapproved lecturer cannot be assigned or schedule a lesson.
- A teacher cannot schedule lessons for another subject.
- Enrolled active students can see lessons; non-enrolled students cannot see private lesson details or join.
- Unpaid/pending enrolment cannot obtain a LiveKit token.
- Students receive participant permissions; assigned teacher receives moderator permissions.
- The API never returns LiveKit API secrets or long-lived provider credentials.
- A lesson outside the join window cannot issue a token.
- Duplicate provider webhooks and retries do not create duplicate attendance.
- Rescheduling updates lesson metadata and notifies students.
- Cancelled lessons deny new joins.
- Classroom opens inside the platform and leaving returns to the platform.
- Camera/microphone permissions and reconnect errors are presented clearly.
- Recording is off by default and unavailable until provider pricing, storage, notice and consent requirements are approved.
