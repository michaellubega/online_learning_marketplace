package us.orion13.livelearn.ui

import androidx.compose.ui.graphics.Color
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

enum class AuthMode { SignIn, Register }

/* --------------------------------------------------------------------------
 * Lesson + account helpers
 * -------------------------------------------------------------------------- */

fun JSONObject.isLive(): Boolean {
    val status = optString("status").lowercase(Locale.getDefault())
    return status in setOf("live", "ongoing", "active", "in_progress")
}

fun JSONArray.toLessonList(): List<JSONObject> = buildList {
    for (index in 0 until length()) {
        optJSONObject(index)?.let { add(it) }
    }
}

fun JSONObject.displayName(): String {
    val full = listOf(optString("first_name"), optString("last_name"))
        .filter { it.isNotBlank() }
        .joinToString(" ")
    if (full.isNotBlank()) return full
    val email = optString("email")
    if (email.isNotBlank()) {
        return email.substringBefore("@").replaceFirstChar { it.uppercase() }
    }
    return "Learner"
}

fun JSONObject.firstName(): String =
    optString("first_name").ifBlank { displayName().substringBefore(" ") }

fun JSONObject.roleLabel(): String = roleLabel(optString("role"))

fun roleLabel(role: String): String = when (role.uppercase(Locale.getDefault())) {
    "ADMIN" -> "Administrator"
    "LECTURER", "TEACHER" -> "Teacher"
    else -> "Student"
}

fun JSONObject.lessonTitle(): String = optString("title").ifBlank { "Learning session" }

fun JSONObject.subjectName(): String = optString("subject_name").ifBlank { "Learning session" }

fun JSONObject.startsAt(): String = optString("starts_at")

fun JSONObject.durationLabel(): String {
    val minutes = optInt("duration_minutes")
    return if (minutes > 0) "$minutes min" else ""
}

fun JSONObject.dateKey(): String = startsAt().take(10)

fun JSONObject.statusLabel(): String =
    optString("status").replace('_', ' ').trim().uppercase(Locale.getDefault())

/* --------------------------------------------------------------------------
 * Date formatting
 * -------------------------------------------------------------------------- */

private fun parseDate(raw: String): LocalDate? =
    runCatching { LocalDate.parse(raw.take(10)) }.getOrNull()

fun dateShort(raw: String): String {
    val date = parseDate(raw) ?: return raw.take(10)
    return date.format(DateTimeFormatter.ofPattern("d MMM", Locale.getDefault()))
}

fun dayLabel(raw: String): String {
    val date = parseDate(raw) ?: return "Scheduled"
    val today = LocalDate.now()
    return when (date) {
        today -> "Today"
        today.plusDays(1) -> "Tomorrow"
        else -> date.format(DateTimeFormatter.ofPattern("EEE, d MMM", Locale.getDefault()))
    }
}

fun dayNumber(raw: String): String {
    val date = parseDate(raw) ?: return "--"
    return date.format(DateTimeFormatter.ofPattern("dd", Locale.getDefault()))
}

fun monthShort(raw: String): String {
    val date = parseDate(raw) ?: return ""
    return date.format(DateTimeFormatter.ofPattern("MMM", Locale.getDefault())).uppercase(Locale.getDefault())
}

fun timeLabel(raw: String): String {
    if (raw.length >= 16 && (raw[10] == 'T' || raw[10] == ' ')) {
        return raw.substring(11, 16)
    }
    return ""
}

fun prettyWhen(raw: String): String {
    if (raw.isBlank()) return "Time to be confirmed"
    val parts = listOf(dateShort(raw), timeLabel(raw)).filter { it.isNotBlank() }
    return if (parts.isEmpty()) "Time to be confirmed" else parts.joinToString(" · ")
}

/* --------------------------------------------------------------------------
 * Subject accents
 * -------------------------------------------------------------------------- */

fun subjectColor(subject: String): Color = when {
    subject.contains("math", ignoreCase = true) -> Color(0xFF2F6BD8)
    subject.contains("bio", ignoreCase = true) -> Color(0xFF1F8A5B)
    subject.contains("chem", ignoreCase = true) -> Color(0xFF7A4FC9)
    subject.contains("phys", ignoreCase = true) -> Color(0xFFC46A12)
    subject.contains("english", ignoreCase = true) -> Color(0xFF2C7C8A)
    subject.contains("history", ignoreCase = true) -> Color(0xFF9A5B36)
    else -> Emerald
}
