package us.orion13.livelearn.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalTime

/* --------------------------------------------------------------------------
 * App shell
 * -------------------------------------------------------------------------- */

@Composable
fun AppScreen(
    tab: String,
    account: JSONObject,
    lessons: JSONArray,
    subjects: JSONArray,
    hasSubscriptionAccess: Boolean,
    saving: Boolean,
    creating: Boolean,
    onTab: (String) -> Unit,
    onSignOut: () -> Unit,
    onOpenLesson: (String) -> Unit,
    onSaveProfile: (String, String, String) -> Unit,
    onCreateLesson: (String?, Boolean, Int, Boolean, String, String) -> Unit,
    onPlans: () -> Unit,
    onMessage: (String) -> Unit,
    onAdmin: () -> Unit
) {
    val uriHandler = LocalUriHandler.current
    var now by remember { mutableStateOf(System.currentTimeMillis()) }
    var showCreate by rememberSaveable { mutableStateOf(false) }

    // Keep "live", "opens soon" and "ended" states accurate without a reload.
    LaunchedEffect(Unit) {
        while (true) {
            delay(15_000)
            now = System.currentTimeMillis()
        }
    }

    if (showCreate) {
        CreateLessonScreen(
            subjects = subjects,
            creating = creating,
            onBack = { showCreate = false },
            onStart = { subjectId, general, duration, isFree, topic, subtopic ->
                showCreate = false
                onCreateLesson(subjectId, general, duration, isFree, topic, subtopic)
            }
        )
        return
    }

    SystemBars(
        lightStatusBarIcons = false,
        lightNavigationBarIcons = false,
        navigationBar = SurfaceWhite
    )
    val stateHolder = rememberSaveableStateHolder()
    BackHandler(enabled = tab != "Home") { onTab("Home") }
    Scaffold(
        containerColor = Paper,
        bottomBar = { AppBottomBar(tab, onTab) }
    ) { padding ->
        AnimatedContent(
            targetState = tab,
            transitionSpec = {
                fadeIn(tween(200)) togetherWith fadeOut(tween(130))
            },
            label = "app-tab",
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) { current ->
            stateHolder.SaveableStateProvider(current) {
                when (current) {
                    "Home" -> HomeScreen(
                        account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                        lessons = lessons,
                        now = now,
                        onTab = onTab,
                        onOpenLesson = onOpenLesson,
                        onMessage = onMessage,
                        onStartLesson = { showCreate = true },
                        onAdmin = onAdmin
                    )
                    "Classes" -> ClassesScreen(
                        account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                        lessons = lessons,
                        now = now,
                        onTab = onTab,
                        onOpenLesson = onOpenLesson,
                        onMessage = onMessage
                    )
                    "Timetable" -> TimetableScreen(
                        account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                        lessons = lessons,
                        now = now,
                        onTab = onTab,
                        onOpenLesson = onOpenLesson,
                        onMessage = onMessage
                    )
                    "Live" -> LiveScreen(
                        account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                        lessons = lessons,
                        now = now,
                        onTab = onTab,
                        onOpenLesson = onOpenLesson,
                        onMessage = onMessage,
                        onStartLesson = { showCreate = true }
                    )
                    else -> ProfileScreen(
                        account = account,
                        saving = saving,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                        onSave = onSaveProfile,
                        onPlans = onPlans,
                        onSignOut = onSignOut,
                        onOpenLegal = { uriHandler.openUri(it) }
                    )
                }
            }
        }
    }
}

private val screenPadding = PaddingValues(start = 20.dp, top = 8.dp, end = 20.dp, bottom = 28.dp)

/* --------------------------------------------------------------------------
 * Home
 * -------------------------------------------------------------------------- */

