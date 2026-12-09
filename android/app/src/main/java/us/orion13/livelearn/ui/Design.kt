package us.orion13.livelearn.ui

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.autofill.AutofillNode
import androidx.compose.ui.autofill.AutofillType
import androidx.compose.ui.platform.LocalAutofill
import androidx.compose.ui.platform.LocalAutofillTree
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import org.json.JSONObject
import us.orion13.livelearn.R
import kotlin.math.abs

/* --------------------------------------------------------------------------
 * System chrome
 * -------------------------------------------------------------------------- */

private fun Context.findActivity(): Activity? {
    var current: Context? = this
    while (current is ContextWrapper) {
        if (current is Activity) return current
        current = current.baseContext
    }
    return null
}

@Composable
fun SystemBars(
    lightStatusBarIcons: Boolean,
    lightNavigationBarIcons: Boolean = false,
    navigationBar: Color = SurfaceWhite
) {
    val view = LocalView.current
    if (view.isInEditMode) return
    SideEffect {
        val window = view.context.findActivity()?.window ?: return@SideEffect
        window.statusBarColor = Color.Transparent.toArgb()
        window.navigationBarColor = navigationBar.toArgb()
        val controller = WindowCompat.getInsetsController(window, view)
        controller.isAppearanceLightStatusBars = !lightStatusBarIcons
        controller.isAppearanceLightNavigationBars = !lightNavigationBarIcons
    }
}

/* --------------------------------------------------------------------------
 * Brand
 * -------------------------------------------------------------------------- */

@Composable
fun BrandMark(size: Dp, modifier: Modifier = Modifier) {
    Image(
        painter = painterResource(R.drawable.livelearn_logo),
        contentDescription = "LiveLearn",
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(size * 0.29f))
    )
}

@Composable
fun BrandLockup(
    markSize: Dp = 40.dp,
    titleColor: Color = Ink,
    subtitleColor: Color = Muted,
    showTagline: Boolean = true
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        BrandMark(markSize)
        Spacer(Modifier.width(11.dp))
        Column {
            Text(
                text = "LiveLearn",
                color = titleColor,
                fontSize = 18.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = (-0.2).sp
            )
            if (showTagline) {
                Text(
                    text = "LEARN  ·  CONNECT  ·  GROW",
                    color = subtitleColor,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.2.sp
                )
            }
        }
    }
}

@Composable
fun Eyebrow(text: String, color: Color = Emerald, modifier: Modifier = Modifier) {
    Text(
        text = text,
        modifier = modifier,
        color = color,
        fontSize = 10.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = 1.3.sp
    )
}

private val avatarPalette = listOf(
    listOf(Emerald, Forest),
    listOf(Color(0xFF3B6EA5), Color(0xFF24476F)),
    listOf(Color(0xFF9A6A2F), Color(0xFF6D4720)),
    listOf(Color(0xFF7A5AA6), Color(0xFF513A73))
)

@Composable
fun Avatar(name: String, size: Dp = 44.dp, modifier: Modifier = Modifier) {
    val initials = name.trim()
        .split(" ")
        .filter { it.isNotBlank() }
        .take(2)
        .joinToString("") { it.take(1).uppercase() }
        .ifBlank { "L" }
    val palette = avatarPalette[abs(name.hashCode()) % avatarPalette.size]
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(Brush.linearGradient(palette)),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = initials,
            color = Color.White,
            fontSize = (size.value * 0.34f).sp,
            fontWeight = FontWeight.ExtraBold
        )
    }
}

@Composable
fun LiveDot(color: Color = Lime, size: Dp = 8.dp) {
    val transition = rememberInfiniteTransition(label = "live-pulse")
    val alpha by transition.animateFloat(
        initialValue = 1f,
        targetValue = 0.25f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 900, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "live-alpha"
    )
    Box(
        Modifier
            .size(size)
            .clip(CircleShape)
            .background(color.copy(alpha = alpha))
    )
}

/* --------------------------------------------------------------------------
 * Buttons
 * -------------------------------------------------------------------------- */

