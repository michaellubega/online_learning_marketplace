package us.orion13.livelearn

import android.content.Context
import android.app.DownloadManager
import android.net.Uri
import android.os.Environment
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.delay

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

private data class DownloadSnapshot(
    val status: Int,
    val downloaded: Long,
    val total: Long,
    val reason: Int,
    val localUri: String?
)

private fun queryDownload(manager: DownloadManager, id: Long): DownloadSnapshot? {
    val cursor = manager.query(DownloadManager.Query().setFilterById(id)) ?: return null
    return cursor.use {
        if (!it.moveToFirst()) return@use null
        DownloadSnapshot(
            status = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)),
            downloaded = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)),
            total = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)).coerceAtLeast(0L),
            reason = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON)),
            localUri = it.getString(it.getColumnIndexOrThrow(DownloadManager.COLUMN_LOCAL_URI))
        )
    }
}

private fun clearDownloadState(prefs: android.content.SharedPreferences) {
    prefs.edit().remove("download_id").remove("download_url").apply()
}

internal suspend fun downloadLiveLearnApk(
    context: Context,
    address: String,
    versionCode: Int,
    cacheDirectory: File,
    onProgress: (Long, Long) -> Unit
): File {
    val manager = context.getSystemService(DownloadManager::class.java)
        ?: throw IllegalStateException("System downloader unavailable.")
    val prefs = context.getSharedPreferences("livelearn_update_download", Context.MODE_PRIVATE)
    val folder = File(cacheDirectory, "updates")
    if (!folder.exists() && !folder.mkdirs()) {
        throw IllegalStateException("Could not prepare update storage.")
    }

    var downloadId = prefs.getLong("download_id", -1L)
    val storedUrl = prefs.getString("download_url", "")
    if (downloadId >= 0L && storedUrl != address) {
        manager.remove(downloadId)
        clearDownloadState(prefs)
        downloadId = -1L
    }

    if (downloadId < 0L || queryDownload(manager, downloadId) == null) {
        val request = DownloadManager.Request(Uri.parse(address))
            .setTitle("LiveLearn update")
            .setDescription("Downloading version $versionCode")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, "livelearn-update.apk")
        downloadId = manager.enqueue(request)
        prefs.edit()
            .putLong("download_id", downloadId)
            .putString("download_url", address)
            .apply()
    }

    val startedAt = System.currentTimeMillis()
    var completed: DownloadSnapshot? = null
    while (completed == null) {
        val state = queryDownload(manager, downloadId)
            ?: throw IllegalStateException("Download stopped. Tap Update to retry.")
        onProgress(state.downloaded, state.total)
        when (state.status) {
            DownloadManager.STATUS_SUCCESSFUL -> completed = state
            DownloadManager.STATUS_FAILED -> {
                manager.remove(downloadId)
                clearDownloadState(prefs)
                val message = when (state.reason) {
                    DownloadManager.ERROR_INSUFFICIENT_SPACE -> "Not enough storage. Free space and retry."
                    DownloadManager.ERROR_DEVICE_NOT_FOUND -> "Storage unavailable. Retry the update."
                    DownloadManager.ERROR_CANNOT_RESUME,
                    DownloadManager.ERROR_HTTP_DATA_ERROR,
                    DownloadManager.ERROR_HTTP_EXCEPTION -> "Network interrupted. Tap Update to retry."
                    else -> "Download failed. Tap Update to retry."
                }
                throw IllegalStateException(message)
            }
        }
        if (completed == null) {
            if (System.currentTimeMillis() - startedAt > 45 * 60 * 1000L) {
                throw IllegalStateException("Download paused too long. Tap Update to resume.")
            }
            delay(600)
        }
    }

    val downloadUri = completed.localUri?.let(Uri::parse)
        ?: manager.getUriForDownloadedFile(downloadId)
        ?: throw IllegalStateException("Downloaded file is missing. Tap Update to retry.")
    val temporary = File(folder, "livelearn-update.apk.part")
    val target = File(folder, "livelearn-update.apk")
    if (temporary.exists()) temporary.delete()
    val expectedLength = completed.total
    context.contentResolver.openInputStream(downloadUri)?.use { input ->
        FileOutputStream(temporary).use { output ->
            val buffer = ByteArray(64 * 1024)
            var copied = 0L
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                output.write(buffer, 0, count)
                copied += count
                onProgress(copied, expectedLength)
            }
            output.flush()
        }
    } ?: throw IllegalStateException("Could not open downloaded APK. Tap Update to retry.")

    if (!temporary.exists() || temporary.length() < 1_000_000L ||
        (expectedLength > 0L && temporary.length() != expectedLength)
    ) {
        temporary.delete()
        throw IllegalStateException("Download incomplete. Tap Update to retry.")
    }
    if (target.exists()) target.delete()
    if (!temporary.renameTo(target)) {
        temporary.copyTo(target, overwrite = true)
        temporary.delete()
    }
    manager.remove(downloadId)
    clearDownloadState(prefs)
    return target
}