@Composable
private fun HomeScreen(
    account: JSONObject,
    hasSubscriptionAccess: Boolean,
    lessons: JSONArray,
    now: Long,
    onTab: (String) -> Unit,
    onOpenLesson: (String) -> Unit,
    onMessage: (String) -> Unit,
    onStartLesson: () -> Unit,
    onAdmin: () -> Unit
) {
    val all = lessons.toLessonList()
        .filter { it.isAvailable(now) }
        .sortedBy { it.startMillis() }
    val live = all.filter { it.isLive(now) }
    val next = all.firstOrNull { !it.isLive(now) }
    val upcoming = all.filter { !it.isLive(now) }
    val subjects = all.map { it.subjectName() }.distinct().size
    val name = account.firstName()

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
        contentPadding = screenPadding,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            AppTopBar(
                tab = "Home",
                account = account,
                onProfile = { onTab("Profile") }
            )
        }
        item {
            Column(Modifier.fillMaxWidth()) {
                Eyebrow("YOUR DASHBOARD")
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "${greetingForNow()}, $name",
                    color = Ink,
                    fontSize = 26.sp,
                    lineHeight = 31.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.7).sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = if (live.isNotEmpty()) {
                        "Class live now."
                    } else if (next != null) {
                        "Next class · ${prettyWhen(next.startsAt())}"
                    } else {
                        "Your classes"
                    },
                    color = Muted,
                    fontSize = 13.sp,
                    lineHeight = 19.sp
                )
            }
        }
        item {
            HeroCard(
                live = live.firstOrNull(),
                next = next,
                nextJoinable = next?.let { it.isJoinable(now) || it.isOwnedBy(account) && it.isAvailable(now) } == true,
                total = all.size,
                liveCount = live.size,
                subjectCount = subjects,
                onJoin = onOpenLesson,
                onTimetable = { onTab("Timetable") },
                onClasses = { onTab("Classes") }
            )
        }
        item { SectionHeader("Jump back in") }
        item {
            QuickActions(
                role = account.optString("role"),
                onTab = onTab,
                onStartLesson = onStartLesson,
                onAdmin = onAdmin
            )
        }
        item {
            SectionHeader(
                title = "Up next",
                actionLabel = "Timetable",
                onAction = { onTab("Timetable") }
            )
        }
        if (upcoming.isEmpty()) {
            item {
                EmptyState(
                    title = "No classes yet",
                    detail = "New classes will show here.",
                    icon = Icons.Filled.DateRange
                )
            }
        } else {
            items(upcoming.take(3)) { lesson ->
                CompactLessonRow(
                    item = lesson,
                    account = account,
                    hasSubscriptionAccess = hasSubscriptionAccess,
                    onOpen = onOpenLesson,
                    now = now,
                    onUnavailable = onMessage
                )
            }
        }
    }
}

private fun greetingForNow(): String {
    val hour = LocalTime.now().hour
    return when {
        hour < 12 -> "Good morning"
        hour < 17 -> "Good afternoon"
        else -> "Good evening"
    }
}

