package com.byd.blockyourdopamine

import android.accessibilityservice.AccessibilityService
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONArray
import java.time.Instant
import java.util.Locale

/**
 * AccessibilityService template that enforces offline Android app and browser URL blocking.
 * Reads rules saved locally by BYDBlockerPlugin so protection keeps running without internet.
 *
 * Register in AndroidManifest.xml with android.permission.BIND_ACCESSIBILITY_SERVICE
 * and point meta-data to @xml/byd_accessibility_service_config.
 */
class BYDBlockerAccessibilityService : AccessibilityService() {

    private var blockedPackages: Set<String> = emptySet()
    private var blockedDomains: Set<String> = emptySet()
    private var depexUntilMs: Long = 0L

    private val browserUrlBarIds = mapOf(
        "com.android.chrome" to "com.android.chrome:id/url_bar",
        "org.mozilla.firefox" to "org.mozilla.firefox:id/mozac_browser_toolbar_url_view",
        "com.microsoft.emmx" to "com.microsoft.emmx:id/url_bar",
        "com.brave.browser" to "com.brave.browser:id/url_bar"
    )

    private val settingsPackages = setOf(
        "com.android.settings"
    )

    private val rulesReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            reloadRules()
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        reloadRules()
        registerReceiver(
            rulesReceiver,
            IntentFilter(BYDBlockerPlugin.ACTION_RULES_UPDATED),
            Context.RECEIVER_NOT_EXPORTED
        )
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        event ?: return
        val pkg = event.packageName?.toString() ?: return

        // Never block BYD itself
        if (pkg == packageName) return

        val nowMs = System.currentTimeMillis()
        val depexActive = depexUntilMs > nowMs

        // Anti-bypass guard: discourage opening app settings/uninstall during active DEPEX lock
        if (depexActive && settingsPackages.contains(pkg)) {
            val textJoined = event.text?.joinToString(" ")?.lowercase(Locale.ROOT) ?: ""
            if (textJoined.contains("byd") || textJoined.contains("accessibility") || textJoined.contains("device admin")) {
                bounceToHomeAndShowShield("DEPEX Lock Active", "Settings changes are locked until your session ends.")
                return
            }
        }

        // 1. Block native Android apps
        if (blockedPackages.contains(pkg)) {
            bounceToHomeAndShowShield("App Blocked by BYD", "$pkg is blocked during your focus lock.")
            return
        }

        // 2. Inspect URL bar in supported mobile browsers as a secondary shield beside BYDLocalVpnService
        val urlBarId = browserUrlBarIds[pkg] ?: return
        val root: AccessibilityNodeInfo = rootInActiveWindow ?: return
        val urlNodes = root.findAccessibilityNodeInfosByViewId(urlBarId)
        val rawUrl = urlNodes.firstOrNull()?.text?.toString()?.lowercase(Locale.ROOT) ?: return
        if (blockedDomains.any { domain -> rawUrl.contains(domain) }) {
            bounceToHomeAndShowShield("Website Blocked by BYD", "This domain is blocked across all your devices.")
        }
    }

    override fun onInterrupt() {
        // No-op
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(rulesReceiver)
        } catch (_: IllegalArgumentException) {
            // Receiver was not registered
        }
        super.onDestroy()
    }

    private fun reloadRules() {
        val prefs = getSharedPreferences(BYDBlockerPlugin.PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(BYDBlockerPlugin.KEY_RULES_JSON, "[]") ?: "[]"
        depexUntilMs = prefs.getLong(BYDBlockerPlugin.KEY_DEPEX_UNTIL_MS, 0L)

        val nowMs = System.currentTimeMillis()
        val pkgs = mutableSetOf<String>()
        val domains = mutableSetOf<String>()

        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                if (!obj.optBoolean("isActive", true)) continue

                val lockedUntilStr = obj.optString("lockedUntil", "")
                val ruleLockedUntilMs = try {
                    if (lockedUntilStr.isNotBlank()) Instant.parse(lockedUntilStr).toEpochMilli() else Long.MAX_VALUE
                } catch (_: Exception) {
                    Long.MAX_VALUE
                }
                val isDepexRule = obj.optBoolean("depexLocked", false)
                if (!isDepexRule && ruleLockedUntilMs <= nowMs) continue

                when (obj.optString("type")) {
                    "android_app" -> {
                        val id = obj.optString("nativeIdentifier").ifBlank { obj.optString("targetName") }.trim()
                        if (id.isNotBlank()) pkgs.add(id)
                    }
                    "website" -> {
                        val domain = obj.optString("targetName").trim().lowercase(Locale.ROOT)
                            .removePrefix("https://")
                            .removePrefix("http://")
                            .removePrefix("www.")
                            .substringBefore("/")
                        if (domain.isNotBlank()) domains.add(domain)
                    }
                }
            }
        } catch (_: Exception) {
            // Keep previous rules on parse failure
        }

        blockedPackages = pkgs
        blockedDomains = domains
    }

    private fun bounceToHomeAndShowShield(title: String, message: String) {
        performGlobalAction(GLOBAL_ACTION_HOME)
        val shieldIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("byd_blocked_title", title)
            putExtra("byd_blocked_message", message)
        }
        startActivity(shieldIntent)
    }
}
