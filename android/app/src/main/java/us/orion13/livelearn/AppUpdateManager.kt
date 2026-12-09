package us.orion13.livelearn

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal data class AppUpdate(
    val versionCode: Int,
    val versionName: String,
    val apkUrl: String
)

private const val LATEST_RELEASE_API =
    "https://api.github.com/repos/michaellubega/online_learning_marketplace/releases/latest"

internal suspend fun checkLatestLiveLearnUpdate(): AppUpdate? = withContext(Dispatchers.IO) {
    val release = readJson(LATEST_RELEASE_API)
    val assets = release.optJSONArray("assets") ?: return@withContext null
    var manifestUrl = ""
    var apkUrl = ""
    for (index in 0 until assets.length()) {
        val asset = assets.optJSONObject(index) ?: continue
        when (asset.optString("name")) {
            "livelearn-update.json" -> manifestUrl = asset.optString("browser_download_url")
            "app-release.apk" -> apkUrl = asset.optString("browser_download_url")
        }
    }
    if (manifestUrl.isBlank() || apkUrl.isBlank()) return@withContext null
    val manifest = readJson(manifestUrl)
    if (!manifest.optBoolean("mandatory", true)) return@withContext null
    val versionCode = manifest.optInt("versionCode", 0)
    val versionName = manifest.optString("versionName", "new version")
    if (versionCode <= BuildConfig.VERSION_CODE) return@withContext null
    AppUpdate(versionCode, versionName, apkUrl)
}

private fun readJson(address: String): JSONObject {
    val connection = URL(address).openConnection() as HttpURLConnection
    connection.connectTimeout = 12000
    connection.readTimeout = 15000
    connection.setRequestProperty("Accept", "application/vnd.github+json")
    connection.setRequestProperty("X-GitHub-Api-Version", "2022-11-28")
    try {
        val code = connection.responseCode
        if (code !in 200..299) throw IllegalStateException("Update check failed (HTTP $code).")
        val body = connection.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        return JSONObject(body)
    } finally {
        connection.disconnect()
    }
}

internal fun downloadLiveLearnApk(
    address: String,
    cacheDirectory: File,
    onProgress: (Long, Long) -> Unit
): File {
    val folder = File(cacheDirectory, "updates")
    if (!folder.exists() && !folder.mkdirs()) {
        throw IllegalStateException("Could not prepare storage for the update.")
    }
    val target = File(folder, "livelearn-update.apk")
    val temporary = File(folder, "livelearn-update.apk.part")
    val connection = URL(address).openConnection() as HttpURLConnection
    connection.connectTimeout = 15000
    connection.readTimeout = 60000
    connection.instanceFollowRedirects = true
    try {
        val code = connection.responseCode
        if (code !in 200..299) throw IllegalStateException("APK download failed (HTTP $code).")
        val totalBytes = connection.contentLengthLong.coerceAtLeast(0L)
        var downloadedBytes = 0L
        connection.inputStream.use { input ->
            FileOutputStream(temporary).use { output ->
                val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    output.write(buffer, 0, count)
                    downloadedBytes += count
                    onProgress(downloadedBytes, totalBytes)
                }
                output.flush()
            }
        }
        if (!temporary.exists() || temporary.length() < 1_000_000L) {
            throw IllegalStateException("The downloaded APK is incomplete. Please retry.")
        }
        if (target.exists()) target.delete()
        if (!temporary.renameTo(target)) {
            temporary.copyTo(target, overwrite = true)
            temporary.delete()
        }
        return target
    } finally {
        connection.disconnect()
        if (temporary.exists()) temporary.delete()
    }
}
