package us.orion13.livelearn

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import org.json.JSONArray
import org.json.JSONObject
import us.orion13.livelearn.ui.AppScreen
import us.orion13.livelearn.ui.LiveLearnTheme

/**
 * Debug-only visual harness for the native screens.
 *
 * It lets the design be reviewed without a backend session. This activity is
 * declared in the debug source set only and is not part of release builds.
 */
class PreviewActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val account = JSONObject()
            .put("first_name", "Amina")
            .put("last_name", "Nakato")
            .put("email", "amina.nakato@example.com")
            .put("phone_number", "+256 700 123 456")
            .put("role", "student")

        val lessons = JSONArray()
            .put(
                lesson(
                    id = "1",
                    subject = "Mathematics",
                    title = "Quadratic equations — live practice",
                    startsAt = java.time.Instant.now().minusSeconds(600).toString(),
                    duration = 60,
                    status = "scheduled",
                    isFree = true
                )
            )
            .put(
                lesson(
                    id = "2",
                    subject = "Biology",
                    title = "Cell structure and transport",
                    startsAt = "2026-12-07T14:30:00Z",
                    duration = 50,
                    status = "scheduled",
                    isFree = false
                )
            )
            .put(
                lesson(
                    id = "3",
                    subject = "Chemistry",
                    title = "Acids, bases and salts",
                    startsAt = "2026-12-08T09:00:00Z",
                    duration = 45,
                    status = "scheduled",
                    isFree = true
                )
            )
            .put(
                lesson(
                    id = "4",
                    subject = "Physics",
                    title = "Newton's laws in motion",
                    startsAt = "2026-12-10T16:00:00Z",
                    duration = 60,
                    status = "scheduled",
                    isFree = false
                )
            )
            .put(
                lesson(
                    id = "5",
                    subject = "English",
                    title = "Guided comprehension",
                    startsAt = "2026-12-11T11:00:00Z",
                    duration = 40,
                    status = "scheduled",
                    isFree = true
                )
            )
            .put(
                lesson(
                    id = "6",
                    subject = "History",
                    title = "Ended lesson (should be hidden)",
                    startsAt = java.time.Instant.now().minusSeconds(3 * 60 * 60).toString(),
                    duration = 30,
                    status = "scheduled",
                    isFree = true
                )
            )

        val initialTab = intent.getStringExtra("tab") ?: "Home"

        setContent {
            LiveLearnTheme {
                var tab by remember { mutableStateOf(initialTab) }
                AppScreen(
                    tab = tab,
                    account = account,
                    lessons = lessons,
                    subjects = JSONArray(),
                    hasSubscriptionAccess = true,
                    saving = false,
                    creating = false,
                    onTab = { tab = it },
                    onSignOut = {},
                    onOpenLesson = {},
                    onSaveProfile = { _, _, _ -> },
                    onCreateLesson = { _, _, _, _, _, _ -> },
                    onPlans = {},
                    onMessage = {},
                    onAdmin = {}
                )
            }
        }
    }

    private fun lesson(
        id: String,
        subject: String,
        title: String,
        startsAt: String,
        duration: Int,
        status: String,
        isFree: Boolean
    ): JSONObject = JSONObject()
        .put("id", id)
        .put("subject_name", subject)
        .put("title", title)
        .put("starts_at", startsAt)
        .put("duration_minutes", duration)
        .put("status", status)
        .put("is_free", isFree)
}
