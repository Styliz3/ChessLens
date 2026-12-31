package com.chesslens

import android.content.Context
import android.os.SystemClock
import java.net.URL
import java.util.UUID
import javax.net.ssl.HttpsURLConnection
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow

/** The activity and capture service share one lease. No device or account ID. */
internal object LiveSessions {
    private const val URL_ACTIVE = "https://chesslens-online.aqua-lemon-7483.chatgpt.site/active"
    private val worker = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    val caption = MutableStateFlow("Connecting to ChessLens…")
    private var appOpen = false
    private var overlayOpen = false
    private var task: Job? = null
    private var token = ""
    private var lastAttempt = -90000L
    private var lastSuccess = -90000L

    private fun prefs(c: Context) = c.getSharedPreferences("lens_online", Context.MODE_PRIVATE)
    fun enabled(c: Context) = prefs(c).getBoolean("enabled", true)
    fun allow(c: Context, value: Boolean) {
        prefs(c).edit().putBoolean("enabled", value).apply()
        update(c)
    }
    fun foreground(c: Context, open: Boolean) { appOpen = open; update(c) }
    fun capture(c: Context, open: Boolean) { overlayOpen = open; update(c) }

    private fun update(ctx: Context) {
        val allowed = enabled(ctx)
        if (!allowed || !(appOpen || overlayOpen)) {
            task?.cancel()
            task = null
            if (!allowed) {
                lastSuccess = -90000L
                caption.value = "Online count off"
            }
            return
        }
        if (task?.isActive == true) return
        task = worker.launch {
            var retryMs = 5000L
            val age = SystemClock.elapsedRealtime() - lastSuccess
            if (age < 30000L) delay(30000L - age)
            if (age >= 90000L) caption.value = "Connecting to ChessLens…"
            while (isActive) {
                val now = SystemClock.elapsedRealtime()
                if (token.isEmpty() || now - lastAttempt >= 90000L)
                    token = UUID.randomUUID().toString().replace("-", "")
                lastAttempt = now
                val id = token
                val n = withContext(Dispatchers.IO) {
                    try { count(id) } catch (_: Exception) { null }
                }
                ensureActive()
                if (n != null) {
                    lastSuccess = SystemClock.elapsedRealtime()
                    caption.value = java.text.NumberFormat.getIntegerInstance().format(n) + " online in ChessLens"
                    retryMs = 5000L
                    delay(30000L)
                } else {
                    caption.value = "Online count unavailable · retrying"
                    delay(retryMs)
                    retryMs = (retryMs * 2).coerceAtMost(30000L)
                }
            }
        }
    }

    private fun count(id: String): Int {
        val connection = URL(URL_ACTIVE).openConnection() as HttpsURLConnection
        try {
            connection.connectTimeout = 5000
            connection.readTimeout = 5000
            connection.useCaches = false
            connection.instanceFollowRedirects = false
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.setRequestProperty("Content-Type","text/plain")
            connection.setFixedLengthStreamingMode(32)
            connection.outputStream.use { it.write(id.toByteArray(Charsets.US_ASCII)) }
            check(connection.responseCode == 200 && connection.contentLength <= 10)
            return connection.inputStream.use { input ->
                val out = StringBuilder()
                while (true) {
                    val b = input.read()
                    if (b < 0) break
                    check(b in 48..57 && out.length < 10)
                    out.append(b.toChar())
                }
                out.toString().toInt().also { check(it >= 1) }
            }
        } finally { connection.disconnect() }
    }
}
