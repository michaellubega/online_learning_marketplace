package us.orion13.livelearn.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsTopHeight
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/* --------------------------------------------------------------------------
 * Splash
 * -------------------------------------------------------------------------- */

@Composable
fun BootScreen() {
    SystemBars(
        lightStatusBarIcons = true,
        lightNavigationBarIcons = true,
        navigationBar = ForestDeep
    )
    val transition = rememberInfiniteTransition(label = "boot")
    val pulse by transition.animateFloat(
        initialValue = 0.94f,
        targetValue = 1.04f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "boot-pulse"
    )
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(ForestDeep, Forest, Color(0xFF0E4A37)))),
        contentAlignment = Alignment.Center
    ) {
        Box(
            Modifier
                .align(Alignment.TopEnd)
                .offset(x = 80.dp, y = (-70).dp)
                .size(240.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.05f))
        )
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.scale(pulse)) {
                BrandMark(86.dp)
            }
            Spacer(Modifier.height(22.dp))
            Text(
                text = "LiveLearn",
                color = Color.White,
                fontSize = 28.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = (-0.5).sp
            )
            Spacer(Modifier.height(7.dp))
            Text(
                text = "LEARN  ·  CONNECT  ·  GROW",
                color = Lime,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 2.2.sp
            )
            Spacer(Modifier.height(34.dp))
            CircularProgressIndicator(
                modifier = Modifier.size(22.dp),
                color = Lime,
                strokeWidth = 2.dp
            )
        }
    }
}

/* --------------------------------------------------------------------------
 * Welcome / onboarding
 * -------------------------------------------------------------------------- */

@Composable
fun WelcomeScreen(
    notice: String,
    noticeIsError: Boolean,
    onSignIn: () -> Unit,
    onCreate: () -> Unit
) {
    SystemBars(
        lightStatusBarIcons = true,
        lightNavigationBarIcons = false,
        navigationBar = Paper
    )
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(ForestDeep, Forest, Color(0xFF0E4A37))))
    ) {
        Box(
            Modifier
                .align(Alignment.TopEnd)
                .offset(x = 80.dp, y = (-90).dp)
                .size(250.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.05f))
        )
        Box(
            Modifier
                .align(Alignment.TopStart)
                .offset(x = (-100).dp, y = 190.dp)
                .size(220.dp)
                .clip(CircleShape)
                .background(Lime.copy(alpha = 0.045f))
        )
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 26.dp)
            ) {
                Spacer(Modifier.height(22.dp))
                BrandLockup(
                    markSize = 46.dp,
                    titleColor = Color.White,
                    subtitleColor = Lime
                )
                Spacer(Modifier.height(38.dp))
                Text(
                    text = "Learn live.",
                    color = Color.White,
                    fontSize = 44.sp,
                    lineHeight = 46.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-1.8).sp
                )
                Text(
                    text = "Grow together.",
                    color = Lime,
                    fontSize = 44.sp,
                    lineHeight = 48.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-1.8).sp
                )
                Spacer(Modifier.height(16.dp))
                Text(
                    text = "Scheduled classes with one verified teacher for every subject, from S1 to S6.",
                    color = Color(0xFFCFE3D9),
                    fontSize = 15.sp,
                    lineHeight = 23.sp
                )
                Spacer(Modifier.height(24.dp))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    WelcomeChip("Live classes")
                    WelcomeChip("Verified teachers")
                    WelcomeChip("S1 – S6")
                }
                Spacer(Modifier.height(26.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(24.dp))
                        .background(Color.White.copy(alpha = 0.06f))
                        .border(1.dp, Color.White.copy(alpha = 0.13f), RoundedCornerShape(24.dp))
                        .padding(18.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        LiveDot(color = Lime, size = 7.dp)
                        Spacer(Modifier.width(7.dp))
                        Text(
                            text = "LIVE CLASSROOM",
                            color = Lime,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.2.sp
                        )
                        Spacer(Modifier.weight(1f))
                        Text(
                            text = "S1 – S6",
                            color = Color(0xFFCFE3D9),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.8.sp
                        )
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(
                        text = "One teacher. One subject. Every lesson.",
                        color = Color.White,
                        fontSize = 16.sp,
                        lineHeight = 21.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Join scheduled classes, follow your timetable and learn with your classmates in real time.",
                        color = Color(0xFFBFD6CB),
                        fontSize = 12.sp,
                        lineHeight = 18.sp
                    )
                }
                Spacer(Modifier.height(22.dp))
            }
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(topStart = 30.dp, topEnd = 30.dp))
                    .background(Paper)
                    .padding(horizontal = 24.dp, vertical = 20.dp)
                    .navigationBarsPadding()
            ) {
                if (notice.isNotBlank()) {
                    Notice(notice, noticeIsError)
                    Spacer(Modifier.height(12.dp))
                }
                GradientButton(text = "Sign in", onClick = onSignIn)
                Spacer(Modifier.height(9.dp))
                SecondaryButton(text = "Create an account", onClick = onCreate)
                Spacer(Modifier.height(13.dp))
                Text(
                    text = "Mathematics  ·  Biology  ·  Chemistry  ·  Physics",
                    modifier = Modifier.fillMaxWidth(),
                    color = MutedSoft,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.5.sp,
                    textAlign = TextAlign.Center
                )
            }
        }
    }
}

