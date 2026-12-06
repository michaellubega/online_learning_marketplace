package us.orion13.livelearn

import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.*
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.setPadding
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

private const val API = "https://learning-marketplace-api-v2.onrender.com/api/v1"
private const val PREFS = "livelearn_session"

class MainActivity : AppCompatActivity() {
    private val purple = Color.rgb(101, 48, 188)
    private val ink = Color.rgb(35, 29, 48)
    private val muted = Color.rgb(117, 111, 130)
    private val bg = Color.rgb(247, 245, 252)
    private val line = Color.rgb(235, 230, 243)
    private val lavender = Color.rgb(242, 236, 252)
    private lateinit var root: LinearLayout
    private var token = ""
    private var refresh = ""
    private var account = JSONObject()
    private var lessons = JSONArray()
    private var tab = "Home"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = bg
        window.navigationBarColor = Color.WHITE
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        token = prefs.getString("access", "") ?: ""
        refresh = prefs.getString("refresh", "") ?: ""
        if (token.isBlank()) welcome() else loadAccount()
    }

    private fun shell(): LinearLayout {
        root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(bg) }
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets -> view.setPadding(0, insets.getInsets(WindowInsetsCompat.Type.statusBars()).top, 0, 0); insets }
        setContentView(root)
        ViewCompat.requestApplyInsets(root)
        return root
    }

    private fun welcome(error: String = "") {
        shell()
        val s = ScrollView(this)
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_VERTICAL; setPadding(26, 30, 26, 30); minimumHeight = resources.displayMetrics.heightPixels }
        box.addView(label("L", 30f, Color.WHITE, true).apply { gravity = Gravity.CENTER; setBackgroundColor(purple); setPadding(0, 12, 0, 12); layoutParams = LinearLayout.LayoutParams(58, 58) })
        box.addView(label("LIVELEARN", 12f, purple, true).apply { setPadding(0, 34, 0, 8); letterSpacing = .18f })
        box.addView(label("Your learning.\nOne focused space.", 34f, ink, true).apply { setPadding(0, 0, 0, 12) })
        box.addView(label("Classes, teachers and learning tools — organised in one mobile experience.", 15f, muted).apply { setPadding(0, 0, 0, 26) })
        if (error.isNotBlank()) box.addView(label(error, 13f, Color.RED).apply { setPadding(0, 0, 0, 12) })
        box.addView(button("Sign in") { login() }, full().apply { bottomMargin = 12 })
        box.addView(outline("Create account") { register() }, full())
        s.addView(box); root.addView(s, LinearLayout.LayoutParams(-1, 0, 1f))
    }

    private fun login(error: String = "") {
        authForm("Welcome back", "Sign in to continue learning.", listOf("Email address", "Password"), error, "Sign in") { values ->
            call("POST", "/auth/token/", JSONObject().put("email", values[0].trim().lowercase()).put("password", values[1]), false) { data ->
                val newAccess = data.optString("access")
                val newRefresh = data.optString("refresh")
                if (newAccess.isBlank()) {
                    toast("The server did not return a sign-in token. Please try again.")
                    return@call
                }
                token = newAccess
                refresh = newRefresh
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("access", token).putString("refresh", refresh).apply()
                loadAccount()
            }
        }
    }

    private fun register() {
        authForm("Create account", "Start learning with LiveLearn.", listOf("Email address", "Phone number", "Password"), "", "Create account") { v ->
            call("POST", "/auth/register/", JSONObject().put("email", v[0]).put("phone_number", v[1]).put("password", v[2]), false) {
                login("Your account is ready. Sign in to continue.")
            }
        }
    }

    private fun authForm(title: String, subtitle: String, fields: List<String>, error: String, submit: String, done: (List<String>) -> Unit) {
        shell()
        val scroll = ScrollView(this).apply { isFillViewport = true; clipToPadding = false }
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 22, 24, 24)
            gravity = Gravity.CENTER_HORIZONTAL
        }

        val brandRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val mark = ImageView(this).apply {
            setImageResource(R.drawable.livelearn_logo)
            scaleType = ImageView.ScaleType.FIT_CENTER
            contentDescription = "LiveLearn logo"
        }
        brandRow.addView(mark, LinearLayout.LayoutParams(56, 56))
        val brandText = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(12, 0, 0, 0) }
        brandText.addView(label("LiveLearn", 19f, ink, true))
        brandText.addView(label("LEARN • CONNECT • GROW", 9f, muted, true))
        brandRow.addView(brandText)
        box.addView(brandRow, full().apply { bottomMargin = 26 })

        box.addView(textAction("←  Back") { welcome() }.apply { setPadding(0, 4, 0, 18) })
        box.addView(label(title, 31f, ink, true).apply { setPadding(0, 0, 0, 7) })
        box.addView(label(subtitle, 15f, muted).apply { setPadding(0, 0, 0, 22) })

        if (error.isNotBlank()) {
            val notice = TextView(this).apply {
                text = error; textSize = 13f; setTextColor(Color.rgb(153, 39, 64))
                setPadding(14, 12, 14, 12)
                background = rounded(Color.rgb(255, 239, 243), Color.rgb(248, 202, 213))
            }
            box.addView(notice, full().apply { bottomMargin = 14 })
        }

        val inputs = mutableListOf<EditText>()
        fields.forEach { field ->
            box.addView(label(field, 13f, ink, true).apply { setPadding(0, 10, 0, 7) })
            val input = EditText(this).apply {
                hint = when(field) { "Email address" -> "name@example.com"; "Phone number" -> "+256 7XX XXX XXX"; else -> "Enter your password" }
                textSize = 15f
                setTextColor(ink)
                setHintTextColor(Color.rgb(153, 148, 163))
                setSingleLine(true)
                setPadding(16, 0, 16, 0)
                background = rounded(Color.WHITE, Color.rgb(222, 216, 232))
                inputType = when(field) {
                    "Email address" -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
                    "Phone number" -> InputType.TYPE_CLASS_PHONE
                    else -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                }
                imeOptions = if (field == fields.last()) android.view.inputmethod.EditorInfo.IME_ACTION_DONE else android.view.inputmethod.EditorInfo.IME_ACTION_NEXT
            }
            inputs.add(input)
            box.addView(input, LinearLayout.LayoutParams(-1, 54).apply { bottomMargin = 5 })
        }

        box.addView(button(submit) {
            val values = inputs.map { it.text.toString().trim() }
            if (values.any { it.isBlank() }) toast("Please complete all fields.")
            else {
                inputs.firstOrNull()?.let { it.clearFocus() }
                done(values)
            }
        }, full().apply { topMargin = 20; bottomMargin = 12 })

        val switchText = if (submit == "Sign in") "New to LiveLearn?  Create account" else "Already have an account?  Sign in"
        box.addView(textAction(switchText) { if (submit == "Sign in") register() else login() }.apply {
            gravity = Gravity.CENTER
            setPadding(8, 16, 8, 16)
        }, full())

        val footer = label("A better way to learn, together.", 12f, muted).apply {
            gravity = Gravity.CENTER
            setPadding(0, 22, 0, 8)
        }
        box.addView(footer, full())
        scroll.addView(box)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
    }

    private fun loadAccount() {
        call("GET", "/auth/me/", null, true) { data ->
            account = data
            call("GET", "/classrooms/lessons/", null, true, false) { list ->
                lessons = list.optJSONArray("results") ?: list.optJSONArray("lessons") ?: JSONArray()
                
                showTab("Home")
            }
        }
    }

    private fun showTab(which: String) {
        tab = which
        shell()
        val scroll = ScrollView(this).apply { clipToPadding = false }
        val page = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(20, 12, 20, 26) }
        val header = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val logo = ImageView(this).apply { setImageResource(R.drawable.livelearn_logo); scaleType = ImageView.ScaleType.FIT_CENTER; contentDescription = "LiveLearn" }
        header.addView(logo, LinearLayout.LayoutParams(44, 44))
        val brand = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(10, 0, 0, 0) }
        brand.addView(label("LiveLearn", 18f, ink, true))
        brand.addView(label("YOUR LEARNING SPACE", 9f, muted, true))
        header.addView(brand, LinearLayout.LayoutParams(0, -2, 1f))
        header.addView(textAction("Sign out") { signOut() }.apply { textSize = 12f; setPadding(10, 10, 2, 10) })
        page.addView(header, full().apply { bottomMargin = 22 })
        page.addView(label(when(which) { "Home" -> "YOUR DASHBOARD"; "Classes" -> "LEARNING LIBRARY"; "Timetable" -> "YOUR TIMETABLE"; "Live" -> "LIVE CLASSROOMS"; else -> "ACCOUNT SETTINGS" }, 11f, purple, true).apply { letterSpacing = .13f; setPadding(0, 0, 0, 6) })
        when(which) { "Home" -> home(page); "Classes" -> lessonList(page, false); "Timetable" -> timetable(page); "Live" -> lessonList(page, true); "Profile" -> profile(page) }
        scroll.addView(page)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        val nav = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER; setBackgroundColor(Color.WHITE); elevation = 14f; setPadding(7, 6, 7, 6) }
        listOf("Home" to "⌂", "Classes" to "▤", "Timetable" to "▦", "Live" to "◉", "Profile" to "○").forEach { (name, glyph) ->
            val selected = name == which
            val item = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; setPadding(2, 4, 2, 4); isClickable = true; isFocusable = true; setOnClickListener { showTab(name) } }
            item.addView(TextView(this).apply { text = glyph; textSize = 21f; gravity = Gravity.CENTER; setTextColor(if (selected) purple else muted); if (selected) background = rounded(lavender, lavender); setPadding(15, 3, 15, 3) })
            item.addView(label(name, 10f, if (selected) purple else muted, selected).apply { gravity = Gravity.CENTER; setPadding(0, 3, 0, 0) })
            nav.addView(item, LinearLayout.LayoutParams(0, -2, 1f))
        }
        root.addView(nav)
    }

    private fun home(page: LinearLayout) {
        val name = account.optString("first_name").ifBlank { account.optString("email").substringBefore("@") }
        val hero = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(20); background = rounded(purple, purple) }
        hero.addView(label("WELCOME BACK", 10f, Color.rgb(224, 210, 247), true))
        hero.addView(label("Hello, $name", 28f, Color.WHITE, true).apply { setPadding(0, 8, 0, 4) })
        hero.addView(label("Ready to make progress today?", 14f, Color.WHITE))
        page.addView(hero, full().apply { topMargin = 12; bottomMargin = 22 })
        page.addView(label("YOUR WORKSPACE", 11f, muted, true))
        val role = account.optString("role").uppercase()
        val entries = if (role == "ADMIN") listOf("Administration" to "Manage teachers and platform users", "Profile" to "Update your account") else if (role == "LECTURER" || role == "TEACHER") listOf("Classes" to "Manage your learning sessions", "Live" to "Join active classrooms", "Profile" to "Update your account") else listOf("Classes" to "Explore lessons and learning resources", "Live" to "Join active classrooms", "Profile" to "Manage your account")
        entries.forEach { (title, desc) -> page.addView(tile(title, desc) { if (title == "Administration") toast("Administrator tools are being prepared for the native app.") else showTab(title) }, full().apply { topMargin = 10 }) }
        page.addView(label("RECENT LESSONS", 11f, muted, true).apply { setPadding(0, 24, 0, 8) })
        if (lessons.length() == 0) page.addView(tile("No lessons available yet", "New classes will appear here when scheduled.") {})
        else for (i in 0 until minOf(3, lessons.length())) page.addView(lessonCard(lessons.optJSONObject(i) ?: JSONObject()), full().apply { topMargin = 8 })
    }

    private fun timetable(page: LinearLayout) {
        page.addView(label("Your scheduled learning sessions, all in one place.", 14f, muted).apply { setPadding(0, 0, 0, 14) })
        if (lessons.length() == 0) page.addView(tile("Your timetable is clear", "Scheduled lessons will appear here.") {})
        else for (i in 0 until lessons.length()) page.addView(lessonCard(lessons.optJSONObject(i) ?: JSONObject()), full().apply { topMargin = 9 })
    }

    private fun lessonList(page: LinearLayout, liveOnly: Boolean) {
        page.addView(label(if (liveOnly) "Join a classroom currently in session." else "Browse your available learning sessions.", 14f, muted).apply { setPadding(0, 0, 0, 14) })
        var shown = 0
        for (i in 0 until lessons.length()) {
            val lesson = lessons.optJSONObject(i) ?: continue
            val status = lesson.optString("status").lowercase()
            val active = status in listOf("live", "ongoing", "active")
            if (!liveOnly || active) { page.addView(lessonCard(lesson), full().apply { topMargin = 9 }); shown++ }
        }
        if (shown == 0) page.addView(tile(if (liveOnly) "No live classes right now" else "No lessons listed", "Please check again later.") {})
    }

    private fun lessonCard(item: JSONObject): View {
        val card = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(16, 16, 16, 15); background = rounded(Color.WHITE, line) }
        val meta = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        meta.addView(label("LEARNING SESSION", 9f, purple, true), LinearLayout.LayoutParams(0, -2, 1f))
        val status = item.optString("status")
        if (status.isNotBlank()) meta.addView(TextView(this).apply { text = status.uppercase(); textSize = 9f; setTextColor(purple); setPadding(9, 5, 9, 5); background = rounded(lavender, lavender) })
        card.addView(meta)
        card.addView(label(item.optString("title", "Learning session"), 17f, ink, true).apply { setPadding(0, 9, 0, 4) })
        card.addView(label(item.optString("subject_name", "LiveLearn class"), 12f, muted).apply { setPadding(0, 0, 0, 13) })
        card.addView(button("Enter classroom  →") { openClassroom("classroom/" + item.optString("id")) })
        return card
    }

    private fun profile(page: LinearLayout) {
        val summary = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(16); background = rounded(Color.WHITE, line) }
        summary.addView(TextView(this).apply { text = account.optString("first_name").take(1).ifBlank { account.optString("email").take(1) }.uppercase(); textSize = 22f; setTextColor(Color.WHITE); gravity = Gravity.CENTER; background = rounded(purple, purple) }, LinearLayout.LayoutParams(52, 52))
        val who = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(12, 0, 0, 0) }
        who.addView(label(listOf(account.optString("first_name"), account.optString("last_name")).filter { it.isNotBlank() }.joinToString(" ").ifBlank { "Your profile" }, 16f, ink, true))
        who.addView(label(account.optString("email"), 11f, muted).apply { setPadding(0, 3, 0, 0) })
        summary.addView(who)
        page.addView(summary, full().apply { bottomMargin = 16 })
        val form = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(16); background = rounded(Color.WHITE, line) }
        form.addView(label("PERSONAL INFORMATION", 10f, purple, true).apply { setPadding(0, 0, 0, 6) })
        val first = field(form, "First name", account.optString("first_name"))
        val last = field(form, "Last name", account.optString("last_name"))
        val phone = field(form, "Phone number", account.optString("phone_number"), true)
        page.addView(form, full())
        page.addView(button("Save changes") {
            call("PATCH", "/auth/me/", JSONObject().put("first_name", first.text.toString()).put("last_name", last.text.toString()).put("phone_number", phone.text.toString()), true) { account = it; toast("Profile updated."); showTab("Profile") }
        }, full().apply { topMargin = 14 })
    }

    private fun field(page: LinearLayout, title: String, value: String, phone: Boolean = false): EditText {
        page.addView(label(title, 12f, ink, true).apply { setPadding(0, 10, 0, 6) })
        return EditText(this).apply {
            setText(value)
            hint = title
            textSize = 15f
            setPadding(14)
            inputType = if (phone) InputType.TYPE_CLASS_PHONE else InputType.TYPE_CLASS_TEXT
            background = rounded(Color.WHITE, Color.LTGRAY)
            page.addView(this, full())
        }
    }

    private fun tile(title: String, detail: String, action: () -> Unit) = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(14, 14, 14, 14)
        background = rounded(Color.WHITE, line); isClickable = true; isFocusable = true; setOnClickListener { action() }
        addView(TextView(this@MainActivity).apply { text = when(title) { "Classes" -> "▤"; "Timetable" -> "▦"; "Live" -> "◉"; "Profile" -> "○"; else -> "✦" }; textSize = 20f; gravity = Gravity.CENTER; setTextColor(purple); background = rounded(lavender, lavender); setPadding(11, 8, 11, 8) })
        val text = LinearLayout(this@MainActivity).apply { orientation = LinearLayout.VERTICAL; setPadding(12, 0, 0, 0) }
        text.addView(label(title, 15f, ink, true)); text.addView(label(detail, 11f, muted).apply { setPadding(0, 3, 0, 0) })
        addView(text, LinearLayout.LayoutParams(0, -2, 1f)); addView(label("›", 23f, purple, true))
    }

    private fun openClassroom(route: String) {
        val id = route.substringAfterLast('/')
        startActivity(Intent(this, ClassroomActivity::class.java)
            .putExtra("lesson_id", id)
            .putExtra("access_token", token)
            .putExtra("refresh_token", refresh))
    }

    private fun call(method: String, path: String, body: JSONObject?, auth: Boolean, showError: Boolean = true, success: (JSONObject) -> Unit) {
        lifecycleScope.launch {
            try {
                val result = withContext(Dispatchers.IO) {
                    val c = URL(API + path).openConnection() as HttpURLConnection
                    c.requestMethod = method; c.connectTimeout = 30000; c.readTimeout = 60000
                    c.setRequestProperty("Accept", "application/json")
                    if (auth && token.isNotBlank()) c.setRequestProperty("Authorization", "Bearer $token")
                    if (body != null) { c.doOutput = true; c.setRequestProperty("Content-Type", "application/json"); c.outputStream.use { it.write(body.toString().toByteArray()) } }
                    val code = c.responseCode
                    val text = (if (code in 200..299) c.inputStream else c.errorStream).bufferedReader().use { it.readText() }
                    c.disconnect()
                    if (code !in 200..299) { val message = try { val error = JSONObject(text); error.optString("detail").ifBlank { error.optString("message").ifBlank { error.toString() } } } catch (_: Exception) { text.trim().take(400).ifBlank { "The server returned an empty response. Please retry." } }; throw Exception("Request failed ($code): $message") }
                    if (text.trim().startsWith("[")) JSONObject().put("results", JSONArray(text)) else JSONObject(text)
                }
                success(result)
            } catch (e: Exception) {
                if (showError) toast(e.message ?: "Connection error. Please try again.")
                if (auth && e.message?.contains("401") == true) signOut()
            }
        }
    }

    private fun signOut() {
        token = ""; refresh = ""; account = JSONObject(); lessons = JSONArray()
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().clear().apply()
        welcome()
    }

    private fun label(text: String, size: Float, color: Int, bold: Boolean = false) = TextView(this).apply { this.text = text; textSize = size; setTextColor(color); if (bold) setTypeface(typeface, Typeface.BOLD) }
    private fun button(text: String, click: () -> Unit) = Button(this).apply { this.text = text; isAllCaps = false; textSize = 15f; setTextColor(Color.WHITE); background = rounded(purple, purple); setOnClickListener { click() } }
    private fun outline(text: String, click: () -> Unit) = Button(this).apply { this.text = text; isAllCaps = false; textSize = 15f; setTextColor(purple); background = rounded(Color.WHITE, Color.rgb(211, 199, 230)); setOnClickListener { click() } }
    private fun textAction(text: String, click: () -> Unit) = TextView(this).apply { this.text = text; textSize = 14f; setTextColor(purple); setTypeface(typeface, Typeface.BOLD); setPadding(4, 12, 4, 12); setOnClickListener { click() } }
    private fun rounded(fill: Int, stroke: Int) = android.graphics.drawable.GradientDrawable().apply { setColor(fill); cornerRadius = 18f; setStroke(1, stroke) }
    private fun full() = LinearLayout.LayoutParams(-1, -2)
    private fun toast(message: String) = Toast.makeText(this, message, Toast.LENGTH_LONG).show()
}
