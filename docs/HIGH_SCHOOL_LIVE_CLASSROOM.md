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
4. Backend creates the Zoom meeting automatically and stores the provider meeting ID and encrypted meeting passcode/reference.
5. The lesson appears in the enrolled students' timetable. The Join Live Class action is disabled until the permitted join window.
6. At lesson time, the teacher starts/hosts from the same embedded classroom page. Students join from that page.
7. Attendance, lesson status and optional recording metadata are recorded against the lesson.

Teachers can reschedule or cancel. Changes notify enrolled students. A cancelled lesson cannot be joined. Rescheduling must update the Zoom meeting and student timetable.

## Student workflow

1. Browse subject catalogue and select S1-S4 or S5-S6.
2. Enrol in the subject/class. Access is granted only after the relevant enrolment/payment entitlement is confirmed.
3. View upcoming lessons and lesson details in the student dashboard.
4. Join within the configured join window using an embedded classroom route.
5. Leave the meeting and return to the platform dashboard without opening a Zoom app or external browser tab.

The platform must never expose raw Zoom start_url, join_url, passcodes or SDK secrets in public API responses, HTML, logs or client bundles.

## In-platform Zoom architecture

Use Zoom Meeting SDK for Web embedded inside the platform (not ordinary Zoom join links).

- Zoom Meeting SDK General app: supplies the Meeting SDK Client ID and Client Secret used to sign short-lived, meeting-scoped SDK signatures. The secret stays only in backend environment variables.
- Zoom Server-to-Server OAuth app: backend-only credentials/scopes used to create, update and delete meetings through Zoom REST APIs.
- Django service creates a Zoom meeting when a teacher schedules a lesson, and stores the Zoom meeting ID, encrypted passcode, host identity and provider status.
- Next.js classroom page mounts the Zoom Meeting SDK inside the platform page.
- Django issues a short-lived SDK signature only after authenticating the user and checking that the user is the assigned teacher/host or an enrolled student with valid entitlement and that the lesson is within its join window.
- Students receive attendee role only. Only the assigned teacher receives host authorization. Do not trust a role or meeting number supplied by the browser.
- Prefer the SDK client view embedded in an isolated iframe/dedicated classroom route if needed to isolate Zoom's global styles and preserve compatibility with the current Next.js React 19 app. Validate current SDK React peer dependencies before choosing component view.
- Add the platform's production origin and development origin to the Zoom app's allowed domains.
- Handle waiting/not-started, ended, cancelled, expired signature, permission denial, microphone/camera failure and reconnect states.
- Do not promise that students never need browser permissions: camera/microphone permissions are controlled by their browser/device. Students should not need to install or open the Zoom app for the web classroom.
- Verify current Zoom plan limits, meeting capacity, cloud recording entitlements and SDK feature support before commercial launch.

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
- provider (zoom initially)
- provider_meeting_id
- encrypted passcode/credential reference
- host user
- provider status and timestamps
- never serialize raw provider URLs or secrets to students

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
- POST /api/v1/lessons/{id}/join-token/ (entitlement + time-window authorization; returns short-lived SDK signature and minimum join details)
- POST /api/v1/lessons/{id}/attendance-events/ (validated provider events; do not rely solely on browser-submitted attendance for high-stakes certification)
- Zoom webhook endpoint with signature verification and idempotent event processing.

## Scheduling and access rules

- Store timestamps in UTC; present times in Africa/Kampala unless the user selects another supported timezone.
- Default join window: 15 minutes before scheduled start until scheduled end plus 30 minutes; make configurable.
- A student may obtain an attendee signature only if enrolled and entitlement is active.
- A teacher may obtain a host signature only if they own the active subject assignment and created/are assigned to that lesson.
- Admin/finance users do not automatically get host rights.
- SDK signatures are short-lived and scoped to one meeting and one role.
- Rate-limit signature requests and audit them.
- Meeting creation/update/cancel operations must be idempotent and recover safely from Zoom API timeouts.
- Never rely on a frontend redirect or a hidden button as an access-control boundary.

## Payment and commercial rules

Keep the previously agreed 10% platform commission and manual lecturer payouts. Payment verification remains server-to-server and webhook-driven. Subject enrolment becomes active only after verified payment or an administrator-approved free/sponsored enrolment. A lesson is not separately purchasable unless the product owner later enables per-lesson pricing.

## Acceptance tests

- Only one active teacher can be assigned to a subject.
- An unapproved lecturer cannot be assigned or schedule a lesson.
- A teacher cannot schedule lessons for another subject.
- Enrolled active students can see lessons; non-enrolled students cannot see private lesson details or join.
- Unpaid/pending enrolment cannot obtain a Zoom signature.
- Students receive attendee role; assigned teacher receives host role.
- The API never returns SDK Client Secret, Meeting SDK Secret, Zoom OAuth credentials, raw start_url or raw join_url.
- A lesson outside the join window cannot issue a signature.
- Duplicate create/update/cancel webhooks and retries do not create duplicate meetings or attendance.
- Rescheduling updates the meeting and notifies students.
- Cancelled lessons deny new joins.
- Classroom opens inside the platform and leaving returns to the platform.
- Camera/microphone permissions and reconnect errors are presented clearly.
- Recording is off by default and requires explicit teacher enablement and appropriate student notice/consent.