@Composable
private fun HeroCard(
    live: JSONObject?,
    next: JSONObject?,
    nextJoinable: Boolean,
    total: Int,
    liveCount: Int,
    subjectCount: Int,
    onJoin: (String) -> Unit,
    onTimetable: () -> Unit,
    onClasses: () -> Unit
) {
    val shape = RoundedCornerShape(28.dp)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(
                Brush.linearGradient(
                    listOf(ForestDeep, Forest, Color(0xFF14503C))
                )
            )
    ) {
        Box(
            Modifier
                .align(Alignment.TopEnd)
                .padding(top = 0.dp)
                .size(190.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.055f))
        )
        Box(
            Modifier
                .align(Alignment.BottomEnd)
                .size(120.dp)
                .clip(CircleShape)
                .background(Lime.copy(alpha = 0.055f))
        )
        Column(Modifier.padding(22.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (live != null) {
                    LiveDot(color = Lime, size = 8.dp)
                    Spacer(Modifier.width(8.dp))
                }
                Text(
                    text = when {
                        live != null -> "LIVE NOW"
                        next != null -> "UP NEXT"
                        else -> "WELCOME"
                    },
                    color = Lime,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.3.sp
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = when {
                        live != null -> "In session"
                        next != null -> "Coming up"
                        else -> "Ready"
                    },
                    color = Color(0xFFBFD6CB),
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.5.sp
                )
            }
            Spacer(Modifier.height(14.dp))
            Text(
                text = when {
                    live != null -> live.lessonTitle()
                    next != null -> next.lessonTitle()
                    else -> "Your classes"
                },
                color = Color.White,
                fontSize = 24.sp,
                lineHeight = 29.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = (-0.5).sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(8.dp))
            Text(
                text = when {
                    live != null -> "${live.subjectName()}  ·  ${prettyWhen(live.startsAt())}"
                    next != null -> "${next.subjectName()}  ·  ${prettyWhen(next.startsAt())}"
                    else -> "New classes will show here."
                },
                color = Color(0xFFCFE3D9),
                fontSize = 13.sp,
                lineHeight = 19.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(18.dp))
            Button(
                onClick = {
                    when {
                        live != null -> {
                            val id = live.optString("id")
                            if (id.isNotBlank()) onJoin(id)
                        }
                        next != null && nextJoinable -> {
                            val id = next.optString("id")
                            if (id.isNotBlank()) onJoin(id) else onTimetable()
                        }
                        next != null -> onTimetable()
                        else -> onClasses()
                    }
                },
                modifier = Modifier.height(46.dp),
                shape = RoundedCornerShape(14.dp),
                contentPadding = PaddingValues(horizontal = 18.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Lime,
                    contentColor = ForestDeep
                )
            ) {
                Text(
                    text = when {
                        live != null -> "Join class"
                        next != null && nextJoinable -> "Join now"
                        next != null -> "View timetable"
                        else -> "Explore classes"
                    },
                    fontSize = 13.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
            Spacer(Modifier.height(20.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                HeroStat(value = "$liveCount", label = "Live now", modifier = Modifier.weight(1f))
                HeroDivider()
                HeroStat(
                    value = "${maxOf(total - liveCount, 0)}",
                    label = "Upcoming",
                    modifier = Modifier.weight(1f)
                )
                HeroDivider()
                HeroStat(value = "$subjectCount", label = "Subjects", modifier = Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun HeroStat(value: String, label: String, modifier: Modifier = Modifier) {
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
            text = value,
            color = Color.White,
            fontSize = 20.sp,
            fontWeight = FontWeight.ExtraBold
        )
        Spacer(Modifier.height(2.dp))
        Text(
            text = label,
            color = Color(0xFFB8D0C4),
            fontSize = 9.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.4.sp
        )
    }
}

@Composable
private fun HeroDivider() {
    Box(
        Modifier
            .width(1.dp)
            .height(28.dp)
            .background(Color.White.copy(alpha = 0.14f))
    )
}

private data class QuickAction(
    val title: String,
    val subtitle: String,
    val icon: ImageVector,
    val accent: Color,
    val onClick: () -> Unit
)

@Composable
private fun QuickActions(
    role: String,
    onTab: (String) -> Unit,
    onStartLesson: () -> Unit,
    onAdmin: () -> Unit
) {
    val actions = buildList {
        if (role.equals("LECTURER", ignoreCase = true) || role.equals("TEACHER", ignoreCase = true)) {
            add(
                QuickAction(
                    title = "Start a lesson",
                    subtitle = "Create a live classroom",
                    icon = Icons.Filled.Add,
                    accent = Emerald
                ) { onStartLesson() }
            )
        }
        add(
            QuickAction(
                title = "Classes",
                subtitle = "Browse every subject",
                icon = Icons.AutoMirrored.Filled.List,
                accent = Color(0xFF2F6BD8)
            ) { onTab("Classes") }
        )
        add(
            QuickAction(
                title = "Timetable",
                subtitle = "Your week at a glance",
                icon = Icons.Filled.DateRange,
                accent = Color(0xFF7A4FC9)
            ) { onTab("Timetable") }
        )
        add(
            QuickAction(
                title = "Live",
                subtitle = "Join a class in session",
                icon = Icons.Filled.PlayArrow,
                accent = Emerald
            ) { onTab("Live") }
        )
        add(
            QuickAction(
                title = "Profile",
                subtitle = "Settings",
                icon = Icons.Filled.Person,
                accent = Color(0xFFC46A12)
            ) { onTab("Profile") }
        )
        if (role.equals("ADMIN", ignoreCase = true)) {
            add(
                QuickAction(
                    title = "Administration",
                    subtitle = "Tools",
                    icon = Icons.Filled.Settings,
                    accent = Color(0xFF9A5B36)
                ) { onAdmin() }
            )
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        actions.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                row.forEach { action ->
                    ActionCard(
                        title = action.title,
                        subtitle = action.subtitle,
                        icon = action.icon,
                        accent = action.accent,
                        onClick = action.onClick,
                        modifier = Modifier.weight(1f)
                    )
                }
                if (row.size == 1) {
                    Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * Classes
 * -------------------------------------------------------------------------- */

@Composable
private fun ClassesScreen(
    account: JSONObject,
    hasSubscriptionAccess: Boolean,
    lessons: JSONArray,
    now: Long,
    onTab: (String) -> Unit,
    onOpenLesson: (String) -> Unit,
    onMessage: (String) -> Unit
) {
    var query by rememberSaveable { mutableStateOf("") }
    var filter by rememberSaveable { mutableStateOf("All") }
    val all = lessons.toLessonList()
        .filter { it.isAvailable(now) }
        .sortedBy { it.startMillis() }
    val filtered = all.filter { lesson ->
        val matchesText = query.isBlank() ||
            lesson.lessonTitle().contains(query, ignoreCase = true) ||
            lesson.subjectName().contains(query, ignoreCase = true) ||
            lesson.optString("topic").contains(query, ignoreCase = true) ||
            lesson.optString("subtopic").contains(query, ignoreCase = true)
        val matchesFilter = when (filter) {
            "Live" -> lesson.isLive(now) || lesson.isJoinable(now)
            "Upcoming" -> lesson.startMillis() > now
            else -> true
        }
        matchesText && matchesFilter
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
        contentPadding = screenPadding,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            AppTopBar(
                tab = "Classes",
                account = account,
                onProfile = { onTab("Profile") }
            )
        }
        item {
            ScreenHeading(
                title = "Classes",
                subtitle = "All your classes."
            )
        }
        item {
            SearchField(
                value = query,
                onChange = { query = it }
            )
        }
        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                listOf("All", "Live", "Upcoming").forEach { option ->
                    FilterPill(
                        text = option,
                        selected = filter == option,
                        onClick = { filter = option }
                    )
                }
            }
        }
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "${filtered.size} ${if (filtered.size == 1) "class" else "classes"}",
                    color = Ink,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = "Sorted by date",
                    color = Muted,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Medium
                )
            }
        }
        if (filtered.isEmpty()) {
            item {
                EmptyState(
                    title = if (all.isEmpty()) "No classes listed" else "No classes match",
                    detail = if (all.isEmpty()) {
                        "No classes yet."
                    } else {
                        "Change or clear your search."
                    },
                    icon = Icons.Filled.Search
                )
            }
        } else {
            items(filtered) { lesson ->
                LessonCard(
                    item = lesson,
                    account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                    onOpen = onOpenLesson,
                    now = now,
                    onUnavailable = onMessage
                )
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * Timetable
 * -------------------------------------------------------------------------- */

@Composable
private fun TimetableScreen(
    account: JSONObject,
    hasSubscriptionAccess: Boolean,
    lessons: JSONArray,
    now: Long,
    onTab: (String) -> Unit,
    onOpenLesson: (String) -> Unit,
    onMessage: (String) -> Unit
) {
    val all = lessons.toLessonList()
        .filter { it.isAvailable(now) }
        .sortedBy { it.startMillis() }
    val groups = all.groupBy { it.dateKey() }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
        contentPadding = screenPadding,
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            AppTopBar(
                tab = "Timetable",
                account = account,
                onProfile = { onTab("Profile") }
            )
        }
        item {
            ScreenHeading(
                title = "Timetable",
                subtitle = "Your schedule."
            )
        }
        if (all.isEmpty()) {
            item {
                EmptyState(
                    title = "Your timetable is clear",
                    detail = "Classes will show here.",
                    icon = Icons.Filled.DateRange
                )
            }
        } else {
            groups.forEach { (date, dateLessons) ->
                item(key = "day-$date") {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = dayLabel(dateLessons.first().startsAt()),
                            color = Ink,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Spacer(Modifier.width(10.dp))
                        Box(
                            Modifier
                                .weight(1f)
                                .height(1.dp)
                                .background(Line)
                        )
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = "${dateLessons.size} ${if (dateLessons.size == 1) "lesson" else "lessons"}",
                            color = Muted,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
                items(dateLessons.size) { index ->
                    CompactLessonRow(
                        item = dateLessons[index],
                        account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                        onOpen = onOpenLesson,
                        timeMode = true,
                        now = now,
                        onUnavailable = onMessage
                    )
                }
            }
        }
    }
}

/* --------------------------------------------------------------------------
 * Live
 * -------------------------------------------------------------------------- */

@Composable
private fun LiveScreen(
    account: JSONObject,
    hasSubscriptionAccess: Boolean,
    lessons: JSONArray,
    now: Long,
    onTab: (String) -> Unit,
    onOpenLesson: (String) -> Unit,
    onMessage: (String) -> Unit,
    onStartLesson: () -> Unit
) {
    val all = lessons.toLessonList()
        .filter { it.isAvailable(now) }
        .sortedBy { it.startMillis() }
    val live = all.filter { it.isLive(now) }
    val opening = all.filter { (it.isJoinable(now) || it.isOwnedBy(account) && it.isAvailable(now)) && !it.isLive(now) }
    val upcoming = all.filter { !(it.isJoinable(now) || it.isOwnedBy(account) && it.isAvailable(now)) && it.startMillis() > now }.take(3)
    val isTeacher = account.optString("role").equals("lecturer", ignoreCase = true) ||
        account.optString("role").equals("teacher", ignoreCase = true)

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
        contentPadding = screenPadding,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            AppTopBar(
                tab = "Live",
                account = account,
                onProfile = { onTab("Profile") }
            )
        }
        item {
            ScreenHeading(
                title = "Live classrooms",
                subtitle = "Join a class while it is in session, right from your phone."
            )
        }
        if (isTeacher) {
            item {
                PrimaryButton(
                    text = "Start a live lesson",
                    onClick = onStartLesson
                )
            }
        }
        if (live.isEmpty() && opening.isEmpty()) {
            item {
                LiveEmptyState(onTimetable = { onTab("Timetable") })
            }
        } else {
            if (live.isNotEmpty()) {
                item { LiveBanner(count = live.size) }
                items(live) { lesson ->
                    LessonCard(
                        item = lesson,
                        account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                        onOpen = onOpenLesson,
                        emphasize = true,
                        now = now,
                        onUnavailable = onMessage
                    )
                }
            }
            if (opening.isNotEmpty()) {
                item {
                    SectionHeader(
                        title = "Opening now",
                        actionLabel = "Timetable",
                        onAction = { onTab("Timetable") }
                    )
                }
                items(opening) { lesson ->
                    LessonCard(
                        item = lesson,
                        account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                        onOpen = onOpenLesson,
                        now = now,
                        onUnavailable = onMessage
                    )
                }
            }
        }
        if (upcoming.isNotEmpty()) {
            item {
                SectionHeader(
                    title = "Upcoming",
                    actionLabel = "Timetable",
                    onAction = { onTab("Timetable") }
                )
            }
            items(upcoming) { lesson ->
                CompactLessonRow(
                    item = lesson,
                    account = account,
                        hasSubscriptionAccess = hasSubscriptionAccess,
                    onOpen = onOpenLesson,
                    now = now,
                    onUnavailable = onMessage
                )
            }
        }
    }
}

@Composable
private fun LiveBanner(count: Int) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .background(Brush.linearGradient(listOf(ForestDeep, Forest)))
            .padding(horizontal = 18.dp, vertical = 16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                LiveDot(color = Lime, size = 8.dp)
                Spacer(Modifier.width(7.dp))
                Text(
                    text = "LIVE NOW",
                    color = Lime,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.3.sp
                )
            }
            Spacer(Modifier.height(3.dp))
            Text(
                text = "$count ${if (count == 1) "class is" else "classes are"} in session",
                color = Color.White,
                fontSize = 17.sp,
                fontWeight = FontWeight.ExtraBold
            )
        }
        Box(
            Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.10f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.PlayArrow,
                contentDescription = null,
                tint = Lime,
                modifier = Modifier.size(21.dp)
            )
        }
    }
}

