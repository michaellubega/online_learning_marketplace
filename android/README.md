# LiveLearn Android

Companion app for the LiveLearn website. It adds native Android screen sharing using MediaProjection and the LiveKit Android SDK.

GitHub Actions builds an installable debug APK when Android source or the classroom integration changes. Download the `LiveLearn-Android-debug` artifact from the workflow run.

Local build requirements: JDK 17 and Gradle 8.10.2.

```bash
cd android
gradle :app:assembleDebug
```

The APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

The website requests a short-lived, screen-only LiveKit token from the authenticated Django API. Android starts the system screen-capture consent flow and publishes the display as a separate LiveKit participant. That identity can publish only a screen-share track, not microphone, camera, or data. The existing website remains responsible for sign-in, lesson access, chat, and classroom controls.
