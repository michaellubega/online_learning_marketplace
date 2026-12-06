# LiveLearn Android

The Android app is the mobile companion to LiveLearn. Its classroom experience is intended to follow the web classroom's layout and controls while using native Android capabilities where required, especially screen capture.

## Classroom behavior

- The teacher's video is the primary classroom feed and should fill the available stage area.
- The mobile classroom follows the web classroom's control arrangement and participant-card model.
- Teachers can use their camera, microphone, screen sharing, chat, reactions and lesson-ending controls.
- Teachers do not have a raise-hand action.
- Students do not have camera access.
- Students may use their microphone and screen sharing only after the teacher invites them to participate.
- Android screen sharing invokes the system MediaProjection consent prompt. The user must approve that prompt before capture begins.
- Students can raise and lower their hands. The raised-hand state should be visible on the corresponding student card in the teacher's participant list.
- Chat can be disabled and re-enabled by the teacher; reactions remain a separate classroom interaction.
- A teacher can end a lesson before its scheduled end. The classroom should close for all participants.

The backend remains responsible for authorization. Hiding or disabling a control in the Android interface is not a substitute for server-side permission checks.

## Build requirements

- JDK 17
- Gradle wrapper/version configured by the project
- Android SDK versions configured in the Gradle project

Build a local debug APK:

```bash
cd android
./gradlew :app:assembleDebug
```

On Windows PowerShell:

```powershell
cd android
.\gradlew.bat :app:assembleDebug
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

## Release APK

The signed release APK is built by the GitHub Actions workflow **Build LiveLearn Android Release**. Download the `LiveLearn-Android-release` artifact from the successful workflow run for the commit you intend to test. The artifact is a ZIP archive containing the APK; extract it before installing.

Always verify:
1. The workflow run's head commit matches the intended source commit.
2. The workflow completed successfully.
3. The APK signature verification passed.
4. Teacher and student classroom flows work on physical Android devices.

A successful Android workflow does not imply that the separate general CI workflow passed. Report those results independently.

## Permission testing checklist

- Student cannot enable or publish camera.
- Student microphone is unavailable before teacher invitation.
- Student screen sharing is unavailable before teacher invitation.
- After invitation, the student can grant microphone access and can approve Android screen capture.
- Teacher can revoke participation permission and the student's publishing ability is stopped.
- Student raise-hand indicator appears on the correct participant card and clears when lowered.
- Teacher has no raise-hand control.
- Teacher camera feed fills the stage; shared slides/screens remain fitted and readable.
- Chat enable/disable, reactions and early lesson termination work for both roles.