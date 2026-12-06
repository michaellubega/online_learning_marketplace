package us.orion13.livelearn.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/*
 * LiveLearn design tokens.
 *
 * The palette is built around a deep, calm forest green with a bright lime
 * highlight. Paper and white surfaces keep long reading sessions comfortable.
 */

val ForestDeep = Color(0xFF06251B)
val Forest = Color(0xFF0B3D2E)
val Emerald = Color(0xFF176B52)
val EmeraldBright = Color(0xFF1E8A68)
val Lime = Color(0xFFC8F169)
val LimeSoft = Color(0xFFEFFBD5)
val Paper = Color(0xFFF4F7F2)
val SurfaceWhite = Color(0xFFFFFFFF)
val Ink = Color(0xFF10201A)
val Muted = Color(0xFF65746D)
val MutedSoft = Color(0xFF8A968E)
val Line = Color(0xFFE2E8E0)
val Soft = Color(0xFFE8F1EB)
val FieldFill = Color(0xFFFBFCFA)
val Sand = Color(0xFFF3E7CF)
val Sky = Color(0xFFE3EDFB)
val Rose = Color(0xFFFBE7E3)
val Lavender = Color(0xFFEDE6FA)
val ErrorBg = Color(0xFFFFF0ED)
val ErrorInk = Color(0xFF9B382A)
val SuccessBg = Color(0xFFEDF8ED)
val SuccessInk = Color(0xFF28633B)

private val Colors = lightColorScheme(
    primary = Emerald,
    onPrimary = Color.White,
    primaryContainer = Soft,
    onPrimaryContainer = Forest,
    secondary = Lime,
    onSecondary = ForestDeep,
    background = Paper,
    onBackground = Ink,
    surface = SurfaceWhite,
    onSurface = Ink,
    surfaceVariant = Soft,
    onSurfaceVariant = Muted,
    outline = Line,
    error = ErrorInk,
    onError = Color.White,
    errorContainer = ErrorBg,
    onErrorContainer = ErrorInk
)

private val AppTypography = Typography(
    displayLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 44.sp,
        lineHeight = 48.sp,
        letterSpacing = (-1.4).sp
    ),
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 32.sp,
        lineHeight = 37.sp,
        letterSpacing = (-0.9).sp
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 26.sp,
        lineHeight = 31.sp,
        letterSpacing = (-0.6).sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        lineHeight = 26.sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 16.sp,
        lineHeight = 22.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 23.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 21.sp
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 14.sp,
        lineHeight = 18.sp
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 10.sp,
        lineHeight = 14.sp,
        letterSpacing = 1.1.sp
    )
)

@Composable
fun LiveLearnTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = Colors,
        typography = AppTypography,
        content = content
    )
}
