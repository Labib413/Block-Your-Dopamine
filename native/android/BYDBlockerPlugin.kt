package com.byd.blockyourdopamine

import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.net.VpnService
import android.os.Process
import android.provider.Settings
import android.text.TextUtils
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONArray
import org.json.JSONObject

/**
 * Capacitor native bridge matching src/services/platformBridge.ts.
 * Copy into android/app/src/main/java/com/byd/blockyourdopamine/ after running `npx cap add android`,
 * and register it in MainActivity.kt via registerPlugin(BYDBlockerPlugin::class.java).
 */
@CapacitorPlugin(name = "BYDBlockerPlugin")
class BYDBlockerPlugin : Plugin() {

    companion object {
        const val PREFS_NAME = "byd_blocker_prefs"
        const val KEY_RULES_JSON = "rules_json"
        const val KEY_DEPEX_ACTIVE = "depex_active"
        const val KEY_DEPEX_UNTIL_MS = "depex_until_ms"
        const val KEY_LAST_SYNC_AT = "last_sync_at"
        const val ACTION_RULES_UPDATED = "com.byd.blockyourdopamine.RULES_UPDATED"
    }

    @PluginMethod
    fun syncBlockRules(call: PluginCall) {
        val rules = call.getArray("rules") ?: JSONArray()
        val depexActive = call.getBoolean("depexActive", false) ?: false
        val depexLockedUntilMs = call.getLong("depexLockedUntilMs", 0L) ?: 0L
        val nowIso = java.time.Instant.now().toString()

        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(KEY_RULES_JSON, rules.toString())
            .putBoolean(KEY_DEPEX_ACTIVE, depexActive)
            .putLong(KEY_DEPEX_UNTIL_MS, depexLockedUntilMs)
            .putString(KEY_LAST_SYNC_AT, nowIso)
            .apply()

        // Notify active Accessibility and Local VPN services to reload immediately
        val updateIntent = Intent(ACTION_RULES_UPDATED).setPackage(context.packageName)
        context.sendBroadcast(updateIntent)

        // Start/refresh local DNS VPN blocker when website rules exist and permission is granted
        if (VpnService.prepare(context) == null && hasActiveWebsiteRules(rules)) {
            val vpnIntent = Intent(context, BYDLocalVpnService::class.java).apply {
                action = BYDLocalVpnService.ACTION_START
            }
            context.startForegroundService(vpnIntent)
        }

        val ret = JSObject().apply {
            put("ok", true)
            put("enforcedCount", countActiveRules(rules))
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun getPermissionStatus(call: PluginCall) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val usageStats = hasUsageStatsPermission()
        val accessibility = isAccessibilityServiceEnabled()
        val overlay = Settings.canDrawOverlays(context)
        val vpn = VpnService.prepare(context) == null
        val deviceAdmin = isDeviceAdminActive()

        val ret = JSObject().apply {
            put("usageStatsGranted", usageStats)
            put("accessibilityGranted", accessibility)
            put("overlayGranted", overlay)
            put("vpnGranted", vpn)
            put("deviceAdminGranted", deviceAdmin)
            put("adminElevationGranted", false)
            put("blockerActive", accessibility || usageStats || vpn)
            put("lastRuleSyncAt", prefs.getString(KEY_LAST_SYNC_AT, null))
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun requestPermission(call: PluginCall) {
        val permission = call.getString("permission") ?: ""
        val activity = activity ?: run {
            call.reject("Activity unavailable")
            return
        }

        when (permission) {
            "usage_stats" -> {
                activity.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
                call.resolve(JSObject().put("granted", hasUsageStatsPermission()))
            }
            "accessibility" -> {
                activity.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                call.resolve(JSObject().put("granted", isAccessibilityServiceEnabled()))
            }
            "overlay" -> {
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:${context.packageName}")
                )
                activity.startActivity(intent)
                call.resolve(JSObject().put("granted", Settings.canDrawOverlays(context)))
            }
            "vpn" -> {
                val prepareIntent = VpnService.prepare(context)
                if (prepareIntent != null) {
                    activity.startActivityForResult(prepareIntent, 4401)
                    call.resolve(JSObject().put("granted", false))
                } else {
                    val startIntent = Intent(context, BYDLocalVpnService::class.java).apply {
                        action = BYDLocalVpnService.ACTION_START
                    }
                    context.startForegroundService(startIntent)
                    call.resolve(JSObject().put("granted", true))
                }
            }
            "device_admin" -> {
                val componentName = android.content.ComponentName(
                    context,
                    "${context.packageName}.BYDDeviceAdminReceiver"
                )
                val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
                    putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, componentName)
                    putExtra(
                        DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                        "Prevents uninstalling BYD while a strict DEPEX focus lock is active."
                    )
                }
                activity.startActivity(intent)
                call.resolve(JSObject().put("granted", isDeviceAdminActive()))
            }
            else -> call.reject("Unknown permission key: $permission")
        }
    }

    private fun hasUsageStatsPermission(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.unsafeCheckOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            Process.myUid(),
            context.packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun isAccessibilityServiceEnabled(): Boolean {
        val expected = "${context.packageName}/${BYDBlockerAccessibilityService::class.java.name}"
        val enabledServices = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        val splitter = TextUtils.SimpleStringSplitter(':')
        splitter.setString(enabledServices)
        while (splitter.hasNext()) {
            if (splitter.next().equals(expected, ignoreCase = true)) {
                return true
            }
        }
        return false
    }

    private fun isDeviceAdminActive(): Boolean {
        val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val componentName = android.content.ComponentName(
            context,
            "${context.packageName}.BYDDeviceAdminReceiver"
        )
        return dpm.isAdminActive(componentName)
    }

    private fun hasActiveWebsiteRules(rules: JSONArray): Boolean {
        for (i in 0 until rules.length()) {
            val obj = rules.optJSONObject(i) ?: continue
            if (obj.optBoolean("isActive", true) && obj.optString("type") == "website") {
                return true
            }
        }
        return false
    }

    private fun countActiveRules(rules: JSONArray): Int {
        var count = 0
        for (i in 0 until rules.length()) {
            val obj: JSONObject = rules.optJSONObject(i) ?: continue
            if (obj.optBoolean("isActive", true)) count++
        }
        return count
    }
}
