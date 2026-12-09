package us.orion13.livelearn.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

/* --------------------------------------------------------------------------
 * Subscription plans
 *
 * The classroom and lesson list surface "View plans" instead of leaving the
 * app. Plan amounts come from the backend subscription status response so the
 * native screen and the web stay in agreement.
 * -------------------------------------------------------------------------- */

private val planPadding = PaddingValues(start = 20.dp, top = 8.dp, end = 20.dp, bottom = 32.dp)

private data class PlanOption(val months: Int, val amount: Long, val currency: String)

private fun readPlans(raw: JSONArray): List<PlanOption> {
    val options = buildList {
        for (index in 0 until raw.length()) {
            val plan = raw.optJSONObject(index) ?: continue
            val months = plan.optInt("months")
            if (months <= 0) continue
            add(
                PlanOption(
                    months = months,
                    amount = plan.optLong("amount"),
                    currency = plan.optString("currency").ifBlank { "UGX" }
                )
            )
        }
    }
    if (options.isNotEmpty()) return options
    // Keep the screen useful if the status request has not returned yet.
    return listOf(
        PlanOption(1, 50_000L, "UGX"),
        PlanOption(2, 100_000L, "UGX")
    )
}

private fun planLabel(months: Int): String = when (months) {
    1 -> "1 month"
    2 -> "2 months"
    else -> "$months months"
}

private fun money(amount: Long, currency: String): String {
    val formatted = NumberFormat.getNumberInstance(Locale.getDefault()).format(amount)
    return "$currency $formatted"
}

@Composable
fun PlansScreen(
    plans: JSONArray,
    status: JSONObject,
    hasAccess: Boolean,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onMessage: (String) -> Unit
) {
    SystemBars(
        lightStatusBarIcons = false,
        lightNavigationBarIcons = false,
        navigationBar = Paper
    )
    BackHandler(onBack = onBack)

    val options = readPlans(plans)
    val subscription = status.optJSONObject("subscription")
    val endsOn = subscription?.optString("ends_on").orEmpty()
    val isVip = status.optBoolean("is_vip")

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper)
            .statusBarsPadding(),
        contentPadding = planPadding,
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                CircleIconButton(
                    icon = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Back",
                    onClick = onBack
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "Plans",
                    color = Ink,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
        }
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(26.dp))
                    .background(Brush.linearGradient(listOf(ForestDeep, Forest, Color(0xFF14503C))))
            ) {
                Box(
                    Modifier
                        .align(Alignment.TopEnd)
                        .offset(x = 40.dp, y = (-42).dp)
                        .size(150.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.06f))
                )
                Column(Modifier.padding(22.dp)) {
                    Text(
                        text = "LIVELEARN MEMBERSHIP",
                        color = Lime,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.1.sp
                    )
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = "Every class.\nOne plan.",
                        color = Color.White,
                        fontSize = 28.sp,
                        fontWeight = FontWeight.ExtraBold,
                        lineHeight = 32.sp,
                        letterSpacing = (-0.7).sp
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "Paid classes unlocked. Free classes stay open.",
                        color = Color(0xFFC9D7CF),
                        fontSize = 12.sp,
                        lineHeight = 18.sp
                    )
                }
            }
        }
        item {
            val active = hasAccess
            val shape = RoundedCornerShape(20.dp)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(if (active) SuccessBg else SurfaceWhite)
                    .border(1.dp, if (active) Color(0xFFCDE7D3) else Line, shape)
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .background(if (active) Color(0xFFD9F0DE) else Soft),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (active) Icons.Filled.CheckCircle else Icons.Filled.Info,
                        contentDescription = null,
                        tint = if (active) SuccessInk else Emerald,
                        modifier = Modifier.size(21.dp)
                    )
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        text = when {
                            isVip -> "VIP active"
                            active -> "Plan active"
                            else -> "Free plan"
                        },
                        color = if (active) SuccessInk else Ink,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Spacer(Modifier.height(3.dp))
                    Text(
                        text = if (active && endsOn.isNotBlank()) {
                            "Until $endsOn"
                        } else if (active) {
                            "Paid classes unlocked"
                        } else {
                            "Free classes stay open"
                        },
                        color = Muted,
                        fontSize = 11.sp,
                        lineHeight = 16.sp
                    )
                }
            }
        }
        item {
            SectionHeader(title = "Choose a plan")
        }
        options.forEach { option ->
            item(key = "plan-${option.months}") {
                PlanCard(
                    option = option,
                    highlighted = option.months == 2,
                    onChoose = {
                        onMessage("Checkout unavailable. Contact LiveLearn to activate.")
                    }
                )
            }
        }
        item {
            val shape = RoundedCornerShape(18.dp)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(SurfaceWhite)
                    .border(1.dp, Line, shape)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Filled.Info,
                    contentDescription = null,
                    tint = Emerald,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(Modifier.width(10.dp))
                Text(
                    text = "Contact LiveLearn to activate.",
                    modifier = Modifier.weight(1f),
                    color = Muted,
                    fontSize = 11.sp
                )
                TextButton(onClick = onRefresh) { Text("Refresh", color = Emerald, fontWeight = FontWeight.Bold) }
            }
        }
        item { PoweredByOrion() }
    }
}

@Composable
private fun PlanCard(
    option: PlanOption,
    highlighted: Boolean,
    onChoose: () -> Unit
) {
    val shape = RoundedCornerShape(24.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(SurfaceWhite)
            .border(
                width = if (highlighted) 2.dp else 1.dp,
                color = if (highlighted) Lime else Line,
                shape = shape
            )
            .padding(18.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(
                    text = planLabel(option.months),
                    color = Ink,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
            if (highlighted) {
                Text(
                    text = "BEST VALUE",
                    color = Forest,
                    fontSize = 8.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.6.sp,
                    modifier = Modifier
                        .clip(RoundedCornerShape(7.dp))
                        .background(LimeSoft)
                        .padding(horizontal = 8.dp, vertical = 5.dp)
                )
            }
        }
        Spacer(Modifier.height(8.dp))
        Text(
            text = money(option.amount, option.currency),
            color = Forest,
            fontSize = 28.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = (-0.5).sp
        )
        Spacer(Modifier.height(14.dp))
        GradientButton(text = "Choose plan", onClick = onChoose)
    }
}
