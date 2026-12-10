package `in`.bsocio.longliv.core.designsystem

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val Emerald = Color(0xFF06483E)
val Teal = Color(0xFF087F68)
val Gold = Color(0xFFD9A441)
val Ivory = Color(0xFFFAF8F2)
val Mint = Color(0xFFEAF5EF)
val LongLivWhite = Color(0xFFFFFFFF)
val ForestText = Color(0xFF183C35)
val Success = Color(0xFF257A54)
val Warning = Color(0xFF9A6515)
val ErrorRed = Color(0xFFB3261E)

private val LightColors = lightColorScheme(
    primary = Emerald,
    onPrimary = LongLivWhite,
    primaryContainer = Mint,
    onPrimaryContainer = ForestText,
    secondary = Teal,
    onSecondary = LongLivWhite,
    tertiary = Gold,
    onTertiary = Color(0xFF2A1B00),
    background = Ivory,
    onBackground = ForestText,
    surface = LongLivWhite,
    onSurface = ForestText,
    surfaceVariant = Mint,
    onSurfaceVariant = Color(0xFF46615B),
    error = ErrorRed,
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF7DDBC3),
    onPrimary = Color(0xFF00382F),
    primaryContainer = Emerald,
    onPrimaryContainer = Mint,
    secondary = Color(0xFF82D7C1),
    tertiary = Color(0xFFF4C76B),
    background = Color(0xFF10201C),
    onBackground = Color(0xFFE2F1EB),
    surface = Color(0xFF172823),
    onSurface = Color(0xFFE2F1EB),
    surfaceVariant = Color(0xFF29433B),
    onSurfaceVariant = Color(0xFFC3D8D0),
)

private val LongLivTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Bold,
        fontSize = 34.sp,
        lineHeight = 40.sp,
    ),
    headlineLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Bold,
        fontSize = 30.sp,
        lineHeight = 36.sp,
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 24.sp,
        lineHeight = 30.sp,
    ),
    titleLarge = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
    ),
    titleMedium = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp,
    ),
    bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 24.sp),
    bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 20.sp),
    labelLarge = TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 14.sp),
)

@Composable
fun LongLivTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = LongLivTypography,
        content = content,
    )
}
