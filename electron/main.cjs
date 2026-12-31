// Electron main process for BYD Windows Desktop App.
// Enforces strict .exe process termination and hosts-file domain blocking
// using rules synced from the React UI (including offline cached state).

const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');

const isDev = !app.isPackaged;
const HOSTS_PATH = process.platform === 'win32'
  ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'drivers', 'etc', 'hosts')
  : '/etc/hosts';

const BYD_START_MARKER = '# BYD-START';
const BYD_END_MARKER = '# BYD-END';
const SAFE_DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
const SAFE_EXE_RE = /^[a-zA-Z0-9._-]+\.exe$/i;

let mainWindow = null;
let tray = null;
let isQuitting = false;
let watchdogTimer = null;

let activeState = {
  userId: null,
  depexActive: false,
  depexLockedUntilMs: 0,
  rules: [],
  lastRuleSyncAt: null,
  adminElevationGranted: false,
};

function getRulesFilePath() {
  return path.join(app.getPath('userData'), 'byd-offline-rules.json');
}

function loadPersistedRules() {
  try {
    const filePath = getRulesFilePath();
    if (!fs.existsSync(filePath)) return;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (parsed && Array.isArray(parsed.rules)) {
      activeState = { ...activeState, ...parsed };
    }
  } catch (err) {
    console.warn('[BYD Desktop] Failed to load cached rules:', err.message);
  }
}

function savePersistedRules() {
  try {
    fs.writeFileSync(getRulesFilePath(), JSON.stringify(activeState, null, 2), 'utf8');
  } catch (err) {
    console.warn('[BYD Desktop] Failed to persist rules:', err.message);
  }
}

function isRuleCurrentlyLocked(rule, nowMs) {
  if (!rule || rule.isActive === false) return false;
  if (rule.depexLocked || (activeState.depexActive && activeState.depexLockedUntilMs > nowMs)) {
    return true;
  }
  if (!rule.lockedUntil) return true;
  const ts = Date.parse(rule.lockedUntil);
  return Number.isNaN(ts) ? true : ts > nowMs;
}

function normalizeDomain(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split(':')[0];
  return SAFE_DOMAIN_RE.test(cleaned) ? cleaned : null;
}

function normalizeExeName(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  return SAFE_EXE_RE.test(cleaned) ? cleaned : null;
}

function getActiveBlockedDomains() {
  const nowMs = Date.now();
  const domains = new Set();
  for (const rule of activeState.rules) {
    if (rule.type !== 'website') continue;
    if (!isRuleCurrentlyLocked(rule, nowMs)) continue;
    const d = normalizeDomain(rule.targetName);
    if (d) {
      domains.add(d);
      domains.add(`www.${d}`);
    }
  }
  return Array.from(domains);
}

function getActiveBlockedExecutables() {
  const nowMs = Date.now();
  const exes = new Set();
  for (const rule of activeState.rules) {
    if (rule.type !== 'windows_app') continue;
    if (!isRuleCurrentlyLocked(rule, nowMs)) continue;
    const exe = normalizeExeName(rule.nativeIdentifier || rule.targetName);
    if (exe) exes.add(exe);
  }
  return Array.from(exes);
}

function stripBydHostsSection(content) {
  const startIdx = content.indexOf(BYD_START_MARKER);
  const endIdx = content.indexOf(BYD_END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return content;
  }
  const before = content.slice(0, startIdx).trimEnd();
  const after = content.slice(endIdx + BYD_END_MARKER.length).trimStart();
  return [before, after].filter(Boolean).join('\n') + '\n';
}

function applyHostsFileRules() {
  if (process.platform !== 'win32') {
    return { ok: true, hostsEntries: 0, error: undefined };
  }

  const domains = getActiveBlockedDomains();
  try {
    const existing = fs.readFileSync(HOSTS_PATH, 'utf8');
    const cleanBase = stripBydHostsSection(existing);
    let nextContent = cleanBase;

    if (domains.length > 0) {
      const lines = [BYD_START_MARKER];
      for (const domain of domains) {
        lines.push(`0.0.0.0 ${domain}`);
        lines.push(`::1 ${domain}`);
      }
      lines.push(BYD_END_MARKER);
      nextContent = `${cleanBase.trimEnd()}\n\n${lines.join('\n')}\n`;
    }

    if (nextContent !== existing) {
      fs.writeFileSync(HOSTS_PATH, nextContent, 'utf8');
      execFile('ipconfig', ['/flushdns'], { windowsHide: true }, () => {});
    }

    activeState.adminElevationGranted = true;
    return { ok: true, hostsEntries: domains.length };
  } catch (err) {
    activeState.adminElevationGranted = false;
    return {
      ok: false,
      hostsEntries: 0,
      error: `Run BYD as Administrator to update Windows hosts file (${err.code || err.message}).`,
    };
  }
}

