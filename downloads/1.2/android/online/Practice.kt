package com.chesslens

import android.content.Context

internal object BotSession {
    private var played = 0
    private var limit = 0
    private fun prefs(c: Context) = c.getSharedPreferences("lens_practice", Context.MODE_PRIVATE)
    fun limit(c: Context) = prefs(c).getInt("moves", 0).coerceIn(0, 50)
    fun setLimit(c: Context, n: Int) { prefs(c).edit().putInt("moves", n).apply() }
    fun begin(c: Context) { limit = limit(c); played = 0 }
    fun finished(): Boolean { played++; return limit > 0 && played >= limit }

    // Only visible labels in the focused app can identify a supported practice board.
    private val practice = Regex("""(?i)\b(?:vs\.?\s+(?:a\s+)?(?:bot|computer)|(?:play|playing)\s+(?:against\s+)?(?:a\s+)?(?:bot|computer)|bot game|computer opponent|opponent\s*[:·-]\s*bot|(?:bot|computer)\s*[(·•-]\s*\d+)\b|/play/computer\b|\(bot\)""")
    private val online = Regex("""(?i)\b(?:rated game|ranked match|find opponent|live chess|online game|matchmaking|play a human)\b|/(?:game/live|play/online)\b""")
    @Suppress("DEPRECATION")
    fun confirmed(app: String): Boolean {
        val root = MoveAccess.live?.rootInActiveWindow ?: return false
        try {
            if (root.packageName?.toString() != app) return false
            var found = false
            for (word in listOf("bot","computer","rated","ranked","online","opponent","live","matchmaking","human")) {
                val nodes = root.findAccessibilityNodeInfosByText(word) ?: continue
                try {
                    for (node in nodes) {
                        if (!node.isVisibleToUser || node.isEditable || node.packageName?.toString() != app) continue
                        for (str in listOfNotNull(node.text,node.contentDescription)) {
                            val label = str.toString().take(240)
                            if (online.containsMatchIn(label)) return false
                            if (!node.isClickable && practice.containsMatchIn(label)) found = true
                        }
                    }
                } finally { nodes.forEach { it.recycle() } }
            }
            return found
        } catch (_: RuntimeException) { return false }
        finally { root.recycle() }
    }
}
