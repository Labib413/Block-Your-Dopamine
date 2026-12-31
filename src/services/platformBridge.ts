// Unified Cross-Platform Runtime & Native Blocker Bridge
// Abstracts Web Browser, Installed PWA, Capacitor (Android), and Electron (Windows)
// so a single React codebase drives real OS-level blocking when running inside native wrappers.

export type RuntimePlatform = 'web' | 'pwa' | 'android' | 'windows';
export type BlockTargetType = 'website' | 'android_app' | 'windows_app';

export interface NativeBlockRule {
  userId: string;
  targetName: string;
  type: BlockTargetType;
  nativeIdentifier?: string;
  platformScope?: string[];
  lockedUntil: string;
  isActive: boolean;
  depexLocked: boolean;
}

export interface NativePermissionStatus {
  usageStatsGranted: boolean;
  accessibilityGranted: boolean;
  overlayGranted: boolean;
  vpnGranted: boolean;
  deviceAdminGranted: boolean;
  adminElevationGranted: boolean; // Windows hosts file & process guard
  blockerActive: boolean;
  lastRuleSyncAt?: string;
}

export interface PlatformCapabilities {
  platform: RuntimePlatform;
  isInstalledStandalone: boolean;
  canBlockNativeApps: boolean;
  canBlockSystemWebsites: boolean;
  label: string;
  description: string;
}

interface BydElectronDesktopBridge {
  platform: 'windows' | 'macos' | 'linux';
  syncBlockRules: (payload: {
    userId: string | null;
    depexActive: boolean;
    depexLockedUntilMs: number;
    rules: NativeBlockRule[];
  }) => Promise<{ ok: boolean; activeProcessesBlocked: number; hostsEntries: number; error?: string }>;
  getStatus: () => Promise<NativePermissionStatus>;
  setAutoLaunch: (enabled: boolean) => Promise<boolean>;
  showMainWindow: () => void;
}

interface BydCapacitorBlockerPlugin {
  syncBlockRules: (payload: {
    userId: string | null;
    depexActive: boolean;
    depexLockedUntilMs: number;
    rules: NativeBlockRule[];
  }) => Promise<{ ok: boolean; enforcedCount: number }>;
  getPermissionStatus: () => Promise<NativePermissionStatus>;
  requestPermission: (options: {
    permission: 'usage_stats' | 'accessibility' | 'overlay' | 'vpn' | 'device_admin';
  }) => Promise<{ granted: boolean }>;
}

declare global {
  interface Window {
    bydDesktop?: BydElectronDesktopBridge;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
      Plugins?: {
        BYDBlockerPlugin?: BydCapacitorBlockerPlugin;
      };
    };
  }
}

export function detectRuntimePlatform(): RuntimePlatform {
  if (typeof window === 'undefined') return 'web';

  if (window.bydDesktop) {
    return 'windows';
  }

  if (window.Capacitor?.isNativePlatform?.() || window.Capacitor?.getPlatform?.() === 'android') {
    return 'android';
  }

  try {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true ||
      document.referrer.includes('android-app://');
    if (isStandalone) return 'pwa';
  } catch {}

  return 'web';
}

export function getPlatformCapabilities(): PlatformCapabilities {
  const platform = detectRuntimePlatform();

  switch (platform) {
    case 'android':
      return {
        platform: 'android',
        isInstalledStandalone: true,
        canBlockNativeApps: true,
        canBlockSystemWebsites: true,
        label: 'Android Native App',
        description: 'Enforces strict app & site blocking via Android UsageStats, Accessibility, and local VPN.',
      };
    case 'windows':
      return {
        platform: 'windows',
        isInstalledStandalone: true,
        canBlockNativeApps: true,
        canBlockSystemWebsites: true,
        label: 'Windows Desktop App',
        description: 'Enforces strict .exe process termination and hosts-file domain blocking via Electron.',
      };
    case 'pwa':
      return {
        platform: 'pwa',
        isInstalledStandalone: true,
        canBlockNativeApps: false,
        canBlockSystemWebsites: false,
        label: 'Installed Web App (PWA)',
        description: 'Offline-ready standalone app. Syncs blocklists with Chrome Extension, Android & Windows.',
      };
    default:
      return {
        platform: 'web',
        isInstalledStandalone: false,
        canBlockNativeApps: false,
        canBlockSystemWebsites: false,
        label: 'Web Browser',
        description: 'Online & installable PWA. Install Android/Windows companion apps for strict OS blocking.',
      };
  }
}