function enforceProcessWatchdog() {
  if (process.platform !== 'win32') return;
  const blockedExes = getActiveBlockedExecutables();
  if (blockedExes.length === 0) return;

  execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true }, (err, stdout) => {
    if (err || !stdout) return;
    const runningNames = new Set(
      stdout
        .split(/\r?\n/)
        .map((line) => line.split(',')[0]?.replace(/^"|"$/g, '').trim().toLowerCase())
        .filter(Boolean)
    );

    for (const exe of blockedExes) {
      if (runningNames.has(exe.toLowerCase())) {
        execFile('taskkill', ['/IM', exe, '/F'], { windowsHide: true }, () => {});
      }
    }
  });
}

function startWatchdog() {
  if (watchdogTimer) clearInterval(watchdogTimer);
  watchdogTimer = setInterval(() => {
    enforceProcessWatchdog();
    // Automatically release expired hosts-file entries
    applyHostsFileRules();
  }, 4000);
}

function isDepexCurrentlyLocked() {
  return Boolean(activeState.depexActive && activeState.depexLockedUntilMs > Date.now());
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#050505',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const iconPath = path.join(__dirname, '..', 'public', 'icons', 'icon-192.png');
  const icon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    : nativeImage.createEmpty();

  tray = new Tray(icon);
  tray.setToolTip('BYD — Block Your Dopamine');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: 'Open BYD',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          if (isDepexCurrentlyLocked()) {
            if (mainWindow) {
              mainWindow.show();
              mainWindow.focus();
            }
            return;
          }
          isQuitting = true;
          app.quit();
        },
      },
    ])
  );

  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function registerIpcHandlers() {
  ipcMain.handle('byd:sync-rules', async (_event, payload) => {
    const incomingRules = Array.isArray(payload?.rules) ? payload.rules : [];
    activeState = {
      ...activeState,
      userId: typeof payload?.userId === 'string' ? payload.userId : null,
      depexActive: Boolean(payload?.depexActive),
      depexLockedUntilMs: Number(payload?.depexLockedUntilMs || 0),
      rules: incomingRules,
      lastRuleSyncAt: new Date().toISOString(),
    };
    savePersistedRules();

    const hostsResult = applyHostsFileRules();
    enforceProcessWatchdog();

    return {
      ok: hostsResult.ok,
      activeProcessesBlocked: getActiveBlockedExecutables().length,
      hostsEntries: hostsResult.hostsEntries,
      error: hostsResult.error,
    };
  });

  ipcMain.handle('byd:get-status', async () => {
    return {
      usageStatsGranted: false,
      accessibilityGranted: false,
      overlayGranted: false,
      vpnGranted: false,
      deviceAdminGranted: false,
      adminElevationGranted: activeState.adminElevationGranted,
      blockerActive:
        getActiveBlockedExecutables().length > 0 || getActiveBlockedDomains().length > 0,
      lastRuleSyncAt: activeState.lastRuleSyncAt || undefined,
    };
  });

  ipcMain.handle('byd:set-auto-launch', async (_event, enabled) => {
    app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
    return true;
  });

  ipcMain.on('byd:show-window', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    loadPersistedRules();
    registerIpcHandlers();
    createWindow();
    createTray();
    applyHostsFileRules();
    enforceProcessWatchdog();
    startWatchdog();
  });

  app.on('before-quit', (event) => {
    if (isDepexCurrentlyLocked()) {
      event.preventDefault();
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
      return;
    }
    if (watchdogTimer) clearInterval(watchdogTimer);
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && isQuitting) {
      app.quit();
    }
  });
}
