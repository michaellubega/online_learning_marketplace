package us.orion13.livelearn

import android.content.Intent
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
import us.orion13.livelearn.ui.WelcomeScreen
import java.net.HttpURLConnection
import java.net.URL

private const val API = "https://learning-marketplace-api-v2.onrender.com/api/v1"
private const val PREFS = "livelearn_session"

private enum class Screen { Boot, Welcome, Login, Register, App }

class MainActivity : AppCompatActivity() {
    private var token = ""
    private var refresh = ""
    private var screen by mutableStateOf(Screen.Boot)
    private var tab by mutableStateOf("Home")
    private var account by mutableStateOf(JSONObject())
    private var lessons by mutableStateOf(JSONArray())
    private var busy by mutableStateOf(false)
    private var notice by mutableStateOf("")
    private var noticeIsError by mutableStateOf(true)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        token = prefs.getString("access", "") ?: ""
        refresh = prefs.getString("refresh", "") ?: ""
        setContent { LiveLearnTheme { Root() } }
        if (token.isBlank()) screen = Screen.Welcome else loadAccount()
    }

    @Composable
    private fun Root() {
        when (screen) {
            Screen.Boot -> BootScreen()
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
                tab, account, lessons, busy,
                onTab = { tab = it },
                onSignOut = { signOut() },
                onOpenLesson = { openClassroom(it) },
                onSaveProfile = { first, last, phone -> saveProfile(first, last, phone) },
                onAdmin = { toast("Administrator tools are being prepared for the native app.") }
            )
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
        call("POST", "/auth/token/", JSONObject().put("email", email.trim().lowercase()).put("password", password), false) { data ->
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
            call("GET", "/classrooms/lessons/", null, true, showError = false, onError = {
                lessons = JSONArray()
                tab = "Home"
                screen = Screen.App
            }) { list ->
                lessons = list.optJSONArray("results") ?: list.optJSONArray("lessons") ?: JSONArray()
                tab = "Home"
                screen = Screen.App
            }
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

    private fun openClassroom(id: String) {
        startActivity(
            Intent(this, ClassroomActivity::class.java)
                .putExtra("lesson_id", id)
                .putExtra("access_token", token)
                .putExtra("refresh_token", refresh)
        )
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
            try {
                val result = withContext(Dispatchers.IO) {
                    val connection = URL(API + path).openConnection() as HttpURLConnection
                    connection.requestMethod = method
                    connection.connectTimeout = 30000
                    connection.readTimeout = 60000
                    connection.setRequestProperty("Accept", "application/json")
                    if (auth && token.isNotBlank()) connection.setRequestProperty("Authorization", "Bearer $token")
                    if (body != null) {
                        connection.doOutput = true
                        connection.setRequestProperty("Content-Type", "application/json")
                        connection.outputStream.use { it.write(body.toString().toByteArray()) }
                    }
                    val code = connection.responseCode
                    val text = (if (code in 200..299) connection.inputStream else connection.errorStream)?.bufferedReader()?.use { it.readText() }.orEmpty()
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
                    if (text.trim().startsWith("[")) JSONObject().put("results", JSONArray(text)) else JSONObject(text.ifBlank { "{}" })
                }
                success(result)
            } catch (error: Exception) {
                busy = false
                val raw = error.message ?: "Connection error. Please try again."
                if (auth && raw.contains("401")) {
                    signOut("Please sign in again.")
                    return@launch
                }
                val message = raw.substringAfter(": ", raw).ifBlank { raw }
                if (showError) {
                    if (screen == Screen.App) toast(message)
                    else {
                        notice = message
                        noticeIsError = true
                        if (screen == Screen.Boot) screen = Screen.Welcome
                    }
                }
                onError?.invoke(error)
            }
        }
    }

    private fun signOut(message: String = "") {
        token = ""
        refresh = ""
        account = JSONObject()
        lessons = JSONArray()
        busy = false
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