export async function pushRulesToNativeBlocker(payload: {
  userId: string | null;
  depexActive: boolean;
  depexLockedUntilMs: number;
  rules: NativeBlockRule[];
}): Promise<{ syncedTo: RuntimePlatform; ok: boolean; error?: string }> {
  if (typeof window === 'undefined') {
    return { syncedTo: 'web', ok: false };
  }

  // Persist locally so native wrappers can also inspect offline rules immediately on boot
  try {
    localStorage.setItem(
      'byd_active_native_rules_v1',
      JSON.stringify({
        ...payload,
        savedAt: new Date().toISOString(),
      })
    );
  } catch {}

  const platform = detectRuntimePlatform();

  if (platform === 'windows' && window.bydDesktop?.syncBlockRules) {
    try {
      const res = await window.bydDesktop.syncBlockRules(payload);
      return { syncedTo: 'windows', ok: Boolean(res?.ok), error: res?.error };
    } catch (err) {
      return {
        syncedTo: 'windows',
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  if (platform === 'android' && window.Capacitor?.Plugins?.BYDBlockerPlugin?.syncBlockRules) {
    try {
      const res = await window.Capacitor.Plugins.BYDBlockerPlugin.syncBlockRules(payload);
      return { syncedTo: 'android', ok: Boolean(res?.ok) };
    } catch (err) {
      return {
        syncedTo: 'android',
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return { syncedTo: platform, ok: true };
}

export async function getNativePermissionStatus(): Promise<NativePermissionStatus> {
  const defaultStatus: NativePermissionStatus = {
    usageStatsGranted: false,
    accessibilityGranted: false,
    overlayGranted: false,
    vpnGranted: false,
    deviceAdminGranted: false,
    adminElevationGranted: false,
    blockerActive: false,
  };

  if (typeof window === 'undefined') return defaultStatus;
  const platform = detectRuntimePlatform();

  try {
    if (platform === 'windows' && window.bydDesktop?.getStatus) {
      return await window.bydDesktop.getStatus();
    }
    if (platform === 'android' && window.Capacitor?.Plugins?.BYDBlockerPlugin?.getPermissionStatus) {
      return await window.Capacitor.Plugins.BYDBlockerPlugin.getPermissionStatus();
    }
  } catch (err) {
    console.warn('[PlatformBridge] Failed to query native status:', err);
  }

  return defaultStatus;
}

export async function requestAndroidPermission(
  permission: 'usage_stats' | 'accessibility' | 'overlay' | 'vpn' | 'device_admin'
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const plugin = window.Capacitor?.Plugins?.BYDBlockerPlugin;
  if (!plugin?.requestPermission) return false;
  try {
    const res = await plugin.requestPermission({ permission });
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export interface PresetBlockApp {
  name: string;
  targetType: BlockTargetType;
  identifier: string;
  category: 'Social' | 'Video' | 'Messaging' | 'Gaming';
  pairedWebsite?: string;
}

export const ANDROID_APP_PRESETS: PresetBlockApp[] = [
  { name: 'Instagram', targetType: 'android_app', identifier: 'com.instagram.android', category: 'Social', pairedWebsite: 'instagram.com' },
  { name: 'TikTok', targetType: 'android_app', identifier: 'com.zhiliaoapp.musically', category: 'Video', pairedWebsite: 'tiktok.com' },
  { name: 'YouTube', targetType: 'android_app', identifier: 'com.google.android.youtube', category: 'Video', pairedWebsite: 'youtube.com' },
  { name: 'Facebook', targetType: 'android_app', identifier: 'com.facebook.katana', category: 'Social', pairedWebsite: 'facebook.com' },
  { name: 'X / Twitter', targetType: 'android_app', identifier: 'com.twitter.android', category: 'Social', pairedWebsite: 'x.com' },
  { name: 'Reddit', targetType: 'android_app', identifier: 'com.reddit.frontpage', category: 'Social', pairedWebsite: 'reddit.com' },
  { name: 'Snapchat', targetType: 'android_app', identifier: 'com.snapchat.android', category: 'Messaging', pairedWebsite: 'snapchat.com' },
  { name: 'PUBG Mobile', targetType: 'android_app', identifier: 'com.tencent.ig', category: 'Gaming' },
  { name: 'Free Fire', targetType: 'android_app', identifier: 'com.dts.freefireth', category: 'Gaming' },
];

export const WINDOWS_APP_PRESETS: PresetBlockApp[] = [
  { name: 'Discord', targetType: 'windows_app', identifier: 'Discord.exe', category: 'Messaging', pairedWebsite: 'discord.com' },
  { name: 'Steam', targetType: 'windows_app', identifier: 'steam.exe', category: 'Gaming', pairedWebsite: 'store.steampowered.com' },
  { name: 'Spotify', targetType: 'windows_app', identifier: 'Spotify.exe', category: 'Video' },
  { name: 'Telegram', targetType: 'windows_app', identifier: 'Telegram.exe', category: 'Messaging', pairedWebsite: 'web.telegram.org' },
  { name: 'WhatsApp', targetType: 'windows_app', identifier: 'WhatsApp.exe', category: 'Messaging', pairedWebsite: 'web.whatsapp.com' },
  { name: 'Valorant', targetType: 'windows_app', identifier: 'VALORANT-Win64-Shipping.exe', category: 'Gaming' },
  { name: 'Epic Games', targetType: 'windows_app', identifier: 'EpicGamesLauncher.exe', category: 'Gaming' },
  { name: 'Roblox', targetType: 'windows_app', identifier: 'RobloxPlayerBeta.exe', category: 'Gaming', pairedWebsite: 'roblox.com' },
];
