package us.orion13.livelearn.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONArray

@Composable
fun CreateLessonScreen(
    subjects: JSONArray,
    creating: Boolean,
    onBack: () -> Unit,
    onStart: (subjectId: String?, general: Boolean, duration: Int, isFree: Boolean, topic: String, subtopic: String) -> Unit
) {
    var general by rememberSaveable { mutableStateOf(false) }
    var subjectId by rememberSaveable { mutableStateOf("") }
    var duration by rememberSaveable { mutableStateOf(60) }
    var isFree by rememberSaveable { mutableStateOf(true) }
    var topic by rememberSaveable { mutableStateOf("") }
    var subtopic by rememberSaveable { mutableStateOf("") }
    val subjectList = remember(subjects) { subjects.toObjectList() }

    LaunchedEffect(subjectList) {
        if (subjectId.isBlank()) {
            subjectId = subjectList.firstOrNull()?.optString("id").orEmpty()
        }
    }

    SystemBars(
        lightStatusBarIcons = true,
        lightNavigationBarIcons = false,
        navigationBar = Paper
    )
    BackHandler(onBack = onBack)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper)
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(start = 20.dp, top = 8.dp, end = 20.dp, bottom = 32.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            CircleIconButton(
                icon = Icons.AutoMirrored.Filled.ArrowBack,
                contentDescription = "Back",
                tint = Ink,
                background = Soft,
                onClick = onBack
            )
            Spacer(Modifier.width(8.dp))
            Text(
                text = "Back",
                color = Forest,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold
            )
        }
        Spacer(Modifier.height(18.dp))
        Eyebrow("TEACHER WORKSPACE")
        Spacer(Modifier.height(6.dp))
        Text(
            text = "Start a live lesson",
            color = Ink,
            fontSize = 28.sp,
            lineHeight = 33.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = (-0.8).sp
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = "Choose a subject or open a general meeting. Your classroom opens as soon as the lesson is created.",
            color = Muted,
            fontSize = 14.sp,
            lineHeight = 21.sp
        )
        Spacer(Modifier.height(20.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            ModeCard(
                title = "Subject class",
                subtitle = "Teach a subject",
                selected = !general,
                onClick = { general = false },
                modifier = Modifier.weight(1f)
            )
            ModeCard(
                title = "General meeting",
                subtitle = "Open to everyone",
                selected = general,
                onClick = { general = true },
                modifier = Modifier.weight(1f)
            )
        }

        if (general) {
            Spacer(Modifier.height(16.dp))
            Notice("General meetings are always free and open to everyone.", false)
        } else {
            Spacer(Modifier.height(20.dp))
            Eyebrow("CHOOSE A SUBJECT")
            Spacer(Modifier.height(8.dp))
            if (subjectList.isEmpty()) {
                Notice("No active subjects are available. Contact an administrator.", true)
            } else {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    subjectList.forEach { subject ->
                        val id = subject.optString("id")
                        FilterPill(
                            text = subject.optString("name").ifBlank { "Subject" },
                            selected = subjectId == id,
                            onClick = { subjectId = id }
                        )
                    }
                }
            }
            Spacer(Modifier.height(18.dp))
            OutlinedTextField(
                value = topic,
                onValueChange = { topic = it.take(160) },
                modifier = Modifier.fillMaxWidth(),
                label = { Text("Topic") },
                placeholder = { Text("e.g. Algebra") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp)
            )
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = subtopic,
                onValueChange = { subtopic = it.take(180) },
                modifier = Modifier.fillMaxWidth(),
                label = { Text("Subtopic") },
                placeholder = { Text("e.g. Quadratic Equations") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp)
            )
            Spacer(Modifier.height(20.dp))
            Eyebrow("WHO CAN JOIN?")
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterPill(
                    text = "Free lesson",
                    selected = isFree,
                    onClick = { isFree = true }
                )
                FilterPill(
                    text = "Subscribers",
                    selected = !isFree,
                    onClick = { isFree = false }
                )
            }
        }

        Spacer(Modifier.height(20.dp))
        Eyebrow("DURATION")
        Spacer(Modifier.height(8.dp))
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            listOf(30, 45, 60, 90, 120, 180).forEach { minutes ->
                FilterPill(
                    text = "$minutes min",
                    selected = duration == minutes,
                    onClick = { duration = minutes }
                )
            }
        }

        Spacer(Modifier.height(26.dp))
        GradientButton(
            text = if (general) "Start general meeting" else "Start lesson now",
            busy = creating,
            enabled = general || (subjectId.isNotBlank() && topic.isNotBlank() && subtopic.isNotBlank()),
            onClick = {
                onStart(
                    if (general) null else subjectId,
                    general,
                    duration,
                    if (general) true else isFree,
                    topic.trim(),
                    subtopic.trim()
                )
            }
        )
        Spacer(Modifier.height(12.dp))
        Text(
            text = "The lesson starts immediately and appears in your timetable.",
            modifier = Modifier.fillMaxWidth(),
            color = MutedSoft,
            fontSize = 11.sp,
            lineHeight = 16.sp
        )
        Spacer(Modifier.height(20.dp))
        PoweredByOrion()
    }
}

@Composable
private fun ModeCard(
    title: String,
    subtitle: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier = modifier
            .clip(shape)
            .background(if (selected) LimeSoft else SurfaceWhite)
            .border(1.dp, if (selected) Emerald else Line, shape)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(14.dp)
    ) {
        Text(
            text = title,
            color = if (selected) Forest else Ink,
            fontSize = 14.sp,
            fontWeight = FontWeight.ExtraBold
        )
        Spacer(Modifier.height(3.dp))
        Text(
            text = subtitle,
            color = if (selected) Emerald else Muted,
            fontSize = 11.sp,
            lineHeight = 15.sp
        )
    }
}
