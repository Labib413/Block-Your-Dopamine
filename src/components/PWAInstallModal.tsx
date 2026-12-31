import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Download,
  Smartphone,
  Laptop,
  Globe,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Terminal,
  RefreshCw,
} from 'lucide-react';
import {
  getNativePermissionStatus,
  getPlatformCapabilities,
  NativePermissionStatus,
  requestAndroidPermission,
} from '../services/platformBridge';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  hasNativePrompt: boolean;
  onNativeInstall: () => void;
}

type HubTab = 'web' | 'android' | 'windows';

export function PWAInstallModal({
  isOpen,
  onClose,
  hasNativePrompt,
  onNativeInstall,
}: PWAInstallModalProps) {
  const [activeTab, setActiveTab] = useState<HubTab>('web');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<NativePermissionStatus | null>(null);
  const { isOnline, pendingCount, isFlushing, triggerManualSync } = useOnlineStatus();

  const capabilities = getPlatformCapabilities();

  useEffect(() => {
    if (!isOpen) return;
    if (capabilities.platform === 'android') setActiveTab('android');
    else if (capabilities.platform === 'windows') setActiveTab('windows');
    else setActiveTab('web');

    getNativePermissionStatus().then(setPermissions).catch(() => {});
  }, [isOpen, capabilities.platform]);

  if (!isOpen) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const isIOS =
    typeof navigator !== 'undefined' &&
    /iphone|ipad|ipod/i.test(navigator.userAgent);

  const handleCopy = (key: string, value: string) => {
    if (!navigator.clipboard || !value) return;
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleAndroidPermission = async (
    perm: 'usage_stats' | 'accessibility' | 'overlay' | 'vpn' | 'device_admin'
  ) => {
    await requestAndroidPermission(perm);
    const updated = await getNativePermissionStatus();
    setPermissions(updated);
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 14 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#0d0e11] shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-white/[0.06] px-6 py-5">
            <div>
              <h3 className="text-lg font-bold tracking-tight text-white">
                Apps &amp; Device Protection
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/50">
                <span>Running as {capabilities.label}</span>
                <span aria-hidden="true">·</span>
                <span>{isOnline ? 'Online' : 'Offline'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {pendingCount} queued
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg border border-white/10 bg-white/5 p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Segmented Platform Tabs */}
          <div className="border-b border-white/[0.06] px-4 sm:px-6 py-3 overflow-x-auto scrollbar-hide">
            <div className="flex w-fit max-w-full items-center gap-1 rounded-xl bg-black/50 p-1">
              {(
                [
                  { id: 'web', label: 'Web PWA', icon: Globe },
                  { id: 'android', label: 'Android App', icon: Smartphone },
                  { id: 'windows', label: 'Windows App', icon: Laptop },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === id
                      ? 'bg-[#39FF14] text-black'
                      : 'text-white/55 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          <div className="max-h-[65vh] overflow-y-auto px-6 py-5 space-y-5">
            {activeTab === 'web' && (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-white">
                      Install offline-ready BYD app
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-white/55">
                      Caches screens, assets, and your Firestore workspace locally so focus timers, planner, and rules work offline and sync automatically on reconnect.
                    </p>
                  </div>
                  {capabilities.isInstalledStandalone ? (
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#39FF14] shrink-0">
                      <CheckCircle2 className="h-4 w-4" />
                      Installed
                    </span>
                  ) : hasNativePrompt ? (
                    <button
                      type="button"
                      onClick={onNativeInstall}
                      className="flex items-center justify-center gap-2 rounded-xl bg-[#39FF14] px-4 py-2.5 text-xs font-bold text-black transition-colors hover:bg-[#32e010] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                      Install App
                    </button>
                  ) : null}
                </div>

                <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06] text-xs">
                  <div className="flex items-start gap-3 py-3">
                    <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-white/50" />
                    <p className="leading-relaxed text-white/65">
                      <strong className="text-white">Android Chrome / Edge:</strong> Open the browser menu (<span className="font-mono">⋮</span>) and choose <strong className="text-white">Install app</strong> or <strong className="text-white">Add to Home screen</strong>.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 py-3">
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-white/50" />
                    <p className="leading-relaxed text-white/65">
                      <strong className="text-white">{isIOS ? 'iPhone / iPad Safari (Your device):' : 'iPhone / iPad Safari:'}</strong> Tap <strong className="text-white">Share</strong> in Safari, then choose <strong className="text-white">Add to Home Screen</strong>.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 py-3">
                    <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-white/50" />
                    <p className="leading-relaxed text-white/65">
                      <strong className="text-white">Windows / macOS Chrome or Edge:</strong> Click the install icon inside the browser address bar to run BYD as a standalone desktop window.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopy('url', appUrl)}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    {copiedKey === 'url' ? (
                      <Check className="h-3.5 w-3.5 text-[#39FF14]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === 'url' ? 'App URL copied' : 'Copy app URL'}
                  </button>

                  {pendingCount > 0 && isOnline && (
                    <button
                      type="button"
                      onClick={triggerManualSync}
                      disabled={isFlushing}
                      className="flex items-center gap-2 rounded-lg bg-[#39FF14]/15 px-3 py-2 text-xs font-semibold text-[#39FF14] transition-colors hover:bg-[#39FF14]/25 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isFlushing ? 'animate-spin' : ''}`} />
                      Sync {pendingCount} queued items
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'android' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-[#39FF14]" />
                    Strict Android Blocker (Capacitor + Kotlin)
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/60">
                    The web browser sandbox cannot block other Android apps. Packaging this project with the included Capacitor wrapper enables real OS-level app blocking, DNS-level website blocking offline, and DEPEX anti-tamper protection.
                  </p>
                </div>

                {/* Permission Checklist */}
                <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                  {[
                    {
                      key: 'usage_stats' as const,
                      title: 'Usage Access',
                      desc: 'Detects when a blocked app is launched in foreground.',
                      granted: permissions?.usageStatsGranted,
                    },
                    {
                      key: 'accessibility' as const,
                      title: 'Accessibility Service',
                      desc: 'Blocks restricted apps & browser URLs instantaneously.',
                      granted: permissions?.accessibilityGranted,
                    },
                    {
                      key: 'overlay' as const,
                      title: 'Display Over Other Apps',
                      desc: 'Shows the unbypassable BYD lock screen during sessions.',
                      granted: permissions?.overlayGranted,
                    },
                    {
                      key: 'vpn' as const,
                      title: 'Local VPN DNS Filter',
                      desc: 'Blocks listed domains across all browsers, even offline.',
                      granted: permissions?.vpnGranted,
                    },
                    {
                      key: 'device_admin' as const,
                      title: 'Device Admin (DEPEX Guard)',
                      desc: 'Prevents uninstall or force-disable while DEPEX lock is active.',
                      granted: permissions?.deviceAdminGranted,
                    },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white">{item.title}</p>
                        <p className="text-[11px] text-white/50">{item.desc}</p>
                      </div>
                      {capabilities.platform === 'android' ? (
                        <button
                          type="button"
                          onClick={() => handleAndroidPermission(item.key)}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                            item.granted
                              ? 'bg-[#39FF14]/15 text-[#39FF14]'
                              : 'bg-white/10 text-white hover:bg-white/20'
                          }`}
                        >
                          {item.granted ? 'Enabled' : 'Enable'}
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-white/40 whitespace-nowrap shrink-0">
                          APK only
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Build Commands */}
                <div className="space-y-2 rounded-xl border border-white/[0.08] bg-black/50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-white/80">
                      <Terminal className="h-3.5 w-3.5 text-[#39FF14]" />
                      Build Android APK (outside browser)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          'android_cmd',
                          'npm run build && npx cap sync android && npx cap open android'
                        )
                      }
                      className="flex items-center gap-1 text-[11px] text-white/60 hover:text-white cursor-pointer"
                    >
                      {copiedKey === 'android_cmd' ? (
                        <Check className="h-3 w-3 text-[#39FF14]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === 'android_cmd' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="overflow-x-auto font-mono text-[11px] text-[#39FF14]/90">
{`npm run build
npx cap add android   # first time only
npx cap sync android
npx cap open android  # build signed APK in Android Studio`}
                  </pre>
                </div>
              </div>
            )}

            {activeTab === 'windows' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-[#39FF14]" />
                    Strict Windows Desktop Blocker (Electron)
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/60">
                    The included Electron desktop wrapper runs in the Windows system tray, terminates blocked <span className="font-mono text-white/80">.exe</span> apps during active locks, and enforces system-wide domain blocks via the Windows <span className="font-mono text-white/80">hosts</span> file—working offline across Chrome, Edge, and Firefox.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06] text-xs">
                  <div className="flex items-center justify-between py-3">
                    <span className="text-white/75">Background Tray &amp; Auto-Launch</span>
                    <span className="font-mono text-white/45">
                      {capabilities.platform === 'windows' ? 'Active' : 'Electron build'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-white/75">Executable Watchdog (.exe killer)</span>
                    <span className="font-mono text-white/45">
                      {permissions?.blockerActive ? 'Monitoring' : 'Ready on PC'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-white/75">System Hosts File Domain Block</span>
                    <span className="font-mono text-white/45">
                      {permissions?.adminElevationGranted ? 'Admin granted' : 'Requires Admin'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-white/[0.08] bg-black/50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-white/80">
                      <Terminal className="h-3.5 w-3.5 text-[#39FF14]" />
                      Build Windows .exe Installer (outside browser)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          'win_cmd',
                          'npm run build && electron-builder --win --config electron-builder.json'
                        )
                      }
                      className="flex items-center gap-1 text-[11px] text-white/60 hover:text-white cursor-pointer"
                    >
                      {copiedKey === 'win_cmd' ? (
                        <Check className="h-3 w-3 text-[#39FF14]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === 'win_cmd' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="overflow-x-auto font-mono text-[11px] text-[#39FF14]/90">
{`npm run build
npm install -D electron electron-builder
npx electron-builder --win --config electron-builder.json`}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-6 py-3.5 text-[11px] text-white/45">
            <span>Offline-first PWA · Auto Firestore Sync · Strict DEPEX Lock</span>
            <span>All devices share one account</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
