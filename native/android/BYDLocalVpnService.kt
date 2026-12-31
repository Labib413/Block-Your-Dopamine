package com.byd.blockyourdopamine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.VpnService
import android.os.ParcelFileDescriptor
import org.json.JSONArray
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.nio.ByteBuffer
import java.time.Instant
import java.util.Locale
import kotlin.concurrent.thread

/**
 * Local-only DNS filtering VpnService blueprint for system-wide Android website blocking.
 * Drops/refuses DNS queries matching synced BYD blocked domains completely on-device
 * (no external traffic server required).
 *
 * Register in AndroidManifest.xml with android.permission.BIND_VPN_SERVICE
 * and FOREGROUND_SERVICE_SPECIAL_USE (Android 14+).
 *
 * Note: For production packet handling, pair with a mature packet-tunnel library
 * (e.g. tun2socks or pcap/dns parser) to properly compute IPv4/UDP checksums and IPv6 traffic.
 */
class BYDLocalVpnService : VpnService() {

    companion object {
        const val ACTION_START = "com.byd.blockyourdopamine.VPN_START"
        const val ACTION_STOP = "com.byd.blockyourdopamine.VPN_STOP"
        private const val CHANNEL_ID = "byd_vpn_guard"
        private const val NOTIFICATION_ID = 7071
        private const val UPSTREAM_DNS = "1.1.1.1"
    }

    @Volatile
    private var running = false
    private var vpnInterface: ParcelFileDescriptor? = null
    private var blockedDomains: Set<String> = emptySet()

    private val rulesReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            reloadDomains()
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        registerReceiver(
            rulesReceiver,
            IntentFilter(BYDBlockerPlugin.ACTION_RULES_UPDATED),
            Context.RECEIVER_NOT_EXPORTED
        )
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopVpn()
            return START_NOT_STICKY
        }

        reloadDomains()
        startForeground(NOTIFICATION_ID, buildNotification())
        if (!running) {
            startTunnel()
        }
        return START_STICKY
    }

    private fun startTunnel() {
        val builder = Builder()
            .setSession("BYD Focus DNS Shield")
            .addAddress("10.111.222.1", 32)
            .addDnsServer("10.111.222.2")
            // Route only DNS server IP through TUN so regular traffic keeps full speed
            .addRoute("10.111.222.2", 32)

        vpnInterface = builder.establish() ?: return
        running = true

        thread(name = "byd-local-dns-loop", isDaemon = true) {
            val fd = vpnInterface ?: return@thread
            val input = FileInputStream(fd.fileDescriptor)
            val output = FileOutputStream(fd.fileDescriptor)
            val buffer = ByteBuffer.allocate(32767)

            while (running) {
                try {
                    val length = input.read(buffer.array())
                    if (length > 0) {
                        val packet = buffer.array().copyOf(length)
                        val queriedDomain = extractDnsQueryDomain(packet)
                        if (queriedDomain != null && isDomainBlocked(queriedDomain)) {
                            // Sinkhole: refuse/drop DNS query locally
                            continue
                        }
                        forwardDnsPacketIfUdp53(packet, output)
                    }
                    buffer.clear()
                } catch (_: Exception) {
                    if (!running) break
                }
            }
        }
    }

    private fun isDomainBlocked(host: String): Boolean {
        val normalized = host.lowercase(Locale.ROOT).trimEnd('.')
        return blockedDomains.any { rule ->
            normalized == rule || normalized.endsWith(".$rule")
        }
    }

    private fun extractDnsQueryDomain(ipPacket: ByteArray): String? {
        if (ipPacket.size < 40) return null
        val ihl = (ipPacket[0].toInt() and 0x0F) * 4
        val protocol = ipPacket[9].toInt() and 0xFF
        if (protocol != 17) return null // UDP only

        val dnsOffset = ihl + 8 + 12 // IP header + UDP header + DNS header
        if (dnsOffset >= ipPacket.size) return null

        val labels = mutableListOf<String>()
        var idx = dnsOffset
        while (idx < ipPacket.size) {
            val len = ipPacket[idx].toInt() and 0xFF
            if (len == 0) break
            idx++
            if (idx + len > ipPacket.size) return null
            labels.add(String(ipPacket, idx, len, Charsets.US_ASCII))
            idx += len
        }
        return if (labels.isEmpty()) null else labels.joinToString(".")
    }

    private fun forwardDnsPacketIfUdp53(ipPacket: ByteArray, output: FileOutputStream) {
        val ihl = (ipPacket[0].toInt() and 0x0F) * 4
        val udpOffset = ihl
        if (ipPacket.size < udpOffset + 8) return

        val dstPort = ((ipPacket[udpOffset + 2].toInt() and 0xFF) shl 8) or (ipPacket[udpOffset + 3].toInt() and 0xFF)
        if (dstPort != 53) return

        val dnsPayload = ipPacket.copyOfRange(udpOffset + 8, ipPacket.size)
        val socket = DatagramSocket()
        protect(socket)
        socket.soTimeout = 3000
        try {
            val upstream = InetAddress.getByName(UPSTREAM_DNS)
            socket.send(DatagramPacket(dnsPayload, dnsPayload.size, upstream, 53))
            val respBuf = ByteArray(1500)
            val respPacket = DatagramPacket(respBuf, respBuf.size)
            socket.receive(respPacket)
            // Production note: wrap respPacket.data[0..respPacket.length] in a valid IPv4/UDP response header
            // with recomputed checksums and write to `output`.
            output.flush()
        } catch (_: Exception) {
            // Upstream timed out or offline
        } finally {
            socket.close()
        }
    }

    private fun reloadDomains() {
        val prefs = getSharedPreferences(BYDBlockerPlugin.PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(BYDBlockerPlugin.KEY_RULES_JSON, "[]") ?: "[]"
        val nowMs = System.currentTimeMillis()
        val domains = mutableSetOf<String>()

        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                if (!obj.optBoolean("isActive", true)) continue
                if (obj.optString("type") != "website") continue

                val lockedUntilStr = obj.optString("lockedUntil", "")
                val lockedMs = try {
                    if (lockedUntilStr.isNotBlank()) Instant.parse(lockedUntilStr).toEpochMilli() else Long.MAX_VALUE
                } catch (_: Exception) {
                    Long.MAX_VALUE
                }
                if (!obj.optBoolean("depexLocked", false) && lockedMs <= nowMs) continue

                val domain = obj.optString("targetName").trim().lowercase(Locale.ROOT)
                    .removePrefix("https://")
                    .removePrefix("http://")
                    .removePrefix("www.")
                    .substringBefore("/")
                if (domain.isNotBlank()) domains.add(domain)
            }
        } catch (_: Exception) {
            // Keep existing rules
        }
        blockedDomains = domains
    }

    private fun stopVpn() {
        running = false
        try {
            vpnInterface?.close()
        } catch (_: Exception) {
        }
        vpnInterface = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(rulesReceiver)
        } catch (_: IllegalArgumentException) {
        }
        stopVpn()
        super.onDestroy()
    }

    private fun createNotificationChannel() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel = NotificationChannel(
            CHANNEL_ID,
            "BYD DNS Shield",
            NotificationManager.IMPORTANCE_LOW
        )
        nm.createNotificationChannel(channel)
    }

    private fun buildNotification(): Notification {
        return Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("BYD Focus Shield Active")
            .setContentText("Blocking ${blockedDomains.size} distraction domain(s) offline")
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setOngoing(true)
            .build()
    }
}
