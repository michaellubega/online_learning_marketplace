package us.orion13.livelearn

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
internal fun MandatoryUpdateScreen(
    versionName: String,
    busy: Boolean,
    downloadedBytes: Long,
    totalBytes: Long,
    errorMessage: String,
    downloadComplete: Boolean,
    onUpdate: () -> Unit
) {
    val progress = if (totalBytes > 0) {
        (downloadedBytes.toFloat() / totalBytes).coerceIn(0f, 1f)
    } else null
    val downloadedMb = downloadedBytes / (1024f * 1024f)

    Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            modifier = Modifier.fillMaxSize().padding(28.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("Update available", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(8.dp))
            Text("Version $versionName", style = MaterialTheme.typography.bodyMedium)

            if (busy) {
                Spacer(Modifier.height(24.dp))
                if (progress == null) {
                    LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                    Text("Downloading… · %.1f MB".format(downloadedMb), style = MaterialTheme.typography.bodyMedium)
                } else {
                    LinearProgressIndicator(progress = progress, modifier = Modifier.fillMaxWidth())
                    Text("Downloading · ${(progress * 100).toInt()}% · %.1f / %.1f MB".format(downloadedMb, totalBytes / (1024f * 1024f)), style = MaterialTheme.typography.bodyMedium)
                }
            } else if (downloadComplete) {
                Spacer(Modifier.height(20.dp))
                Text("Download complete. Your update is ready to install.", style = MaterialTheme.typography.bodyMedium)
            } else if (errorMessage.isNotBlank()) {
                Spacer(Modifier.height(16.dp))
                Text(errorMessage, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
            }

            Spacer(Modifier.height(28.dp))
            Button(
                onClick = onUpdate,
                enabled = !busy,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(if (busy) "Downloading…" else if (downloadComplete) "Install update" else "Download update")
            }
        }
    }
}