@Composable
private fun LiveEmptyState(onTimetable: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(26.dp))
            .background(Brush.linearGradient(listOf(ForestDeep, Forest, Color(0xFF14503C))))
            .padding(horizontal = 24.dp, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            Modifier
                .size(64.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.10f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.PlayArrow,
                contentDescription = null,
                tint = Lime,
                modifier = Modifier.size(30.dp)
            )
        }
        Spacer(Modifier.height(16.dp))
        Text(
            text = "No classes are live right now",
            color = Color.White,
            fontSize = 19.sp,
            fontWeight = FontWeight.ExtraBold,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = "No live classes.",
            color = Color(0xFFCFE3D9),
            fontSize = 13.sp,
            lineHeight = 19.sp,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(18.dp))
        Button(
            onClick = onTimetable,
            modifier = Modifier.height(46.dp),
            shape = RoundedCornerShape(14.dp),
            contentPadding = PaddingValues(horizontal = 18.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = Lime,
                contentColor = ForestDeep
            )
        ) {
            Text(
                text = "View timetable",
                fontSize = 13.sp,
                fontWeight = FontWeight.ExtraBold
            )
        }
    }
}

/* --------------------------------------------------------------------------
 * Profile
 * -------------------------------------------------------------------------- */

@Composable
private fun ProfileScreen(
    account: JSONObject,
    saving: Boolean,
    hasSubscriptionAccess: Boolean,
    onSave: (String, String, String) -> Unit,
    onPlans: () -> Unit,
    onSignOut: () -> Unit,
    onOpenLegal: (String) -> Unit
) {
    val initialFirst = account.optString("first_name")
    val initialLast = account.optString("last_name")
    val initialPhone = account.optString("phone_number")
    var first by remember(initialFirst) { mutableStateOf(initialFirst) }
    var last by remember(initialLast) { mutableStateOf(initialLast) }
    var phone by remember(initialPhone) { mutableStateOf(initialPhone) }
    var confirmSignOut by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize().statusBarsPadding(),
        contentPadding = screenPadding,
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item { AppTopBar(tab = "Profile", account = account) }
        item { ProfileHero(account) }
        item {
            val shape = RoundedCornerShape(24.dp)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(SurfaceWhite)
                    .border(1.dp, Line, shape)
                    .padding(18.dp)
            ) {
                Eyebrow("PERSONAL DETAILS")
                Spacer(Modifier.height(14.dp))
                AuthField(
                    label = "First name",
                    value = first,
                    onChange = { first = it },
                    hint = "First name",
                    keyboard = androidx.compose.ui.text.input.KeyboardType.Text,
                    ime = androidx.compose.ui.text.input.ImeAction.Next,
                    leading = Icons.Filled.Person
                )
                Spacer(Modifier.height(12.dp))
                AuthField(
                    label = "Last name",
                    value = last,
                    onChange = { last = it },
                    hint = "Last name",
                    keyboard = androidx.compose.ui.text.input.KeyboardType.Text,
                    ime = androidx.compose.ui.text.input.ImeAction.Next,
                    leading = Icons.Filled.Person
                )
                Spacer(Modifier.height(12.dp))
                AuthField(
                    label = "Phone",
                    value = phone,
                    onChange = { phone = it },
                    hint = "+256 7XX XXX XXX",
                    keyboard = androidx.compose.ui.text.input.KeyboardType.Phone,
                    ime = androidx.compose.ui.text.input.ImeAction.Done,
                    leading = Icons.Filled.Phone,
                    onDone = {
                        if (!saving) onSave(first.trim(), last.trim(), phone.trim())
                    }
                )
                Spacer(Modifier.height(16.dp))
                PrimaryButton(
                    text = "Save profile",
                    busy = saving,
                    onClick = { onSave(first.trim(), last.trim(), phone.trim()) }
                )
            }
        }
        item { ProfileSubscriptionCard(hasSubscriptionAccess, onPlans) }
        item {
            val shape = RoundedCornerShape(18.dp)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(SurfaceWhite)
                    .border(1.dp, Line, shape)
                    .clickable { confirmSignOut = true }
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ExitToApp,
                    contentDescription = null,
                    tint = ErrorInk,
                    modifier = Modifier.size(20.dp)
                )
                Spacer(Modifier.width(12.dp))
                Text(
                    text = "Sign out",
                    color = ErrorInk,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.weight(1f)
                )
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = null,
                    tint = Muted,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
        item {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 2.dp),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                listOf(
                    "Privacy" to "https://learn.orion13.us/privacy-policy",
                    "Terms" to "https://learn.orion13.us/terms-of-service",
                    "Delete account" to "https://learn.orion13.us/delete-account"
                ).forEachIndexed { index, (label, url) ->
                    if (index > 0) {
                        Text("·", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 8.dp))
                    }
                    Text(
                        text = label,
                        color = Emerald,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.heightIn(min = 44.dp).clickable(role = Role.Button) { onOpenLegal(url) }.padding(horizontal = 4.dp)
                    )
                }
            }
        }
        item { PoweredByOrion() }
        item {
            Text(
                text = "LiveLearn",
                modifier = Modifier.fillMaxWidth(),
                color = MutedSoft,
                fontSize = 10.sp,
                fontWeight = FontWeight.Medium,
                textAlign = TextAlign.Center
            )
        }
    }

    if (confirmSignOut) {
        AlertDialog(
            onDismissRequest = { confirmSignOut = false },
            shape = RoundedCornerShape(24.dp),
            containerColor = SurfaceWhite,
            title = {
                Text(
                    text = "Sign out?",
                    color = Ink,
                    fontSize = 19.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            },
            text = {
                Text(
                    text = "You'll need to sign in again.",
                    color = Muted,
                    fontSize = 13.sp,
                    lineHeight = 19.sp
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        confirmSignOut = false
                        onSignOut()
                    }
                ) {
                    Text("Sign out", color = ErrorInk, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmSignOut = false }) {
                    Text("Cancel", color = Muted, fontWeight = FontWeight.Bold)
                }
            }
        )
    }
}

