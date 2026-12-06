package us.orion13.livelearn

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.ProgressBar
import android.view.Gravity
import android.graphics.Color
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import io.livekit.android.LiveKit
import io.livekit.android.room.Room
import io.livekit.android.room.track.screencapture.ScreenCaptureParams
import io.livekit.android.room.track.LocalVideoTrackOptions
import io.livekit.android.room.track.ScreenSharePresets
import io.livekit.android.room.participant.VideoTrackPublishDefaults
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

private const val LIVELEARN_URL = "https://learn.orion13.us/classroom/"
private val TRUSTED_HOSTS = setOf("learn.orion13.us", "learning-marketplace-web-v2.onrender.com")

class ClassroomActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var loadingOverlay: LinearLayout
    private var pendingCapture: CaptureCredentials? = null
    private var screenRoom: Room? = null
    private var pendingWebPermission: PermissionRequest? = null
    private var immersiveMode = false

    private val screenCaptureLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val credentials = pendingCapture
            pendingCapture = null
            val data = result.data
            if (result.resultCode != Activity.RESULT_OK || data == null || credentials == null) {
                notifyWebScreenState(false, "Screen sharing was cancelled.")
                return@registerForActivityResult
            }
            connectAndShare(credentials, data)
        }

    private val webPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
            val request = pendingWebPermission ?: return@registerForActivityResult
            pendingWebPermission = null
            val allowed = request.resources.filter { resource ->
                when (resource) {
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE ->
                        grants[Manifest.permission.CAMERA] == true ||
                            ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                    PermissionRequest.RESOURCE_AUDIO_CAPTURE ->
                        grants[Manifest.permission.RECORD_AUDIO] == true ||
                            ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                    else -> false
                }
            }
            if (allowed.isNotEmpty()) request.grant(allowed.toTypedArray()) else request.deny()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        webView.setBackgroundColor(android.graphics.Color.rgb(20, 23, 30))
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.databaseEnabled = true
        webView.settings.cacheMode = android.webkit.WebSettings.LOAD_DEFAULT
        webView.settings.loadsImagesAutomatically = true
        webView.setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.settings.allowFileAccess = false
        webView.settings.allowContentAccess = false
        webView.settings.javaScriptCanOpenWindowsAutomatically = false
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val needed = mutableListOf<String>()
                    if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                        ContextCompat.checkSelfPermission(this@ClassroomActivity, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        needed += Manifest.permission.CAMERA
                    }
                    if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                        ContextCompat.checkSelfPermission(this@ClassroomActivity, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                        needed += Manifest.permission.RECORD_AUDIO
                    }
                    if (needed.isEmpty()) request.grant(request.resources) else {
                        pendingWebPermission = request
                        webPermissionLauncher.launch(needed.distinct().toTypedArray())
                    }
                }
            }
        }
        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                super.onPageStarted(view, url, favicon)
                val access = JSONObject.quote(intent.getStringExtra("access_token").orEmpty())
                val refresh = JSONObject.quote(intent.getStringExtra("refresh_token").orEmpty())
                view.evaluateJavascript("localStorage.setItem('olm_access', $access); localStorage.setItem('olm_refresh', $refresh); localStorage.setItem('olm_last_activity', String(Date.now()));", null)
            }

            override fun onPageCommitVisible(view: WebView, url: String) {
                super.onPageCommitVisible(view, url)
                hideLoadingOverlay()
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                if (uri.scheme == "https" && uri.host in TRUSTED_HOSTS) return false
                return true
            }
        }
        webView.addJavascriptInterface(NativeBridge(), "LiveLearnNative")

        // Attach WebView immediately and show a lightweight native loading screen.
        val root = FrameLayout(this)
        root.setBackgroundColor(Color.rgb(20, 23, 30))
        root.addView(webView, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        loadingOverlay = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.rgb(20, 23, 30))
            val title = TextView(this@ClassroomActivity).apply { text = "LiveLearn"; textSize = 28f; setTextColor(Color.WHITE); gravity = Gravity.CENTER }
            val subtitle = TextView(this@ClassroomActivity).apply { text = "Preparing your classroom..."; textSize = 14f; setTextColor(Color.LTGRAY); gravity = Gravity.CENTER; setPadding(0, 10, 0, 22) }
            addView(title)
            addView(ProgressBar(this@ClassroomActivity).apply { isIndeterminate = true })
            addView(subtitle)
        }
        root.addView(loadingOverlay, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        setContentView(root)
        if (savedInstanceState == null) webView.loadUrl(LIVELEARN_URL + intent.getStringExtra("lesson_id").orEmpty()) else {
            val restored = webView.restoreState(savedInstanceState)
            if (restored == null) webView.loadUrl(LIVELEARN_URL + intent.getStringExtra("lesson_id").orEmpty())
        }
    }

    private fun hideLoadingOverlay() {
        runOnUiThread { if (::loadingOverlay.isInitialized) loadingOverlay.visibility = android.view.View.GONE }
    }

    private fun startNativeScreenShare(serverUrl: String, token: String, roomName: String) {
        if (serverUrl.isBlank() || token.isBlank() || roomName.isBlank()) {
            notifyWebScreenState(false, "Screen-sharing credentials were incomplete.")
            return
        }
        if (screenRoom != null) {
            notifyWebScreenState(true, "Your screen is already being shared.")
            return
        }
        pendingCapture = CaptureCredentials(serverUrl, token)
        val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        screenCaptureLauncher.launch(manager.createScreenCaptureIntent())
    }

    private fun connectAndShare(credentials: CaptureCredentials, permissionData: Intent) {
        lifecycleScope.launch {
            var createdRoom: Room? = null
            try {
                val room = withContext(Dispatchers.IO) {
                    LiveKit.create(applicationContext).also { room ->
                        // Capture at 1080p/30 FPS for sharper slides, code, and small on-screen text.
                        // Android may negotiate lower effective quality when device or network
                        // conditions cannot sustain the target settings.
                        room.screenShareTrackCaptureDefaults = LocalVideoTrackOptions(
                            isScreencast = true,
                            captureParams = ScreenSharePresets.H1080_FPS30.capture
                        )
                        // Match the 1080p/30 FPS capture with its 5 Mbps screen-share
                        // encoding preset. Keep simulcast off to reduce mobile CPU overhead.
                        room.screenShareTrackPublishDefaults = VideoTrackPublishDefaults(
                            videoEncoding = ScreenSharePresets.H1080_FPS30.encoding,
                            simulcast = false,
                        )
                        room.connect(credentials.serverUrl, credentials.token)
                    }
                }
                createdRoom = room
                val params = ScreenCaptureParams(permissionData, onStop = {
                    screenRoom = null
                    notifyWebScreenState(false, "Screen sharing ended.")
                })
                val published = withContext(Dispatchers.IO) {
                    room.localParticipant.setScreenShareEnabled(true, params)
                }
                if (!published) {
                    withContext(Dispatchers.IO) { room.disconnect(); room.release() }
                    notifyWebScreenState(false, "LiveKit could not publish the screen. Please try again.")
                    return@launch
                }
                screenRoom = room
                notifyWebScreenState(true, "Your phone screen is now visible to the class.")
            } catch (error: Exception) {
                val failedRoom = createdRoom
                if (failedRoom != null) {
                    withContext(Dispatchers.IO) {
                        try { failedRoom.disconnect() } catch (_: Exception) {}
                        try { failedRoom.release() } catch (_: Exception) {}
                    }
                }
                screenRoom = null
                notifyWebScreenState(false, error.message ?: "Could not start screen sharing.")
            }
        }
    }

    private fun stopNativeScreenShare() {
        val room = screenRoom ?: run {
            notifyWebScreenState(false, "Screen sharing stopped.")
            return
        }
        lifecycleScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    room.localParticipant.setScreenShareEnabled(false)
                    room.disconnect()
                    room.release()
                }
                notifyWebScreenState(false, "Screen sharing stopped.")
            } catch (error: Exception) {
                notifyWebScreenState(false, error.message ?: "Screen sharing stopped.")
            } finally {
                screenRoom = null
            }
        }
    }

    private fun notifyWebScreenState(active: Boolean, message: String) {
        val safeMessage = message.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ")
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(
                    "window.LiveLearnNativeScreenShareState && window.LiveLearnNativeScreenShareState($active, '$safeMessage');",
                    null
                )
            }
            Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
        }
    }

    private fun setImmersiveMode(enabled: Boolean) {
        immersiveMode = enabled
        WindowCompat.setDecorFitsSystemWindows(window, !enabled)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        if (enabled) {
            controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (immersiveMode) {
            setImmersiveMode(false)
        } else if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        val room = screenRoom
        if (room != null) {
            kotlinx.coroutines.CoroutineScope(Dispatchers.IO).launch {
                try { room.localParticipant.setScreenShareEnabled(false) } catch (_: Exception) {}
                try { room.disconnect() } catch (_: Exception) {}
                try { room.release() } catch (_: Exception) {}
            }
        }
        if (immersiveMode) setImmersiveMode(false)
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }

    inner class NativeBridge {
        @android.webkit.JavascriptInterface
        fun startScreenShare(serverUrl: String, token: String, roomName: String) {
            runOnUiThread { startNativeScreenShare(serverUrl, token, roomName) }
        }

        @android.webkit.JavascriptInterface
        fun stopScreenShare() {
            runOnUiThread { stopNativeScreenShare() }
        }

        @android.webkit.JavascriptInterface
        fun setFullscreen(enabled: Boolean) {
            runOnUiThread { setImmersiveMode(enabled) }
        }
    }

    private data class CaptureCredentials(val serverUrl: String, val token: String)
}
