package us.orion13.livelearn

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import android.os.Bundle
import android.widget.Toast
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import us.orion13.livelearn.ui.AppScreen
import us.orion13.livelearn.ui.AuthMode
import us.orion13.livelearn.ui.AuthScreen
import us.orion13.livelearn.ui.BootScreen
import us.orion13.livelearn.ui.LiveLearnTheme
import us.orion13.livelearn.ui.PlansScreen
import us.orion13.livelearn.ui.WelcomeScreen
import us.orion13.livelearn.ui.hasEnded
import us.orion13.livelearn.ui.isJoinable
import us.orion13.livelearn.ui.prettyWhen
import us.orion13.livelearn.ui.toObjectList
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant

internal const val API = "https://learn.orion13.us/api/backend"
private const val PREFS = "livelearn_session"

private enum class Screen { Boot, Welcome, Login, Register, App, Plans, UpdateRequired }

class MainActivity : AppCompatActivity() {
    private var token = ""
    private var refresh = ""
    private var screen by mutableStateOf(Screen.Boot)
    private var tab by mutableStateOf("Home")
    private var account by mutableStateOf(JSONObject())
    private var lessons by mutableStateOf(JSONArray())
    private var subjects by mutableStateOf(JSONArray())
    private var hasSubscriptionAccess by mutableStateOf(false)
    private var subscriptionStatusLoaded by mutableStateOf(false)
    private var subscriptionPlans by mutableStateOf(JSONArray())
    private var subscriptionInfo by mutableStateOf(JSONObject())
    private var openPlansOnLaunch = false
    private var busy by mutableStateOf(false)
    private var creating by mutableStateOf(false)
    private var notice by mutableStateOf("")
    private var noticeIsError by mutableStateOf(true)
    private var requiredUpdate by mutableStateOf<AppUpdate?>(null)
    private var updateBusy by mutableStateOf(false)
    private var updateDownloadedBytes by mutableStateOf(0L)
    private var updateTotalBytes by mutableStateOf(0L)
    private var updateError by mutableStateOf("")
    private var pendingInstallFile: File? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        token = prefs.getString("access", "") ?: ""
        refresh = prefs.getString("refresh", "") ?: ""
        pendingInstallFile = prefs.getString("pending_install_path", null)?.let(::File)
        // The classroom's "View plans" action reopens the app directly on the
        // subscription screen instead of sending learners to a browser.
        openPlansOnLaunch = intent?.getBooleanExtra("open_plans", false) == true
        setContent { LiveLearnTheme { Root() } }
        checkForMandatoryUpdate()
    }

    override fun onResume() {
        super.onResume()
        pendingInstallFile?.let { file ->
            if (!file.exists()) {
                pendingInstallFile = null
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove("pending_install_path").apply()
            }
        }
        if (screen == Screen.App) {
            refreshLessons()
            loadSubscriptionAccess()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (!intent.getBooleanExtra("open_plans", false)) return
        // The subscribed classroom screen sends learners back here instead of
        // opening an external browser.
        if (token.isBlank()) {
            openPlansOnLaunch = true
            screen = Screen.Welcome
        } else if (account.optString("id").isNotBlank()) {
            screen = Screen.Plans
        } else {
            openPlansOnLaunch = true
            loadAccount()
        }
    }

    @Composable
    private fun Root() {
        when (screen) {
            Screen.Boot -> BootScreen()
            Screen.UpdateRequired -> MandatoryUpdateScreen(
                versionName = requiredUpdate?.versionName.orEmpty(),
                busy = updateBusy,
                downloadedBytes = updateDownloadedBytes,
                totalBytes = updateTotalBytes,
                errorMessage = updateError,
                downloadComplete = pendingInstallFile?.exists() == true,
                onUpdate = {
                    val readyFile = pendingInstallFile
                    if (readyFile != null && readyFile.exists()) installDownloadedUpdate(readyFile)
                    else downloadAndInstallUpdate()
                }
            )
            Screen.Welcome -> WelcomeScreen(notice, noticeIsError, { open(Screen.Login) }) { open(Screen.Register) }
            Screen.Login -> AuthScreen(
                AuthMode.SignIn, notice, noticeIsError, busy,
                onBack = { open(Screen.Welcome) },
                onSwitch = { open(Screen.Register) },
                onSubmit = { email, _, password -> signIn(email, password) }
            )
            Screen.Register -> AuthScreen(
                AuthMode.Register, notice, noticeIsError, busy,
                onBack = { open(Screen.Welcome) },
                onSwitch = { open(Screen.Login) },
                onSubmit = { email, phone, password -> register(email, phone, password) }
            )
            Screen.App -> AppScreen(
                tab = tab,
                account = account,
                lessons = lessons,
                subjects = subjects,
                hasSubscriptionAccess = hasSubscriptionAccess,
                saving = busy,
                creating = creating,
                onTab = { tab = it },
                onSignOut = { signOut() },
                onOpenLesson = { openClassroom(it) },
                onSaveProfile = { first, last, phone -> saveProfile(first, last, phone) },
                onCreateLesson = { subjectId, general, duration, isFree, topic, subtopic ->
                    createLesson(subjectId, general, duration, isFree, topic, subtopic)
                },
                onPlans = { open(Screen.Plans) },
                onMessage = { toast(it) },
                onAdmin = { toast("Administrator tools are being prepared for the native app.") }
            )
            Screen.Plans -> PlansScreen(
                plans = subscriptionPlans,
                status = subscriptionInfo,
                hasAccess = hasSubscriptionAccess,
                onBack = { open(Screen.App) },
                onRefresh = { loadSubscriptionAccess() },
                onMessage = { toast(it) }
            )
        }
    }

    private fun checkForMandatoryUpdate() {
        lifecycleScope.launch {
            val update = try { checkLatestLiveLearnUpdate() } catch (_: Exception) { null }
            if (update != null && update.versionCode > BuildConfig.VERSION_CODE) {
                requiredUpdate = update
                screen = Screen.UpdateRequired
            } else {
                if (token.isBlank()) screen = Screen.Welcome else loadAccount()
            }
        }
    }

    private fun downloadAndInstallUpdate() {
        val update = requiredUpdate ?: return
        if (updateBusy) return
        updateBusy = true
        updateDownloadedBytes = 0L
        updateTotalBytes = 0L
        updateError = ""
        lifecycleScope.launch {
            try {
                val apk = withContext(Dispatchers.IO) {
                    downloadLiveLearnApk(this@MainActivity, update.apkUrl, update.versionCode, cacheDir) { downloaded, total ->
                        runOnUiThread {
                            updateDownloadedBytes = downloaded
                            updateTotalBytes = total
                        }
                    }
                }
                val archive = packageManager.getPackageArchiveInfo(apk.absolutePath, 0)
                    ?: throw IllegalStateException("Invalid APK.")
                if (archive.packageName != packageName || archive.versionCode < update.versionCode) {
                    throw IllegalStateException("Wrong update APK.")
                }
                // Keep the mandatory-update screen visible after the download.
                // Installation only starts after the learner explicitly taps Install update.
                pendingInstallFile = apk
                getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString("pending_install_path", apk.absolutePath)
                    .apply()
                updateBusy = false
            } catch (error: Exception) {
                updateBusy = false
                updateError = error.message ?: "Download failed. Try again."
            }
        }
    }

    private fun installDownloadedUpdate(apk: File) {
        if (!apk.exists()) {
            pendingInstallFile = null
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove("pending_install_path").apply()
            updateError = "The downloaded update is missing. Please download it again."
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
            startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
            toast("Allow LiveLearn to install updates, then return to this screen and tap Install update.")
            return
        }
        launchApkInstaller(apk)
    }

    private fun launchApkInstaller(apk: File) {
        try {
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", apk)
            val intent = Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            startActivity(intent)
        } catch (error: Exception) {
            toast(error.message ?: "Android could not open the package installer.")
        }
    }

    private fun open(next: Screen, message: String = "", error: Boolean = true) {
        notice = message
        noticeIsError = error
        screen = next
    }

    private fun signIn(email: String, password: String) {
        notice = ""
        busy = true
        call("POST", "/auth/token/", JSONObject().put("email", email.trim()).put("password", password), false) { data ->
            busy = false
            val newAccess = data.optString("access")
            val newRefresh = data.optString("refresh")
            if (newAccess.isBlank()) {
                notice = "The server did not return a sign-in token. Please try again."
                noticeIsError = true
                return@call
            }
            token = newAccess
            refresh = newRefresh
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("access", token).putString("refresh", refresh).apply()
            notice = ""
            loadAccount()
        }
    }

    private fun register(email: String, phone: String, password: String) {
        notice = ""
        busy = true
        call(
            "POST",
            "/auth/register/",
            JSONObject().put("email", email.trim().lowercase()).put("phone_number", phone).put("password", password),
            false
        ) {
            busy = false
            open(Screen.Login, "Your account is ready. Sign in to continue.", error = false)
        }
    }

    private fun loadAccount() {
        screen = Screen.Boot
        call("GET", "/auth/me/", null, true) { data ->
            account = data
            loadSubscriptionAccess()
            if (isTeacher()) loadSubjects()
            call("GET", "/classrooms/lessons/", null, true, showError = false, onError = {
                lessons = JSONArray()
                tab = "Home"
                screen = landingScreen()
            }) { list ->
                lessons = list.optJSONArray("results") ?: list.optJSONArray("lessons") ?: JSONArray()
                tab = "Home"
                screen = landingScreen()
            }
        }
    }

    private fun landingScreen(): Screen {
        val next = if (openPlansOnLaunch) Screen.Plans else Screen.App
        openPlansOnLaunch = false
        return next
    }

    private fun loadSubscriptionAccess() {
        subscriptionStatusLoaded = false
        call("GET", "/payments/subscription/status/", null, true, showError = false) { data ->
            hasSubscriptionAccess = data.optBoolean("has_access")
            subscriptionInfo = data
            subscriptionPlans = data.optJSONArray("plans") ?: JSONArray()
            subscriptionStatusLoaded = true
        }
    }

    private fun loadSubjects() {
        call("GET", "/classrooms/subjects/", null, true, showError = false) { data ->
            subjects = data.optJSONArray("results") ?: JSONArray()
        }
    }

    private fun refreshLessons() {
        call("GET", "/classrooms/lessons/", null, true, showError = false) { list ->
            lessons = list.optJSONArray("results") ?: list.optJSONArray("lessons") ?: JSONArray()
        }
    }

    private fun saveProfile(first: String, last: String, phone: String) {
        busy = true
        call(
            "PATCH",
            "/auth/me/",
            JSONObject().put("first_name", first).put("last_name", last).put("phone_number", phone),
            true
        ) {
            busy = false
            account = it
            toast("Profile updated.")
        }
    }

    private fun createLesson(subjectId: String?, general: Boolean, duration: Int, isFree: Boolean, topic: String, subtopic: String) {
        if (creating) return
        creating = true
        val subjectName = subjects.toObjectList()
            .firstOrNull { it.optString("id") == subjectId }
            ?.optString("name")
            .orEmpty()
        val body = JSONObject()
            .put("subject", if (general) JSONObject.NULL else subjectId)
            .put("is_general_meeting", general)
            .put("title", if (general) "General Meeting" else "${subjectName.ifBlank { "Subject" }} Class")
            .put("description", "")
            .put("topic", if (general) "" else topic.trim())
            .put("subtopic", if (general) "" else subtopic.trim())
            .put("starts_at", Instant.now().toString())
            .put("duration_minutes", duration)
            .put("is_free", if (general) true else isFree)
        call(
            "POST",
            "/classrooms/lessons/",
            body,
            true,
            showError = false,
            onError = { error ->
                creating = false
                toast(error.message?.substringAfter(": ")?.ifBlank { "Could not start the lesson." } ?: "Could not start the lesson.")
            }
        ) { created ->
            creating = false
            toast("Your lesson is live.")
            refreshLessons()
            tab = "Live"
            val id = created.optString("id")
            if (id.isNotBlank()) openClassroom(id)
        }
    }

    private fun openClassroom(id: String) {
        val selectedLesson = lessons.toObjectList().firstOrNull { it.optString("id") == id }
        val lessonOwnerId = selectedLesson?.optString("teacher").orEmpty()
        val isLessonOwner = lessonOwnerId.isNotBlank() && lessonOwnerId == account.optString("id")
        val role = account.optString("role").trim().lowercase()
        val isAdmin = role == "admin" || account.optBoolean("is_staff")
        val isOpenLesson = selectedLesson == null ||
            selectedLesson.optBoolean("is_free") ||
            selectedLesson.optBoolean("is_general_meeting")

        if (selectedLesson != null && !isAdmin) {
            val now = System.currentTimeMillis()
            if (selectedLesson.hasEnded(now)) {
                toast("This lesson has ended. It is no longer available to join.")
                return
            }
            // Teachers can open their own room at any time before it ends. Every
            // learner is bound by the backend's 15-minute join window, except
            // general meetings which are open until they close.
            if (!isLessonOwner && !selectedLesson.isJoinable(now)) {
                val whenLabel = prettyWhen(selectedLesson.optString("starts_at"))
                toast(
                    "This classroom opens 15 minutes before the lesson starts" +
                        if (whenLabel.isNotBlank()) " ($whenLabel)." else "."
                )
                return
            }
        }

        // Keep lesson navigation simple: eligible users enter the native classroom.
        // Paid lessons are sent to subscription instructions before opening if access
        // is not active. The backend remains the final authority for every join.
        if (selectedLesson != null && !isLessonOwner && !isAdmin &&
            !isOpenLesson && subscriptionStatusLoaded && !hasSubscriptionAccess
        ) {
            androidx.appcompat.app.AlertDialog.Builder(this)
                .setTitle("Subscribers-only lesson")
                .setMessage(
                    "This lesson is part of the subscriber library. Ask the teacher to switch it to " +
                        "free, or view the plans to unlock every paid class."
                )
                .setPositiveButton("View plans") { _, _ -> open(Screen.Plans) }
                .setNegativeButton("Close", null)
                .show()
            return
        }

        startActivity(
            Intent(this, ClassroomActivity::class.java)
                .putExtra("lesson_id", id)
                .putExtra("access_token", token)
                .putExtra("refresh_token", refresh)
        )
    }

    private fun isTeacher(): Boolean {
        val role = account.optString("role")
        return role.equals("lecturer", ignoreCase = true) || role.equals("teacher", ignoreCase = true)
    }

    private fun call(
        method: String,
        path: String,
        body: JSONObject?,
        auth: Boolean,
        showError: Boolean = true,
        onError: ((Exception) -> Unit)? = null,
        success: (JSONObject) -> Unit
    ) {
        lifecycleScope.launch {
            var refreshed = false
            while (true) {
                try {
                    val result = withContext(Dispatchers.IO) { request(method, path, body, auth) }
                    success(result)
                    return@launch
                } catch (error: Exception) {
                    val raw = error.message ?: "Connection error. Please try again."
                    val unauthorized = auth && raw.contains("401")
                    if (unauthorized && !refreshed && refresh.isNotBlank() && refreshAccessToken()) {
                        refreshed = true
                        continue
                    }
                    busy = false
                    creating = false
                    if (unauthorized) {
                        signOut("Your session expired. Please sign in again.")
                        return@launch
                    }
                    // Preserve HTTP status codes (for example, 502) in the UI; stripping the first colon hid the most useful diagnostic detail.
                    val message = raw.ifBlank { "Connection error. Please try again." }
                    if (showError) {
                        if (screen == Screen.App) toast(message)
                        else {
                            notice = message
                            noticeIsError = true
                            if (screen == Screen.Boot) screen = Screen.Welcome
                        }
                    }
                    onError?.invoke(error)
                    return@launch
                }
            }
        }
    }

    private fun request(method: String, path: String, body: JSONObject?, auth: Boolean): JSONObject {
        // Canonical, non-slash path: the hosted proxy 308-redirects trailing
        // slashes, and POST bodies are not reliably replayed across that.
        val originalUrl = URL(API + "/" + path.trim('/'))
        var currentUrl = originalUrl
        var currentMethod = method
        var currentBody = body

        // Match browser fetch() redirect behavior. HttpURLConnection does not reliably
        // replay POST bodies for 307/308 responses, which can break token sign-in.
        for (redirectCount in 0..5) {
            val connection = currentUrl.openConnection() as HttpURLConnection
            connection.instanceFollowRedirects = false
            connection.requestMethod = currentMethod
            connection.connectTimeout = 30000
            connection.readTimeout = 60000
            connection.setRequestProperty("Accept", "application/json")
            // Never forward a bearer token to a different host after a redirect.
            if (auth && token.isNotBlank() && currentUrl.host.equals(originalUrl.host, ignoreCase = true)) {
                connection.setRequestProperty("Authorization", "Bearer $token")
            }
            if (currentBody != null && currentMethod != "GET" && currentMethod != "HEAD") {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write(currentBody.toString().toByteArray(Charsets.UTF_8)) }
            }

            val code = connection.responseCode
            if (code in 300..399) {
                val location = connection.getHeaderField("Location")
                connection.disconnect()
                if (location.isNullOrBlank()) {
                    throw Exception("Request redirected ($code) without a destination.")
                }
                if (redirectCount == 5) throw Exception("Too many server redirects ($code).")
                currentUrl = URL(currentUrl, location)
                if (code == HttpURLConnection.HTTP_SEE_OTHER ||
                    ((code == HttpURLConnection.HTTP_MOVED_PERM || code == HttpURLConnection.HTTP_MOVED_TEMP) &&
                        currentMethod == "POST")
                ) {
                    currentMethod = "GET"
                    currentBody = null
                }
                // 307/308 intentionally preserve the original method and JSON body.
                continue
            }

            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            connection.disconnect()
            if (code !in 200..299) {
                val message = try {
                    val error = JSONObject(text)
                    error.optString("detail").ifBlank { error.optString("message").ifBlank { readableFields(error) } }
                } catch (_: Exception) {
                    text.trim().take(400).ifBlank { "The server returned an empty response. Please retry." }
                }
                throw Exception("Request failed ($code): ${message.ifBlank { "Please try again." }}")
            }
            if (text.trim().startsWith("[")) return JSONObject().put("results", JSONArray(text))
            return JSONObject(text.ifBlank { "{}" })
        }
        throw Exception("Too many server redirects.")
    }

    private suspend fun refreshAccessToken(): Boolean = withContext(Dispatchers.IO) {
        try {
            val connection = URL(API + "/auth/token/refresh/").openConnection() as HttpURLConnection
            connection.requestMethod = "POST"
            connection.connectTimeout = 30000
            connection.readTimeout = 30000
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("Content-Type", "application/json")
            connection.doOutput = true
            connection.outputStream.use { it.write(JSONObject().put("refresh", refresh).toString().toByteArray()) }
            val code = connection.responseCode
            val text = (if (code in 200..299) connection.inputStream else connection.errorStream)?.bufferedReader()?.use { it.readText() }.orEmpty()
            connection.disconnect()
            if (code !in 200..299) return@withContext false
            val data = JSONObject(text)
            val newAccess = data.optString("access")
            if (newAccess.isBlank()) return@withContext false
            token = newAccess
            val rotated = data.optString("refresh")
            if (rotated.isNotBlank()) refresh = rotated
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("access", token).putString("refresh", refresh).apply()
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun signOut(message: String = "") {
        token = ""
        refresh = ""
        account = JSONObject()
        lessons = JSONArray()
        subjects = JSONArray()
        busy = false
        creating = false
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().clear().apply()
        open(Screen.Welcome, message, error = true)
    }

    private fun toast(message: String) = Toast.makeText(this, message, Toast.LENGTH_LONG).show()
}

private fun readableFields(error: JSONObject): String {
    val parts = mutableListOf<String>()
    val keys = error.keys()
    while (keys.hasNext()) {
        val key = keys.next()
        val value = error.opt(key)
        val text = when (value) {
            is JSONArray -> (0 until value.length()).joinToString(" ") { value.optString(it) }
            else -> value?.toString().orEmpty()
        }
        if (text.isNotBlank() && key != "detail") parts += text
    }
    return parts.joinToString(" ")
}