@Composable
fun GradientButton(
    text: String,
    busy: Boolean = false,
    enabled: Boolean = true,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val shape = RoundedCornerShape(18.dp)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(56.dp)
            .clip(shape)
            .background(Brush.horizontalGradient(listOf(Emerald, Forest)))
            .clickable(
                enabled = enabled && !busy,
                role = Role.Button,
                onClick = onClick
            ),
        contentAlignment = Alignment.Center
    ) {
        if (busy) {
            CircularProgressIndicator(
                modifier = Modifier.size(20.dp),
                color = Color.White,
                strokeWidth = 2.dp
            )
        } else {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = text,
                    color = Color.White,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.1.sp
                )
                Spacer(Modifier.width(8.dp))
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = null,
                    tint = Lime,
                    modifier = Modifier.size(18.dp)
                )
            }
        }
    }
}

@Composable
fun PrimaryButton(
    text: String,
    busy: Boolean = false,
    enabled: Boolean = true,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Button(
        onClick = onClick,
        enabled = enabled && !busy,
        modifier = modifier
            .fillMaxWidth()
            .height(54.dp),
        shape = RoundedCornerShape(18.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Emerald,
            contentColor = Color.White,
            disabledContainerColor = Emerald.copy(alpha = 0.5f),
            disabledContentColor = Color.White
        )
    ) {
        if (busy) {
            CircularProgressIndicator(
                modifier = Modifier.size(19.dp),
                color = Color.White,
                strokeWidth = 2.dp
            )
        } else {
            Text(text = text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun SecondaryButton(
    text: String,
    enabled: Boolean = true,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .height(54.dp),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, Color(0xFFB9C9BF)),
        colors = ButtonDefaults.outlinedButtonColors(
            contentColor = Forest,
            disabledContentColor = Muted
        )
    ) {
        Text(text = text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun SmallActionButton(
    text: String,
    filled: Boolean,
    onClick: () -> Unit
) {
    if (filled) {
        Button(
            onClick = onClick,
            modifier = Modifier.height(40.dp),
            shape = RoundedCornerShape(13.dp),
            contentPadding = PaddingValues(horizontal = 16.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = Emerald,
                contentColor = Color.White
            )
        ) {
            Text(text = text, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    } else {
        OutlinedButton(
            onClick = onClick,
            modifier = Modifier.height(40.dp),
            shape = RoundedCornerShape(13.dp),
            contentPadding = PaddingValues(horizontal = 16.dp),
            border = BorderStroke(1.dp, Line),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = Forest)
        ) {
            Text(text = text, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun CircleIconButton(
    icon: ImageVector,
    contentDescription: String,
    tint: Color = Ink,
    background: Color = Color.Transparent,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(40.dp)
            .clip(CircleShape)
            .background(background)
            .clickable(role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = tint,
            modifier = Modifier.size(21.dp)
        )
    }
}

/* --------------------------------------------------------------------------
 * Inputs
 * -------------------------------------------------------------------------- */

@Composable
fun AuthField(
    label: String,
    value: String,
    onChange: (String) -> Unit,
    hint: String,
    keyboard: KeyboardType,
    ime: ImeAction,
    leading: ImageVector? = null,
    secret: Boolean = false,
    onDone: (() -> Unit)? = null,
    trailing: @Composable (() -> Unit)? = null,
    autofillTypes: List<AutofillType> = emptyList()
) {
    val autofill = LocalAutofill.current
    val autofillTree = LocalAutofillTree.current
    val autofillNode = remember(autofillTypes) {
        if (autofillTypes.isEmpty()) null else AutofillNode(autofillTypes = autofillTypes, onFill = onChange)
    }
    if (autofillNode != null) {
        DisposableEffect(autofillNode) {
            autofillTree.children[autofillNode.id] = autofillNode
            onDispose { autofillTree.children.remove(autofillNode.id) }
        }
    }
    Column(Modifier.fillMaxWidth()) {
        Text(
            text = label,
            color = Color(0xFF45544B),
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold
        )
        Spacer(Modifier.height(6.dp))
        val leadingIcon: (@Composable () -> Unit)? = if (leading == null) {
            null
        } else {
            {
                Icon(
                    imageVector = leading,
                    contentDescription = null,
                    tint = Muted,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
        OutlinedTextField(
            value = value,
            onValueChange = onChange,
            modifier = Modifier.fillMaxWidth().then(
                if (autofillNode == null) Modifier else Modifier
                    .onFocusChanged { focus ->
                        if (focus.isFocused) autofill?.requestAutofillForNode(autofillNode)
                        else autofill?.cancelAutofillForNode(autofillNode)
                    }
                    .onGloballyPositioned { autofillNode.boundingBox = it.boundsInWindow() }
            ),
            placeholder = { Text(hint, color = MutedSoft, fontSize = 14.sp) },
            singleLine = true,
            shape = RoundedCornerShape(16.dp),
            leadingIcon = leadingIcon,
            trailingIcon = trailing,
            visualTransformation = if (secret) PasswordVisualTransformation() else VisualTransformation.None,
            keyboardOptions = KeyboardOptions(keyboardType = keyboard, imeAction = ime, autoCorrect = !secret && keyboard != KeyboardType.Email),
            keyboardActions = KeyboardActions(onDone = { onDone?.invoke() }),
            textStyle = TextStyle(
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
                color = Ink
            ),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = Emerald,
                unfocusedBorderColor = Line,
                focusedContainerColor = FieldFill,
                unfocusedContainerColor = FieldFill,
                cursorColor = Emerald,
                focusedTextColor = Ink,
                unfocusedTextColor = Ink,
                focusedPlaceholderColor = MutedSoft,
                unfocusedPlaceholderColor = MutedSoft,
                focusedLeadingIconColor = Emerald,
                unfocusedLeadingIconColor = Muted
            )
        )
    }
}

@Composable
fun SearchField(
    value: String,
    onChange: (String) -> Unit,
    hint: String = "Search classes or subjects"
) {
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        modifier = Modifier.fillMaxWidth(),
        placeholder = { Text(hint, color = MutedSoft, fontSize = 14.sp) },
        singleLine = true,
        shape = RoundedCornerShape(18.dp),
        leadingIcon = {
            Icon(
                imageVector = Icons.Filled.Search,
                contentDescription = null,
                tint = Muted,
                modifier = Modifier.size(20.dp)
            )
        },
        trailingIcon = if (value.isBlank()) {
            null
        } else {
            {
                Icon(
                    imageVector = Icons.Filled.Clear,
                    contentDescription = "Clear search",
                    tint = Muted,
                    modifier = Modifier
                        .size(20.dp)
                        .clickable(role = Role.Button) { onChange("") }
                )
            }
        },
        textStyle = TextStyle(
            fontSize = 15.sp,
            fontWeight = FontWeight.Medium,
            color = Ink
        ),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = Emerald,
            unfocusedBorderColor = Line,
            focusedContainerColor = SurfaceWhite,
            unfocusedContainerColor = SurfaceWhite,
            cursorColor = Emerald,
            focusedTextColor = Ink,
            unfocusedTextColor = Ink,
            focusedPlaceholderColor = MutedSoft,
            unfocusedPlaceholderColor = MutedSoft
        )
    )
}

/* --------------------------------------------------------------------------
 * Feedback + labels
 * -------------------------------------------------------------------------- */

@Composable
fun Notice(text: String, error: Boolean) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(if (error) ErrorBg else SuccessBg)
            .padding(14.dp),
        verticalAlignment = Alignment.Top
    ) {
        Icon(
            imageVector = if (error) Icons.Filled.Warning else Icons.Filled.CheckCircle,
            contentDescription = null,
            tint = if (error) ErrorInk else SuccessInk,
            modifier = Modifier
                .padding(top = 1.dp)
                .size(18.dp)
        )
        Spacer(Modifier.width(10.dp))
        Text(
            text = text,
            color = if (error) ErrorInk else SuccessInk,
            fontSize = 13.sp,
            lineHeight = 19.sp,
            fontWeight = FontWeight.Medium
        )
    }
}

@Composable
fun SubjectBadge(subject: String, accent: Color = subjectColor(subject)) {
    Text(
        text = subject.uppercase(),
        color = accent,
        fontSize = 9.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = 0.8.sp,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(accent.copy(alpha = 0.11f))
            .padding(horizontal = 9.dp, vertical = 5.dp)
    )
}

@Composable
fun AccessPill(free: Boolean) {
    Text(
        text = if (free) "FREE" else "SUBSCRIBERS",
        color = if (free) Emerald else Muted,
        fontSize = 8.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = 0.6.sp,
        maxLines = 1,
        modifier = Modifier
            .clip(RoundedCornerShape(7.dp))
            .background(if (free) LimeSoft else Color(0xFFF2F4F1))
            .padding(horizontal = 7.dp, vertical = 4.dp)
    )
}

@Composable
fun StatusPill(text: String, live: Boolean) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(if (live) Soft else Color(0xFFF2F4F1))
            .padding(horizontal = 9.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (live) {
            LiveDot(color = Emerald, size = 6.dp)
            Spacer(Modifier.width(5.dp))
        }
        Text(
            text = text,
            color = if (live) Emerald else Muted,
            fontSize = 9.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.6.sp
        )
    }
}

@Composable
fun RoleBadge(role: String, onDark: Boolean = false) {
    Text(
        text = roleLabel(role),
        color = if (onDark) ForestDeep else Emerald,
        fontSize = 10.sp,
        fontWeight = FontWeight.Bold,
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(if (onDark) Lime else Soft)
            .padding(horizontal = 10.dp, vertical = 5.dp)
    )
}

/* --------------------------------------------------------------------------
 * Layout building blocks
 * -------------------------------------------------------------------------- */

@Composable
fun SectionHeader(
    title: String,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = title,
            color = Ink,
            fontSize = 17.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = (-0.2).sp,
            modifier = Modifier.weight(1f)
        )
        if (actionLabel != null && onAction != null) {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .clickable(role = Role.Button, onClick = onAction)
                    .padding(horizontal = 6.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = actionLabel,
                    color = Emerald,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(Modifier.width(4.dp))
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = null,
                    tint = Emerald,
                    modifier = Modifier.size(14.dp)
                )
            }
        }
    }
}

@Composable
fun ScreenHeading(title: String, subtitle: String) {
    Column(Modifier.fillMaxWidth()) {
        Text(
            text = title,
            color = Ink,
            fontSize = 28.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = (-0.8).sp
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = subtitle,
            color = Muted,
            fontSize = 14.sp,
            lineHeight = 21.sp
        )
    }
}

@Composable
fun FilterPill(text: String, selected: Boolean, onClick: () -> Unit) {
    val shape = RoundedCornerShape(20.dp)
    Box(
        modifier = Modifier
            .clip(shape)
            .background(if (selected) Forest else SurfaceWhite)
            .border(1.dp, if (selected) Forest else Line, shape)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = 15.dp, vertical = 9.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            color = if (selected) Color.White else Muted,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
fun EmptyState(
    title: String,
    detail: String,
    icon: ImageVector = Icons.Filled.Info,
    accent: Color = Emerald,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(SurfaceWhite)
            .border(1.dp, Line, RoundedCornerShape(24.dp))
            .padding(horizontal = 22.dp, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .size(56.dp)
                .clip(CircleShape)
                .background(accent.copy(alpha = 0.10f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(25.dp)
            )
        }
        Spacer(Modifier.height(16.dp))
        Text(
            text = title,
            color = Ink,
            fontSize = 17.sp,
            fontWeight = FontWeight.ExtraBold,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(7.dp))
        Text(
            text = detail,
            color = Muted,
            fontSize = 13.sp,
            lineHeight = 19.sp,
            textAlign = TextAlign.Center
        )
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.height(18.dp))
            SecondaryButton(
                text = actionLabel,
                modifier = Modifier.fillMaxWidth(0.75f),
                onClick = onAction
            )
        }
    }
}

/* --------------------------------------------------------------------------
 * Lesson surfaces
 * -------------------------------------------------------------------------- */

@Composable
fun LessonCard(
    item: JSONObject,
    account: JSONObject,
    hasSubscriptionAccess: Boolean = false,
    onOpen: (String) -> Unit,
    emphasize: Boolean = false,
    now: Long = System.currentTimeMillis(),
    onUnavailable: (String) -> Unit = {}
) {
    val live = item.isLive(now)
    val isOwner = item.isOwnedBy(account)
    val joinable = item.isJoinable(now) || (isOwner && item.isAvailable(now))
    val free = item.isFreeAccess()
    val subject = item.subjectName()
    val accent = subjectColor(subject)
    val shape = RoundedCornerShape(24.dp)
    val id = item.optString("id")
    val status = when {
        live -> "LIVE"
        joinable -> "OPEN NOW"
        else -> item.statusLabel().ifBlank { "SCHEDULED" }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(
                elevation = if (emphasize) 9.dp else 1.dp,
                shape = shape,
                ambientColor = Color(0x16000000),
                spotColor = Color(0x16000000)
            )
            .clip(shape)
            .background(SurfaceWhite)
            .border(
                width = 1.dp,
                color = if (emphasize || joinable) accent.copy(alpha = 0.42f) else Line,
                shape = shape
            )
            .padding(18.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            SubjectBadge(subject, accent)
            Spacer(Modifier.weight(1f))
            StatusPill(text = status, live = live || joinable)
        }
        Spacer(Modifier.height(13.dp))
        Text(
            text = item.lessonTitle(),
            color = Ink,
            fontSize = 17.sp,
            lineHeight = 23.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = (-0.2).sp
        )
        Spacer(Modifier.height(8.dp))
        val bits = listOfNotNull(
            prettyWhen(item.startsAt()).takeIf { it.isNotBlank() },
            item.durationLabel().takeIf { it.isNotBlank() }
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(
                imageVector = Icons.Filled.DateRange,
                contentDescription = null,
                tint = Muted,
                modifier = Modifier.size(14.dp)
            )
            Spacer(Modifier.width(6.dp))
            Text(
                text = bits.joinToString("  ·  "),
                color = Muted,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Spacer(Modifier.width(8.dp))
            AccessPill(free)
        }
        Spacer(Modifier.height(16.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (live || joinable) {
                    LiveDot(color = Emerald, size = 7.dp)
                    Spacer(Modifier.width(6.dp))
                }
                Text(
                    text = when {
                        live -> "In session now"
                        joinable -> "Opening now"
                        else -> "Scheduled class"
                    },
                    color = if (live || joinable) Emerald else Muted,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Spacer(Modifier.weight(1f))
            when {
                joinable -> SmallActionButton(
                    text = if (isOwner || free || hasSubscriptionAccess) "Join class" else "Unlock lesson",
                    filled = true,
                    onClick = { if (id.isNotBlank()) onOpen(id) }
                )
                else -> SmallActionButton(
                    text = "Opens soon",
                    filled = false,
                    onClick = {
                        onUnavailable("This classroom opens 15 minutes before the lesson starts.")
                    }
                )
            }
        }
    }
}

@Composable
fun CompactLessonRow(
    item: JSONObject,
    account: JSONObject,
    hasSubscriptionAccess: Boolean = false,
    onOpen: (String) -> Unit,
    timeMode: Boolean = false,
    now: Long = System.currentTimeMillis(),
    onUnavailable: (String) -> Unit = {}
) {
    val live = item.isLive(now)
    val isOwner = item.isOwnedBy(account)
    val joinable = item.isJoinable(now) || (isOwner && item.isAvailable(now))
    val free = item.isFreeAccess()
    val subject = item.subjectName()
    val accent = subjectColor(subject)
    val id = item.optString("id")
    val shape = RoundedCornerShape(20.dp)
    val access = when {
        free -> "Free"
        isOwner -> "Your classroom"
        hasSubscriptionAccess -> "Subscription active"
        else -> "Unlock lesson"
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(SurfaceWhite)
            .border(1.dp, if (live || joinable) accent.copy(alpha = 0.38f) else Line, shape)
            .clickable(role = Role.Button) {
                if (id.isBlank()) return@clickable
                if (joinable) onOpen(id)
                else onUnavailable("This classroom opens 15 minutes before the lesson starts.")
            }
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(
            modifier = Modifier
                .width(50.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(accent.copy(alpha = 0.10f))
                .padding(vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            if (timeMode) {
                Text(
                    text = timeLabel(item.startsAt()).ifBlank { "--:--" },
                    color = accent,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.ExtraBold
                )
                Text(
                    text = item.durationLabel().ifBlank { "class" },
                    color = accent.copy(alpha = 0.75f),
                    fontSize = 8.sp,
                    fontWeight = FontWeight.Bold
                )
            } else {
                Text(
                    text = dayNumber(item.startsAt()),
                    color = accent,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.ExtraBold
                )
                Text(
                    text = monthShort(item.startsAt()),
                    color = accent.copy(alpha = 0.75f),
                    fontSize = 8.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.8.sp
                )
            }
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = subject.uppercase(),
                color = accent,
                fontSize = 8.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.8.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(3.dp))
            Text(
                text = item.lessonTitle(),
                color = Ink,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            val topicLabel = listOf(item.optString("topic"), item.optString("subtopic")).filter { it.isNotBlank() }.joinToString(" · ")
            if (topicLabel.isNotBlank()) {
                Spacer(Modifier.height(2.dp))
                Text(topicLabel, color = Muted, fontSize = 9.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Spacer(Modifier.height(3.dp))
            Text(
                text = if (timeMode) {
                    access
                } else {
                    listOfNotNull(
                        timeLabel(item.startsAt()).takeIf { it.isNotBlank() },
                        item.durationLabel().takeIf { it.isNotBlank() },
                        access
                    ).joinToString("  ·  ")
                },
                color = if (free) Emerald else Muted,
                fontSize = 10.sp,
                fontWeight = if (free) FontWeight.Bold else FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Spacer(Modifier.width(8.dp))
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(CircleShape)
                .background(if (live || joinable) Soft else Paper),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = if (live || joinable) Icons.Filled.PlayArrow else Icons.AutoMirrored.Filled.ArrowForward,
                contentDescription = null,
                tint = if (live || joinable) Emerald else Muted,
                modifier = Modifier.size(17.dp)
            )
        }
    }
}

/* --------------------------------------------------------------------------
 * App chrome
 * -------------------------------------------------------------------------- */

private data class BottomDestination(val label: String, val icon: ImageVector)

private val bottomDestinations = listOf(
    BottomDestination("Home", Icons.Filled.Home),
    BottomDestination("Classes", Icons.AutoMirrored.Filled.List),
    BottomDestination("Timetable", Icons.Filled.DateRange),
    BottomDestination("Live", Icons.Filled.PlayArrow),
    BottomDestination("Profile", Icons.Filled.Person)
)

private fun tabSubtitle(tab: String): String = when (tab) {
    "Home" -> "YOUR LEARNING SPACE"
    "Classes" -> "LEARNING LIBRARY"
    "Timetable" -> "YOUR WEEK"
    "Live" -> "LIVE CLASSROOMS"
    else -> "YOUR ACCOUNT"
}

@Composable
fun AppTopBar(
    tab: String,
    account: JSONObject,
    onProfile: (() -> Unit)? = null
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        BrandMark(38.dp)
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = "LiveLearn",
                color = Ink,
                fontSize = 18.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = (-0.3).sp
            )
            Text(
                text = tabSubtitle(tab),
                color = Muted,
                fontSize = 9.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.1.sp
            )
        }
        if (onProfile != null) {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .clickable(role = Role.Button, onClick = onProfile)
                    .padding(2.dp)
            ) {
                Avatar(account.displayName(), size = 40.dp)
            }
        }
    }
}

@Composable
fun AppBottomBar(tab: String, onTab: (String) -> Unit) {
    val haptics = LocalHapticFeedback.current
    Surface(color = SurfaceWhite, shadowElevation = 22.dp, tonalElevation = 0.dp) {
        Column(
            modifier = Modifier.fillMaxWidth().navigationBarsPadding(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                bottomDestinations.forEach { destination ->
                    val selected = destination.label == tab
                    Column(
                        modifier = Modifier.weight(1f)
                            .clip(RoundedCornerShape(16.dp))
                            .clickable(role = Role.Button) {
                                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onTab(destination.label)
                            }
                            .padding(vertical = 5.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(
                            modifier = Modifier.height(30.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (selected) Soft else Color.Transparent)
                                .padding(horizontal = 14.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = destination.icon,
                                contentDescription = destination.label,
                                tint = if (selected) Emerald else Muted,
                                modifier = Modifier.size(21.dp)
                            )
                        }
                        Spacer(Modifier.height(3.dp))
                        Text(
                            text = destination.label,
                            color = if (selected) Emerald else Muted,
                            fontSize = 10.sp,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                        )
                    }
                }
            }
            PoweredByOrion()
        }
    }
}

@Composable
fun ActionCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accent: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier = modifier
            .height(112.dp)
            .clip(shape)
            .background(SurfaceWhite)
            .border(1.dp, Line, shape)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(14.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(accent.copy(alpha = 0.12f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(19.dp)
            )
        }
        Column {
            Text(
                text = title,
                color = Ink,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = subtitle,
                color = Muted,
                fontSize = 11.sp,
                lineHeight = 15.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}


@Composable
fun PoweredByOrion() {
    val uriHandler = LocalUriHandler.current
    Row(
        modifier = Modifier.padding(bottom = 5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text("Powered by", color = MutedSoft, fontSize = 9.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.width(4.dp))
        Text(
            text = "Orion13 ↗",
            modifier = Modifier.clickable { uriHandler.openUri("https://orion13.us") }.padding(vertical = 4.dp),
            color = Emerald,
            fontSize = 9.sp,
            fontWeight = FontWeight.Bold
        )
    }
}