@Composable
private fun WelcomeChip(text: String) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(Color.White.copy(alpha = 0.08f))
            .border(1.dp, Color.White.copy(alpha = 0.14f), RoundedCornerShape(20.dp))
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            Modifier
                .size(5.dp)
                .clip(CircleShape)
                .background(Lime)
        )
        Spacer(Modifier.width(6.dp))
        Text(
            text = text,
            color = Color.White,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}

/* --------------------------------------------------------------------------
 * Sign in / register
 * -------------------------------------------------------------------------- */

@Composable
fun AuthScreen(
    mode: AuthMode,
    notice: String,
    noticeIsError: Boolean,
    busy: Boolean,
    onBack: () -> Unit,
    onSwitch: () -> Unit,
    onSubmit: (email: String, phone: String, password: String) -> Unit
) {
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf("") }
    val signingIn = mode == AuthMode.SignIn

    fun submit() {
        localError = ""
        val mail = email.trim()
        val number = phone.trim()
        if (mail.isBlank() || password.isBlank() ||
            (!signingIn && (number.isBlank() || confirm.isBlank()))
        ) {
            localError = "Please complete all fields."
            return
        }
        if (!android.util.Patterns.EMAIL_ADDRESS.matcher(mail).matches()) {
            localError = "Enter a valid email address."
            return
        }
        if (!signingIn) {
            if (number.count { it.isDigit() } < 9) {
                localError = "Enter a valid phone number."
                return
            }
            if (password.length < 8) {
                localError = "Password must be at least 8 characters."
                return
            }
            if (password != confirm) {
                localError = "The passwords do not match."
                return
            }
        }
        onSubmit(mail, number, password)
    }

    SystemBars(
        lightStatusBarIcons = true,
        lightNavigationBarIcons = false,
        navigationBar = Paper
    )
    BackHandler(onBack = onBack)

    Box(Modifier.fillMaxSize().background(Paper)) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .imePadding()
                .verticalScroll(rememberScrollState())
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Brush.verticalGradient(listOf(ForestDeep, Forest, Emerald)))
                    .statusBarsPadding()
                    .padding(horizontal = 20.dp, vertical = 6.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CircleIconButton(
                        icon = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Back",
                        tint = Color.White,
                        background = Color.White.copy(alpha = 0.10f),
                        onClick = onBack
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Back",
                        color = Color.White,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Spacer(Modifier.height(12.dp))
                BrandLockup(
                    markSize = 40.dp,
                    titleColor = Color.White,
                    subtitleColor = Lime
                )
                Spacer(Modifier.height(24.dp))
                Text(
                    text = if (signingIn) "Welcome back." else "Create your account.",
                    color = Color.White,
                    fontSize = 32.sp,
                    lineHeight = 37.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-1).sp
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    text = if (signingIn) {
                        "Sign in to your classes, timetable and live rooms."
                    } else {
                        "A learner account is your first step into LiveLearn."
                    },
                    color = Color(0xFFD3E5DC),
                    fontSize = 14.sp,
                    lineHeight = 21.sp
                )
                Spacer(Modifier.height(26.dp))
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
            ) {
                Spacer(Modifier.height(14.dp))
                val cardShape = RoundedCornerShape(26.dp)
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(cardShape)
                        .background(SurfaceWhite)
                        .border(1.dp, Line, cardShape)
                        .padding(20.dp)
                ) {
                    Text(
                        text = if (signingIn) "Sign in to continue" else "Start learning in minutes",
                        color = Ink,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = (-0.3).sp
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = if (signingIn) {
                            "Use the email and password tied to your LiveLearn account."
                        } else {
                            "Your account is created as a student. Teacher access is approved separately."
                        },
                        color = Muted,
                        fontSize = 12.sp,
                        lineHeight = 18.sp
                    )
                    Spacer(Modifier.height(18.dp))

                    if (notice.isNotBlank()) {
                        Notice(notice, noticeIsError)
                        Spacer(Modifier.height(14.dp))
                    }
                    if (localError.isNotBlank()) {
                        Notice(localError, true)
                        Spacer(Modifier.height(14.dp))
                    }

                    AuthField(
                        label = "Email address",
                        value = email,
                        onChange = { email = it; localError = "" },
                        hint = "name@example.com",
                        keyboard = KeyboardType.Email,
                        ime = ImeAction.Next,
                        leading = Icons.Filled.Email
                    )

                    if (!signingIn) {
                        Spacer(Modifier.height(14.dp))
                        AuthField(
                            label = "Mobile phone number",
                            value = phone,
                            onChange = { phone = it; localError = "" },
                            hint = "+256 7XX XXX XXX",
                            keyboard = KeyboardType.Phone,
                            ime = ImeAction.Next,
                            leading = Icons.Filled.Phone
                        )
                    }

                    Spacer(Modifier.height(14.dp))
                    AuthField(
                        label = "Password",
                        value = password,
                        onChange = { password = it; localError = "" },
                        hint = "At least 8 characters",
                        keyboard = KeyboardType.Password,
                        ime = if (signingIn) ImeAction.Done else ImeAction.Next,
                        leading = Icons.Filled.Lock,
                        secret = !showPassword,
                        onDone = if (signingIn) ::submit else null,
                        trailing = {
                            Text(
                                text = if (showPassword) "Hide" else "Show",
                                color = Emerald,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier
                                    .clickable(role = Role.Button) { showPassword = !showPassword }
                                    .padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    )

                    if (!signingIn) {
                        if (password.isNotBlank()) {
                            Spacer(Modifier.height(10.dp))
                            PasswordStrength(password)
                        }
                        Spacer(Modifier.height(14.dp))
                        AuthField(
                            label = "Confirm password",
                            value = confirm,
                            onChange = { confirm = it; localError = "" },
                            hint = "Repeat your password",
                            keyboard = KeyboardType.Password,
                            ime = ImeAction.Done,
                            leading = Icons.Filled.Lock,
                            secret = !showPassword,
                            onDone = ::submit
                        )
                    }

                    Spacer(Modifier.height(20.dp))
                    GradientButton(
                        text = if (signingIn) "Sign in" else "Create learner account",
                        busy = busy,
                        onClick = ::submit
                    )

                    Spacer(Modifier.height(16.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (signingIn) "New to LiveLearn?" else "Already registered?",
                            color = Muted,
                            fontSize = 13.sp
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = if (signingIn) "Create account" else "Sign in",
                            color = Emerald,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .clickable(enabled = !busy, role = Role.Button, onClick = onSwitch)
                                .padding(horizontal = 4.dp, vertical = 4.dp)
                        )
                    }
                }

                Spacer(Modifier.height(2.dp))
                Text(
                    text = if (signingIn) {
                        "Secure sign-in. Your credentials are never stored on this device."
                    } else {
                        "By continuing you agree to LiveLearn's learning terms and privacy policy."
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp),
                    color = MutedSoft,
                    fontSize = 11.sp,
                    lineHeight = 16.sp,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(28.dp))
            }
        }
        Box(
            Modifier
                .fillMaxWidth()
                .windowInsetsTopHeight(WindowInsets.statusBars)
                .background(ForestDeep)
        )
    }
}

@Composable
private fun PasswordStrength(password: String) {
    val checks = listOf(
        password.length >= 8,
        password.any { it.isDigit() },
        password.any { it.isUpperCase() },
        password.any { !it.isLetterOrDigit() }
    )
    val score = checks.count { it }
    val color = when {
        score <= 1 -> ErrorInk
        score == 2 -> Color(0xFFC46A12)
        score == 3 -> EmeraldBright
        else -> Emerald
    }
    val label = when {
        score <= 1 -> "Weak"
        score == 2 -> "Fair"
        score == 3 -> "Good"
        else -> "Strong"
    }
    Column(Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            repeat(4) { index ->
                Box(
                    Modifier
                        .weight(1f)
                        .height(4.dp)
                        .clip(CircleShape)
                        .background(if (index < score) color else Line)
                )
            }
        }
        Spacer(Modifier.height(6.dp))
        Text(
            text = "Password strength: $label",
            color = color,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold
        )
    }
}