@Composable
private fun ProfileSubscriptionCard(
    hasSubscriptionAccess: Boolean,
    onPlans: () -> Unit
) {
    val shape = RoundedCornerShape(20.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(SurfaceWhite)
            .border(1.dp, Line, shape)
            .padding(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .clip(RoundedCornerShape(13.dp))
                .background(LimeSoft),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.Settings,
                contentDescription = null,
                tint = Emerald,
                modifier = Modifier.size(20.dp)
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Eyebrow("SUBSCRIPTION")
            Spacer(Modifier.height(3.dp))
            Text(
                text = if (hasSubscriptionAccess) "Active plan" else "Free plan",
                color = Ink,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = if (hasSubscriptionAccess) "Paid classes unlocked" else "Upgrade for paid classes",
                color = Muted,
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        TextButton(onClick = onPlans) {
            Text("Manage", color = Emerald, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun ProfileHero(account: JSONObject) {
    val name = account.displayName()
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(26.dp))
            .background(Brush.linearGradient(listOf(ForestDeep, Forest, Color(0xFF14503C))))
            .padding(20.dp)
    ) {
        Box(
            Modifier
                .align(Alignment.TopEnd)
                .size(150.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.055f))
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                Modifier
                    .clip(CircleShape)
                    .border(2.dp, Color.White.copy(alpha = 0.35f), CircleShape)
                    .padding(2.dp)
            ) {
                Avatar(name = name, size = 62.dp)
            }
            Spacer(Modifier.width(14.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    text = name,
                    color = Color.White,
                    fontSize = 21.sp,
                    lineHeight = 26.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.4).sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(3.dp))
                Text(
                    text = account.optString("email"),
                    color = Color(0xFFCFE3D9),
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(8.dp))
                RoleBadge(role = account.optString("role"), onDark = true)
            }
        }
    }
}

@Composable
private fun AccountDetailsCard(account: JSONObject) {
    val shape = RoundedCornerShape(24.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(SurfaceWhite)
            .border(1.dp, Line, shape)
            .padding(18.dp)
    ) {
        Eyebrow("ACCOUNT DETAILS")
        Spacer(Modifier.height(14.dp))
        InfoLine(
            icon = Icons.Filled.Email,
            label = "Email",
            value = account.optString("email")
        )
        HorizontalDivider(
            modifier = Modifier.padding(vertical = 11.dp),
            color = Line
        )
        InfoLine(
            icon = Icons.Filled.Phone,
            label = "Phone",
            value = account.optString("phone_number").ifBlank { "Not added" }
        )
        HorizontalDivider(
            modifier = Modifier.padding(vertical = 11.dp),
            color = Line
        )
        InfoLine(
            icon = Icons.Filled.Person,
            label = "Account type",
            value = account.roleLabel()
        )
    }
}

@Composable
private fun InfoLine(icon: ImageVector, label: String, value: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier
                .size(36.dp)
                .clip(RoundedCornerShape(11.dp))
                .background(Soft),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = Emerald,
                modifier = Modifier.size(18.dp)
            )
        }
        Spacer(Modifier.width(11.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = label,
                color = Muted,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.3.sp
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = value,
                color = Ink,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
