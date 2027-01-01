import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { 
  ShieldAlert, 
  ShieldCheck,
  Plus, 
  Trash2, 
  Globe, 
  Clock, 
  Lock, 
  Unlock,
  AlertTriangle,
  X,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Radio,
  ChevronDown,
  Smartphone,
  Laptop,
  Download
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { GlassCard } from "./GlassCard";
import { useApp } from "../context/AppContext";
import { cn } from "../lib/utils";
import { 
  auth,
  db, 
  collection, 
  deleteDoc, 
  deleteField,
  doc, 
  onSnapshot,
  onAuthStateChanged,
  Timestamp,
  handleFirestoreError,
  OperationType 
} from "../firebase";
import { writeBatch } from "firebase/firestore";
import { logDistractionEventInFirestore, syncDepexStateInFirestore } from "../lib/firebase";
import {
  ANDROID_APP_PRESETS,
  BlockTargetType,
  PresetBlockApp,
  WINDOWS_APP_PRESETS,
  getPlatformCapabilities,
  pushRulesToNativeBlocker,
} from "../services/platformBridge";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { PWAInstallModal } from "./PWAInstallModal";

export interface BlockedTargetDoc {
  id: string;
  docIds: string[];
  userId: string;
  targetName: string;
  displayLabel?: string;
  nativeIdentifier?: string;
  type: BlockTargetType | string;
  platformScope?: string[];
  lockedUntil: string;
  isActive: boolean;
  depexLocked?: boolean;
  createdAt: string;
}

/**
 * Sanitize user domain input:
 * Strips "http://", "https://", "www.", paths, query strings, and trailing slashes to obtain the pure hostname.
 */
export function sanitizeDomain(input: string): string {
  if (!input) return "";
  let domain = input.trim().toLowerCase();
  // Strip protocol
  domain = domain.replace(/^https?:\/\//i, "");
  // Strip www. prefix
  domain = domain.replace(/^www\./i, "");
  // Strip paths, queries, fragments
  domain = domain.split("/")[0].split("?")[0].split("#")[0];
  // Strip trailing slashes or spaces
  domain = domain.replace(/\/+$/, "").trim();
  return domain;
}

function parseDomainsFromInput(rawInput: string): string[] {
  if (!rawInput.trim()) return [];
  const parts = rawInput.split(/[\s,;]+/).map(sanitizeDomain).filter(Boolean);
  return Array.from(new Set(parts));
}

function getTargetDocId(domain: string): string {
  return `target_${domain.replace(/[^a-z0-9_\-]/gi, "_")}`.slice(0, 120);
}

function getExtensionSyncDocId(uid: string, domain: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_\-]/g, "_").slice(0, 48);
  const safeDomain = domain.replace(/[^a-zA-Z0-9_\-]/gi, "_").slice(0, 64);
  return `sync_${safeUid}_${safeDomain}`;
}

function getUserTargetsCacheKey(uid: string): string {
  return `byd_user_blocked_targets_${uid}`;
}

export function DistractionGuard() {
  const { 
    user,
    depexMode, 
    depexLockedUntil,
    toggleDepexMode, 
    lockDepexTimer,
    addNotification,
    setIsAuthModalOpen
  } = useApp();

  // Track verified Firebase Auth UID so Firestore queries strictly match request.auth.uid
  const [firebaseUid, setFirebaseUid] = useState<string | null>(() => auth.currentUser?.uid || null);
  const [authChecked, setAuthChecked] = useState<boolean>(() => Boolean(auth.currentUser));

  // Form State
  const [platformTab, setPlatformTab] = useState<"all" | BlockTargetType>("all");
  const [addTargetType, setAddTargetType] = useState<BlockTargetType>("website");
  const [domainInput, setDomainInput] = useState("");
  const [durationInput, setDurationInput] = useState<string>("30");
  const [selectedDuration, setSelectedDuration] = useState<number>(30);
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { hasNativePrompt, triggerInstall, showModal: showAppsHub, setShowModal: setShowAppsHub } = usePWAInstall();
  const capabilities = useMemo(() => getPlatformCapabilities(), []);

  // Realtime Per-User Saved & Blocked Targets from "/users/{uid}/blocked_targets"
  const [blockedTargets, setBlockedTargets] = useState<BlockedTargetDoc[]>([]);
  const [isLoadingTargets, setIsLoadingTargets] = useState(true);
  const [deniedTarget, setDeniedTarget] = useState<BlockedTargetDoc | null>(null);
  const [showConfirmDepex, setShowConfirmDepex] = useState(false);
  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  const syncedExtFingerprintsRef = useRef<Map<string, string>>(new Map());

  // Clean sanitized preview of current input (domains for website, package/exe IDs for native apps)
  const parsedInputDomains = useMemo(
    () =>
      addTargetType === "website"
        ? parseDomainsFromInput(domainInput)
        : domainInput
            .split(/[,;]+/)
            .map((s) => s.trim())
            .filter(Boolean),
    [domainInput, addTargetType]
  );
  const cleanPreview = parsedInputDomains[0] || "";

  const visibleTargets = useMemo(() => {
    if (platformTab === "all") return blockedTargets;
    return blockedTargets.filter((t) => (t.type || "website") === platformTab);
  }, [blockedTargets, platformTab]);

  // Sync Firebase Auth UID directly from Firebase SDK
  useEffect(() => {
    let mounted = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        if (mounted) {
          setFirebaseUid(fbUser.uid);
          setAuthChecked(true);
        }
        return;
      }
      try {
        if (typeof (auth as any).authStateReady === "function") {
          await (auth as any).authStateReady();
        }
      } catch {}
      if (!mounted) return;
      setFirebaseUid(auth.currentUser?.uid || null);
      setAuthChecked(true);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Effective authenticated owner UID (must match both AppContext user and Firebase Auth session)
  const ownerUid = user?.id && firebaseUid && user.id === firebaseUid ? firebaseUid : null;

  // Keep countdowns & DEPEX timer lock status refreshed every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // Real-time synchronization strictly scoped to "/users/{ownerUid}/blocked_targets"
  useEffect(() => {
    // Reset transient UI whenever user account changes or logs out
    setDomainInput("");
    setDeniedTarget(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    syncedExtFingerprintsRef.current.clear();

    if (!user || !ownerUid) {
      setBlockedTargets([]);
      setIsLoadingTargets(!authChecked && Boolean(user));
      return;
    }

    // Hydrate current user's own cached targets immediately while realtime snapshot connects
    try {
      const rawCache = localStorage.getItem(getUserTargetsCacheKey(ownerUid));
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (Array.isArray(parsed)) {
          setBlockedTargets(parsed.filter((item) => item && item.userId === ownerUid));
        }
      } else {
        setBlockedTargets([]);
      }
    } catch {
      setBlockedTargets([]);
    }

    setIsLoadingTargets(true);
    const userTargetsPath = `users/${ownerUid}/blocked_targets`;
    const targetsCol = collection(db, "users", ownerUid, "blocked_targets");

    const unsubscribe = onSnapshot(
      targetsCol,
      (snapshot) => {
        const domainMap = new Map<string, BlockedTargetDoc>();
        const now = Date.now();

        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data();
          // Strict ownership guard: ignore any document that belongs to a different userId
          if (data.userId && data.userId !== ownerUid) return;

          const targetType = (data.type || "website") as BlockTargetType;
          const normalizedName =
            targetType === "website"
              ? sanitizeDomain(data.targetName || "")
              : String(data.targetName || "").trim();
          if (!normalizedName) return;

          const candidateLockedUntil = data.lockedUntil || "";
          const candidateActive = data.isActive !== undefined ? Boolean(data.isActive) : false;
          const candidateDepexLocked = Boolean(data.depexLocked);
          const candidateExpiry = candidateLockedUntil ? new Date(candidateLockedUntil).getTime() : 0;
          const candidateIsLocked = candidateActive && candidateExpiry > now;
          const candidateCreatedAt = data.createdAt || new Date().toISOString();

          const existing = domainMap.get(normalizedName);
          if (!existing) {
            domainMap.set(normalizedName, {
              id: docSnap.id,
              docIds: [docSnap.id],
              userId: ownerUid,
              targetName: normalizedName,
              displayLabel: typeof data.displayLabel === "string" ? data.displayLabel : undefined,
              nativeIdentifier: typeof data.nativeIdentifier === "string" ? data.nativeIdentifier : undefined,
              type: targetType,
              platformScope: Array.isArray(data.platformScope) ? data.platformScope : undefined,
              lockedUntil: candidateLockedUntil,
              isActive: candidateActive,
              depexLocked: candidateDepexLocked,
              createdAt: candidateCreatedAt
            });
          } else {
            existing.docIds.push(docSnap.id);
            const existingExpiry = existing.lockedUntil ? new Date(existing.lockedUntil).getTime() : 0;
            const existingIsLocked = existing.isActive && existingExpiry > now;

            if (
              (candidateIsLocked && !existingIsLocked) ||
              (candidateIsLocked && existingIsLocked && candidateExpiry > existingExpiry) ||
              (!candidateIsLocked && !existingIsLocked && candidateCreatedAt > existing.createdAt)
            ) {
              existing.id = docSnap.id;
              existing.lockedUntil = candidateLockedUntil;
              existing.isActive = candidateActive;
              existing.depexLocked = candidateDepexLocked || Boolean(existing.depexLocked);
              existing.createdAt = candidateCreatedAt;
            }
          }
        });

        const items = Array.from(domainMap.values());

        // Sort: active locks first, then creation order
        items.sort((a, b) => {
          const aLocked = a.isActive && (a.lockedUntil ? new Date(a.lockedUntil).getTime() > now : false);
          const bLocked = b.isActive && (b.lockedUntil ? new Date(b.lockedUntil).getTime() > now : false);
          if (aLocked && !bLocked) return -1;
          if (!aLocked && bLocked) return 1;
          return a.createdAt.localeCompare(b.createdAt);
        });

        setBlockedTargets(items);
        setIsLoadingTargets(false);
        try {
          localStorage.setItem(getUserTargetsCacheKey(ownerUid), JSON.stringify(items));
        } catch {}

        // Auto-reconcile active & expired locks with top-level "/blocked_targets" so Chrome Extension stays connected
        if (auth.currentUser?.uid === ownerUid) {
          const reconBatch = writeBatch(db);
          let hasReconOps = false;

          items.forEach((item) => {
            const expiry = item.lockedUntil ? new Date(item.lockedUntil).getTime() : 0;
            const isCurrentlyLocked = item.isActive && expiry > now;
            // Allow 8s clock-skew buffer before auto-cleaning DEPEX-locked targets against Firestore request.time
            const canCleanExpired = item.isActive && expiry > 0 && (item.depexLocked ? expiry + 8000 <= now : expiry <= now);
            const fingerprint = `${isCurrentlyLocked ? "1" : "0"}:${item.depexLocked ? "1" : "0"}:${item.lockedUntil}`;
            const prevFingerprint = syncedExtFingerprintsRef.current.get(item.targetName);

            if (prevFingerprint === fingerprint && !canCleanExpired) return;
            syncedExtFingerprintsRef.current.set(item.targetName, fingerprint);

            const extRef = doc(db, "blocked_targets", getExtensionSyncDocId(ownerUid, item.targetName));
            const legacyUnownedRef = doc(db, "blocked_targets", getTargetDocId(item.targetName));

            if (isCurrentlyLocked) {
              reconBatch.set(extRef, {
                userId: ownerUid,
                targetName: item.targetName,
                ...(item.displayLabel ? { displayLabel: item.displayLabel } : {}),
                ...(item.nativeIdentifier ? { nativeIdentifier: item.nativeIdentifier } : {}),
                type: item.type || "website",
                ...(item.platformScope ? { platformScope: item.platformScope } : {}),
                lockedUntil: item.lockedUntil,
                lockedUntilTs: item.depexLocked ? Timestamp.fromMillis(expiry) : null,
                duration: Math.max(1, Math.ceil((expiry - now) / (60 * 1000))),
                isActive: true,
                depexLocked: Boolean(item.depexLocked),
                createdAt: item.createdAt || new Date().toISOString()
              });
              reconBatch.delete(legacyUnownedRef);
              hasReconOps = true;
            } else if (canCleanExpired) {
              // Clean up naturally expired lock in both private subcollection and Chrome Extension mirror
              const userDocRef = doc(db, "users", ownerUid, "blocked_targets", item.id);
              reconBatch.set(userDocRef, {
                userId: ownerUid,
                targetName: item.targetName,
                type: item.type || "website",
                lockedUntil: "",
                lockedUntilTs: null,
                duration: 0,
                isActive: false,
                depexLocked: false,
                createdAt: item.createdAt || new Date().toISOString()
              });
              reconBatch.delete(extRef);
              reconBatch.delete(legacyUnownedRef);
              hasReconOps = true;
            }
          });

          if (hasReconOps) {
            reconBatch.commit().catch((err) => {
              console.warn("[DistractionGuard] Extension sync reconciliation warning:", err);
            });
          }
        }
      },
      (error) => {
        if (!auth.currentUser || auth.currentUser.uid !== ownerUid) {
          setBlockedTargets([]);
          setIsLoadingTargets(false);
          return;
        }
        try {
          handleFirestoreError(error, OperationType.LIST, userTargetsPath);
        } catch {
          setErrorMessage("Failed to sync your private targets from Firebase.");
          setIsLoadingTargets(false);
        }
      }
    );

    return () => unsubscribe();
  }, [user, ownerUid, authChecked]);

  // Clear notifications after timeout
  useEffect(() => {
    if (successMessage) {
      const t = setTimeout(() => setSuccessMessage(null), 4000);
      return () => clearTimeout(t);
    }
  }, [successMessage]);

  useEffect(() => {
    if (errorMessage) {
      const t = setTimeout(() => setErrorMessage(null), 5000);
      return () => clearTimeout(t);
    }
  }, [errorMessage]);

  // Compute remaining time in minutes
  const getRemainingMinutes = (lockedUntilIso: string): number => {
    if (!lockedUntilIso) return 0;
    const expiry = new Date(lockedUntilIso).getTime();
    if (isNaN(expiry)) return 0;
    const diffMs = expiry - currentTime;
    return Math.max(0, Math.ceil(diffMs / (60 * 1000)));
  };

  const activeLockedCount = useMemo(
    () => blockedTargets.filter((t) => t.isActive && getRemainingMinutes(t.lockedUntil) > 0).length,
    [blockedTargets, currentTime]
  );

  // Compute authoritative DEPEX timer lock expiry (max of Firebase depex_state and DEPEX-locked targets)
  const effectiveDepexLockMs = useMemo(() => {
    if (!depexMode) return 0;
    const contextMs = depexLockedUntil ? new Date(depexLockedUntil).getTime() : 0;
    const targetsMs = blockedTargets.reduce((maxMs, t) => {
      if (!t.isActive || !t.depexLocked || !t.lockedUntil) return maxMs;
      const exp = new Date(t.lockedUntil).getTime();
      return !isNaN(exp) ? Math.max(maxMs, exp) : maxMs;
    }, 0);
    return Math.max(contextMs, targetsMs);
  }, [depexMode, depexLockedUntil, blockedTargets]);

  // Self-heal DEPEX Mode lock timer only if DEPEX is already active and targets carry an unexpired lock
  useEffect(() => {
    if (depexMode && effectiveDepexLockMs > currentTime && !depexLockedUntil) {
      lockDepexTimer(new Date(effectiveDepexLockMs).toISOString()).catch(() => {});
    }
  }, [depexMode, effectiveDepexLockMs, currentTime, depexLockedUntil, lockDepexTimer]);

  const depexRemainingMinutes = useMemo(() => {
    if (!effectiveDepexLockMs || effectiveDepexLockMs <= currentTime) return 0;
    return Math.max(1, Math.ceil((effectiveDepexLockMs - currentTime) / (60 * 1000)));
  }, [effectiveDepexLockMs, currentTime]);

  const isDepexTimerLocked = (depexMode || effectiveDepexLockMs > currentTime) && depexRemainingMinutes > 0;


  // Broadcast live lock state to any installed BYD Chrome Extension content script
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (ownerUid) {
        document.documentElement.dataset.bydUid = ownerUid;
      } else {
        delete document.documentElement.dataset.bydUid;
      }
      const activeDomains = blockedTargets
        .filter((t) => t.isActive && getRemainingMinutes(t.lockedUntil) > 0)
        .map((t) => ({
          userId: ownerUid,
          targetName: t.targetName,
          type: t.type,
          lockedUntil: t.lockedUntil,
          depexLocked: Boolean(t.depexLocked || isDepexTimerLocked),
          isActive: true
        }));
      window.postMessage(
        {
          source: "BYD_WEB_APP",
          type: "BYD_EXTENSION_SYNC",
          userId: ownerUid,
          depexMode,
          depexLockedUntil: isDepexTimerLocked ? new Date(effectiveDepexLockMs).toISOString() : null,
          blockedTargets: activeDomains
        },
        "*"
      );

      // Push live rules to Capacitor (Android) or Electron (Windows) native enforcement bridge
      pushRulesToNativeBlocker({
        userId: ownerUid,
        depexActive: Boolean(depexMode),
        depexLockedUntilMs: isDepexTimerLocked ? effectiveDepexLockMs : 0,
        rules: blockedTargets
          .filter((t) => t.isActive && getRemainingMinutes(t.lockedUntil) > 0)
          .map((t) => ({
            userId: ownerUid || "",
            targetName: t.targetName,
            type: (t.type === "android_app" || t.type === "windows_app" ? t.type : "website") as BlockTargetType,
            nativeIdentifier: t.nativeIdentifier || t.targetName,
            platformScope: t.platformScope,
            lockedUntil: t.lockedUntil,
            isActive: true,
            depexLocked: Boolean(t.depexLocked || isDepexTimerLocked),
          })),
      }).catch(() => {});
    } catch {}
  }, [ownerUid, depexMode, isDepexTimerLocked, effectiveDepexLockMs, blockedTargets, currentTime]);

  // Require an authenticated Firebase account before modifying personal targets
  const requireAuthenticatedOwner = (): string | null => {
    const currentAuthUid = auth.currentUser?.uid || null;
    if (!user?.id || !currentAuthUid || user.id !== currentAuthUid) {
      setErrorMessage("Please sign in to your account to save or lock personal targets.");
      setIsAuthModalOpen?.(true);
      return null;
    }
    return currentAuthUid;
  };

  // Quick-add preset native app (Android package or Windows .exe)
  const handleAddPresetApp = async (preset: PresetBlockApp) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const activeOwnerUid = requireAuthenticatedOwner();
    if (!activeOwnerUid) return;

    const alreadySaved = blockedTargets.some((t) => t.targetName === preset.identifier);
    if (alreadySaved) {
      setSuccessMessage(`${preset.name} is already in your Blocked Targets.`);
      return;
    }

    setIsSavingLink(true);
    try {
      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();
      const scope =
        preset.targetType === "android_app"
          ? ["android"]
          : preset.targetType === "windows_app"
            ? ["windows"]
            : ["web", "extension", "android", "windows"];

      batch.set(doc(db, "users", activeOwnerUid, "blocked_targets", getTargetDocId(preset.identifier)), {
        userId: activeOwnerUid,
        targetName: preset.identifier,
        displayLabel: preset.name,
        nativeIdentifier: preset.identifier,
        type: preset.targetType,
        platformScope: scope,
        lockedUntil: "",
        duration: 0,
        isActive: false,
        createdAt: nowIso,
      });

      await batch.commit();
      setSuccessMessage(`Added ${preset.name} (${preset.identifier}) to Blocked Targets.`);
    } catch (err: any) {
      console.error("[DistractionGuard] Preset add error:", err);
      setErrorMessage(err?.message || "Failed to add preset app.");
    } finally {
      setIsSavingLink(false);
    }
  };

  // Save one or more domains or native app IDs into the current user's private Blocked Targets list
  const handleSaveTarget = async (e?: React.FormEvent | React.MouseEvent) => {
    e?.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const activeOwnerUid = requireAuthenticatedOwner();
    if (!activeOwnerUid) return;

    if (parsedInputDomains.length === 0) {
      setErrorMessage(
        addTargetType === "website"
          ? "Enter a link to save (e.g. facebook.com, instagram.com)."
          : addTargetType === "android_app"
            ? "Enter an Android package name (e.g. com.instagram.android)."
            : "Enter a Windows executable name (e.g. Discord.exe)."
      );
      return;
    }

    if (addTargetType === "website") {
      const invalidDomain = parsedInputDomains.find((d) => !d.includes(".") || d.length < 4);
      if (invalidDomain) {
        setErrorMessage(`Invalid domain "${invalidDomain}". Use format like facebook.com.`);
        return;
      }
    } else if (addTargetType === "windows_app") {
      const invalidExe = parsedInputDomains.find((d) => !/\.exe$/i.test(d));
      if (invalidExe) {
        setErrorMessage(`Use Windows process format ending in .exe (e.g. Discord.exe).`);
        return;
      }
    } else if (addTargetType === "android_app") {
      const invalidPkg = parsedInputDomains.find((d) => !d.includes(".") || d.length < 5);
      if (invalidPkg) {
        setErrorMessage(`Use Android package format like com.instagram.android.`);
        return;
      }
    }

    const existingSet = new Set(blockedTargets.map((t) => t.targetName));
    const newTargets = parsedInputDomains.filter((d) => !existingSet.has(d));

    if (newTargets.length === 0) {
      setDomainInput("");
      setSuccessMessage("Already saved in your Blocked Targets.");
      return;
    }

    setIsSavingLink(true);
    try {
      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();
      const platformScope =
        addTargetType === "android_app"
          ? ["android"]
          : addTargetType === "windows_app"
            ? ["windows"]
            : ["web", "extension", "android", "windows"];

      newTargets.forEach((targetVal) => {
        const docRef = doc(db, "users", activeOwnerUid, "blocked_targets", getTargetDocId(targetVal));
        batch.set(docRef, {
          userId: activeOwnerUid,
          targetName: targetVal,
          nativeIdentifier: targetVal,
          type: addTargetType,
          platformScope,
          lockedUntil: "",
          duration: 0,
          isActive: false,
          createdAt: nowIso
        });
      });

      await batch.commit();
      setDomainInput("");
      setSuccessMessage(
        newTargets.length === 1
          ? `Saved ${newTargets[0]} to your Blocked Targets`
          : `Saved ${newTargets.length} targets to your Blocked Targets`
      );
    } catch (err: any) {
      console.error("[DistractionGuard] Save target error:", err);
      setErrorMessage(err?.message || "Failed to save target to your account.");
    } finally {
      setIsSavingLink(false);
    }
  };

  // Engage Guard: Locks ALL saved links in the current user's Blocked Targets at once
  const handleEngageGuard = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const activeOwnerUid = requireAuthenticatedOwner();
    if (!activeOwnerUid) return;

    if (parsedInputDomains.length > 0) {
      const invalidDomain = parsedInputDomains.find((d) => !d.includes(".") || d.length < 4);
      if (invalidDomain) {
        setErrorMessage(`Invalid domain "${invalidDomain}". Use format like facebook.com.`);
        return;
      }
    }

    const allTargetDomains = Array.from(
      new Set([
        ...blockedTargets.filter((t) => t.userId === activeOwnerUid).map((t) => t.targetName),
        ...parsedInputDomains
      ])
    );

    if (allTargetDomains.length === 0) {
      setErrorMessage("Save at least one website link first, then click Engage Guard.");
      return;
    }

    const parsedMinutes = parseInt(durationInput, 10);
    const minutes = !isNaN(parsedMinutes) && parsedMinutes > 0 ? parsedMinutes : selectedDuration;

    if (!minutes || minutes <= 0) {
      setErrorMessage("Please enter a valid duration in minutes (e.g. 15, 30, 60).");
      return;
    }

    setIsSubmitting(true);

    try {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const requestedExpiryMs = nowMs + minutes * 60 * 1000;
      // Never allow shortening an already active DEPEX timer lock
      const effectiveGlobalExpiryMs = depexMode
        ? Math.max(requestedExpiryMs, effectiveDepexLockMs || 0)
        : requestedExpiryMs;
      const effectiveGlobalIso = new Date(effectiveGlobalExpiryMs).toISOString();

      const batch = writeBatch(db);
      const existingByDomain = new Map<string, BlockedTargetDoc>(
        blockedTargets
          .filter((t) => t.userId === activeOwnerUid)
          .map((t): [string, BlockedTargetDoc] => [t.targetName, t])
      );

      allTargetDomains.forEach((domain) => {
        const existing = existingByDomain.get(domain);
        const primaryId = existing ? existing.id : getTargetDocId(domain);
        const targetRef = doc(db, "users", activeOwnerUid, "blocked_targets", primaryId);
        const extSyncRef = doc(db, "blocked_targets", getExtensionSyncDocId(activeOwnerUid, domain));

        const existingTargetMs =
          existing?.isActive && existing?.depexLocked && existing?.lockedUntil
            ? new Date(existing.lockedUntil).getTime()
            : 0;
        const targetExpiryMs = depexMode
          ? Math.max(effectiveGlobalExpiryMs, existingTargetMs)
          : requestedExpiryMs;
        const targetLockedUntil = new Date(targetExpiryMs).toISOString();
        const isDepexProtected = Boolean(depexMode || (existingTargetMs > nowMs));

        const resolvedType = (existing?.type || addTargetType || "website") as BlockTargetType;
        const resolvedScope =
          existing?.platformScope ||
          (resolvedType === "android_app"
            ? ["android"]
            : resolvedType === "windows_app"
              ? ["windows"]
              : ["web", "extension", "android", "windows"]);

        const lockPayload = {
          userId: activeOwnerUid,
          targetName: domain,
          ...(existing?.displayLabel ? { displayLabel: existing.displayLabel } : {}),
          nativeIdentifier: existing?.nativeIdentifier || domain,
          type: resolvedType,
          platformScope: resolvedScope,
          lockedUntil: targetLockedUntil,
          lockedUntilTs: isDepexProtected ? Timestamp.fromMillis(targetExpiryMs) : null,
          duration: Math.max(minutes, Math.ceil((targetExpiryMs - nowMs) / (60 * 1000))),
          isActive: true,
          depexLocked: isDepexProtected,
          createdAt: existing?.createdAt || nowIso
        };

        // 1. Update private per-user target document (for Web Dashboard)
        batch.set(targetRef, lockPayload);
        // 2. Mirror active lock to top-level "/blocked_targets" (for real-time Chrome Extension blocking)
        batch.set(extSyncRef, lockPayload);
        // Remove any legacy unowned doc for the same domain so it cannot shadow active lock state
        batch.delete(doc(db, "blocked_targets", getTargetDocId(domain)));
        syncedExtFingerprintsRef.current.set(
          domain,
          `1:${isDepexProtected ? "1" : "0"}:${targetLockedUntil}`
        );

        // Clean up any duplicate documents owned by this user for the same domain
        if (existing && existing.docIds.length > 1) {
          existing.docIds.forEach((dupId) => {
            if (dupId !== primaryId) {
              batch.delete(doc(db, "users", activeOwnerUid, "blocked_targets", dupId));
            }
          });
        }
      });

      // 3. If DEPEX Mode is ON, atomically lock DEPEX state in Firestore until timer finishes
      if (depexMode) {
        const depexStateRef = doc(db, "users", activeOwnerUid, "depex_state", "active");
        const userRef = doc(db, "users", activeOwnerUid);
        batch.set(depexStateRef, {
          userId: activeOwnerUid,
          isActive: true,
          isTimerLocked: true,
          lockedUntil: effectiveGlobalIso,
          lockedUntilTs: Timestamp.fromMillis(effectiveGlobalExpiryMs),
          updatedAt: nowIso
        });
        batch.set(
          userRef,
          {
            userId: activeOwnerUid,
            depex_mode: true,
            depex_locked_until: effectiveGlobalIso,
            updatedAt: nowIso,
            updated_at: deleteField()
          },
          { merge: true }
        );
      }

      await batch.commit();

      if (depexMode) {
        await lockDepexTimer(effectiveGlobalIso);
      }

      allTargetDomains.forEach((domain) => {
        logDistractionEventInFirestore(activeOwnerUid, {
          websiteName: domain,
          websiteUrl: domain,
          action: "lock_activated"
        });
      });

      const lockedDurationMins = Math.ceil((effectiveGlobalExpiryMs - nowMs) / (60 * 1000));

      addNotification?.(
        depexMode ? "DEPEX Guard Locked" : "Distraction Guard Engaged",
        depexMode
          ? `Unbreakable DEPEX lock active on ${allTargetDomains.length} ${allTargetDomains.length === 1 ? "target" : "targets"} for ${lockedDurationMins} minutes.`
          : `Locked ${allTargetDomains.length} saved ${allTargetDomains.length === 1 ? "target" : "targets"} for ${minutes} minutes.`
      );

      setSuccessMessage(
        depexMode
          ? `DEPEX Locked: Cannot turn off for ${lockedDurationMins}m`
          : `Shield Active: ${allTargetDomains.length} ${allTargetDomains.length === 1 ? "target" : "targets"} locked for ${minutes}m`
      );
      if (domainInput) setDomainInput("");
    } catch (err: any) {
      console.error("[DistractionGuard] Batch lock error:", err);
      setErrorMessage(
        err?.message || "Failed to engage guard. Check your Firebase database connection."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete saved target strictly from the signed-in owner's subcollection
  const handleDeleteTarget = async (target: BlockedTargetDoc) => {
    if (depexMode) {
      setErrorMessage("Deletion is forbidden while DEPEX Mode is engaged.");
      return;
    }

    const activeOwnerUid = requireAuthenticatedOwner();
    if (!activeOwnerUid) return;

    if (target.userId && target.userId !== activeOwnerUid) {
      setErrorMessage("Unauthorized: You can only modify your own targets.");
      return;
    }

    try {
      const batch = writeBatch(db);
      const idsToDelete = target.docIds?.length ? target.docIds : [target.id];
      idsToDelete.forEach((docId) => {
        batch.delete(doc(db, "users", activeOwnerUid, "blocked_targets", docId));
      });
      // Also remove from Chrome Extension sync mirror immediately
      batch.delete(doc(db, "blocked_targets", getExtensionSyncDocId(activeOwnerUid, target.targetName)));
      batch.delete(doc(db, "blocked_targets", getTargetDocId(target.targetName)));
      syncedExtFingerprintsRef.current.delete(target.targetName);

      await batch.commit();
      setSuccessMessage(`Removed ${target.targetName} from your saved targets.`);
    } catch (err: any) {
      console.error("[DistractionGuard] Delete error:", err);
      setErrorMessage("Failed to remove saved target.");
    }
  };

  // Cancel active lock on a target while keeping the link saved in Blocked Targets
  const handleCancelTargetLock = async (target: BlockedTargetDoc) => {
    if (depexMode) {
      setErrorMessage("Cancelling lock is forbidden while DEPEX Mode is engaged.");
      return;
    }

    const activeOwnerUid = requireAuthenticatedOwner();
    if (!activeOwnerUid) return;

    if (target.userId && target.userId !== activeOwnerUid) {
      setErrorMessage("Unauthorized: You can only modify your own targets.");
      return;
    }

    // Optimistic UI update for instant feel
    const previousTargets = blockedTargets;
    setBlockedTargets((prev) =>
      prev.map((item) =>
        item.targetName === target.targetName
          ? { ...item, isActive: false, lockedUntil: "" }
          : item
      )
    );

    try {
      const batch = writeBatch(db);
      const primaryId = target.id || getTargetDocId(target.targetName);
      const targetRef = doc(db, "users", activeOwnerUid, "blocked_targets", primaryId);
      const extSyncRef = doc(db, "blocked_targets", getExtensionSyncDocId(activeOwnerUid, target.targetName));

      batch.set(targetRef, {
        userId: activeOwnerUid,
        targetName: target.targetName,
        type: target.type || "website",
        lockedUntil: "",
        lockedUntilTs: null,
        duration: 0,
        isActive: false,
        depexLocked: false,
        createdAt: target.createdAt || new Date().toISOString()
      });
      // Immediately remove active lock from Chrome Extension sync collection so site unblocks right away
      batch.delete(extSyncRef);
      batch.delete(doc(db, "blocked_targets", getTargetDocId(target.targetName)));
      syncedExtFingerprintsRef.current.set(target.targetName, "0:0:");

      if (target.docIds && target.docIds.length > 1) {
        target.docIds.forEach((dupId) => {
          if (dupId !== primaryId) {
            batch.delete(doc(db, "users", activeOwnerUid, "blocked_targets", dupId));
          }
        });
      }

      await batch.commit();

      logDistractionEventInFirestore(activeOwnerUid, {
        websiteName: target.targetName,
        websiteUrl: target.targetName,
        action: "site_unlocked"
      });

      setSuccessMessage(`Guard cancelled for ${target.targetName}`);
    } catch (err: any) {
      console.error("[DistractionGuard] Cancel lock error:", err);
      setBlockedTargets(previousTargets);
      setErrorMessage("Failed to cancel lock. Please try again.");
    }
  };

  return (
    <GlassCard 
      className={cn(
        "col-span-12 xl:col-span-4 border-gray-800 bg-[#121417]/80 backdrop-blur-xl rounded-2xl p-4 sm:p-6 relative overflow-visible transition-all duration-500 h-full flex flex-col min-w-0",
        depexMode && "ring-1 ring-red-500/80 shadow-[0_0_40px_rgba(239,68,68,0.25)] border-red-500/40"
      )}
      hoverEffect={false}
    >
      {/* Depex Mode Ambient Glow */}
      {depexMode && (
        <div className="absolute inset-0 pointer-events-none rounded-2xl overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(239,68,68,0.12)_100%)]" />
        </div>
      )}

      {/* Header Bar */}
      <div className="relative z-10 flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap mb-5">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className={cn(
            "w-11 h-11 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center relative overflow-visible shadow-[0_0_15px_rgba(239,68,68,0.15)] transition-all flex-shrink-0",
            depexMode && "bg-red-500/25 border-red-500/40 shadow-[0_0_20px_rgba(239,68,68,0.4)]"
          )}>
            <ShieldAlert className={cn("w-5 h-5 text-red-500", depexMode && "animate-pulse")} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[10px] font-medium text-white/45 truncate">
                {capabilities.label} · Synced
              </span>
              <button
                type="button"
                onClick={() => setShowAppsHub(true)}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#39FF14] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                Apps
              </button>
            </div>
            <h3 className="text-lg font-sans font-bold text-white tracking-tight truncate">Distraction Guard</h3>
          </div>
        </div>

        {/* Depex Mode Toggle Box */}
        <div className="flex items-center gap-2 flex-shrink-0 relative z-20">
          <div className="flex items-center gap-1">
            {isDepexTimerLocked && (
              <Lock className="w-2.5 h-2.5 text-red-500 animate-pulse" />
            )}
            <span className={cn(
              "text-[9px] font-black uppercase tracking-[0.15em] transition-colors",
              depexMode ? "text-red-500" : "text-white/25"
            )}>
              {isDepexTimerLocked ? `DEPEX ${depexRemainingMinutes}M` : "DEPEX"}
            </span>
          </div>
          <button 
            type="button"
            onClick={async () => {
              if (depexMode && isDepexTimerLocked) {
                setErrorMessage(
                  `DEPEX Mode is locked! Cannot turn off until Engage Guard timer finishes (${depexRemainingMinutes}m left).`
                );
                return;
              }
              if (!depexMode) {
                setShowConfirmDepex(true);
                return;
              }
              const allowed = await toggleDepexMode();
              if (allowed) {
                setSuccessMessage("DEPEX Mode deactivated.");
              } else {
                setErrorMessage(
                  `DEPEX Mode is locked! Cannot turn off until Engage Guard timer finishes (${depexRemainingMinutes}m left).`
                );
              }
            }}
            className={cn(
              "w-9 h-5 rounded-full relative transition-all duration-300 border",
              depexMode ? "bg-red-500 border-red-500 shadow-[0_0_12px_rgba(239,68,68,0.4)]" : "bg-white/5 border-white/10",
              isDepexTimerLocked ? "cursor-not-allowed opacity-90 ring-1 ring-red-500/50" : "cursor-pointer"
            )}
            title={
              isDepexTimerLocked
                ? `DEPEX Locked for ${depexRemainingMinutes}m (Engage Guard active)`
                : depexMode
                  ? "Deactivate Depex Mode"
                  : "Activate Depex Mode"
            }
          >
            <motion.div 
              className={cn(
                "absolute top-0.5 w-3.5 h-3.5 rounded-full transition-all flex items-center justify-center",
                depexMode ? "bg-white" : "bg-white/30"
              )}
              animate={{ left: depexMode ? 18 : 2 }}
            />
          </button>
        </div>
      </div>

      {/* Status Alerts Feedback - Bottom-Center Pop-Up Notification */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {successMessage && (
            <motion.div 
              key="distraction-guard-success"
              initial={{ opacity: 0, y: 32, x: "-50%", scale: 0.94 }}
              animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
              exit={{ opacity: 0, y: 24, x: "-50%", scale: 0.94 }}
              transition={{ type: "spring", stiffness: 450, damping: 28 }}
              className="fixed bottom-20 md:bottom-8 left-1/2 z-[99999] pointer-events-auto px-4 py-3 rounded-2xl bg-[#0c0e12]/95 backdrop-blur-2xl border border-emerald-500/35 text-white text-xs flex items-center justify-between gap-3 shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_25px_rgba(16,185,129,0.2)] max-w-md w-[calc(100%-2rem)] sm:w-auto"
            >
              <div className="flex items-center gap-2.5 truncate">
                <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="font-semibold text-emerald-300 truncate tracking-wide">{successMessage}</span>
              </div>
              <button 
                onClick={() => setSuccessMessage(null)}
                className="text-white/40 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0 cursor-pointer ml-1"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}

          {errorMessage && (
            <motion.div 
              key="distraction-guard-error"
              initial={{ opacity: 0, y: 32, x: "-50%", scale: 0.94 }}
              animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
              exit={{ opacity: 0, y: 24, x: "-50%", scale: 0.94 }}
              transition={{ type: "spring", stiffness: 450, damping: 28 }}
              className="fixed bottom-20 md:bottom-8 left-1/2 z-[99999] pointer-events-auto px-4 py-3 rounded-2xl bg-[#0c0e12]/95 backdrop-blur-2xl border border-red-500/35 text-white text-xs flex items-center justify-between gap-3 shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_25px_rgba(239,68,68,0.2)] max-w-md w-[calc(100%-2rem)] sm:w-auto"
            >
              <div className="flex items-center gap-2.5 truncate">
                <div className="w-6 h-6 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                </div>
                <span className="font-semibold text-red-300 truncate tracking-wide">{errorMessage}</span>
              </div>
              <button 
                onClick={() => setErrorMessage(null)}
                className="text-white/40 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0 cursor-pointer ml-1"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Save Target Links + Global Timer Engage Guard Form */}
      <form onSubmit={handleEngageGuard} className="space-y-3 mb-5">
        <div className="space-y-2">
          {/* Target Type Selector: Website / Android App / Windows App */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/50 border border-white/[0.06]">
            {(
              [
                { id: "website", label: "Website", icon: Globe },
                { id: "android_app", label: "Android App", icon: Smartphone },
                { id: "windows_app", label: "Windows App", icon: Laptop },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAddTargetType(id);
                  setDomainInput("");
                }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer",
                  addTargetType === id
                    ? "bg-white/15 text-white"
                    : "text-white/45 hover:text-white/80 hover:bg-white/[0.04]"
                )}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Preset Quick-Add Chips for Android / Windows Apps */}
          {addTargetType !== "website" && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[10px] text-white/35 mr-0.5">Quick add:</span>
              {(addTargetType === "android_app" ? ANDROID_APP_PRESETS : WINDOWS_APP_PRESETS)
                .slice(0, 6)
                .map((preset) => {
                  const isAdded = blockedTargets.some((t) => t.targetName === preset.identifier);
                  return (
                    <button
                      key={preset.identifier}
                      type="button"
                      disabled={isAdded || isSavingLink}
                      onClick={() => handleAddPresetApp(preset)}
                      className={cn(
                        "px-2 py-1 rounded-md text-[10px] font-medium border transition-colors cursor-pointer disabled:cursor-default",
                        isAdded
                          ? "bg-[#39FF14]/10 border-[#39FF14]/25 text-[#39FF14]/80"
                          : "bg-white/[0.04] border-white/10 text-white/70 hover:text-white hover:bg-white/10"
                      )}
                    >
                      {isAdded ? `${preset.name} ✓` : `+ ${preset.name}`}
                    </button>
                  );
                })}
            </div>
          )}

          {/* Save Target Input + Save Button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              {addTargetType === "android_app" ? (
                <Smartphone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              ) : addTargetType === "windows_app" ? (
                <Laptop className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              ) : (
                <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              )}
              <input
                type="text"
                placeholder={
                  addTargetType === "android_app"
                    ? "Package ID (e.g. com.instagram.android)"
                    : addTargetType === "windows_app"
                      ? "Process name (e.g. Discord.exe)"
                      : "Save link (e.g. facebook.com)"
                }
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && domainInput.trim()) {
                    e.preventDefault();
                    handleSaveTarget();
                  }
                }}
                disabled={isSavingLink || isSubmitting}
                className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-8 py-2.5 text-xs text-white placeholder:text-white/25 focus:outline-none focus:border-red-500/60 transition-all font-mono shadow-inner disabled:opacity-50"
              />
              {domainInput && (
                <button
                  type="button"
                  onClick={() => setDomainInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleSaveTarget}
              disabled={isSavingLink || isSubmitting || !cleanPreview}
              className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 hover:border-white/20 text-white font-bold text-[10px] uppercase tracking-wider transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.98]"
              title="Save link to your personal Blocked Targets"
            >
              {isSavingLink ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5 text-red-400" />
              )}
              <span>Save</span>
            </button>
          </div>

          {/* Sanitized Domain Preview Hint */}
          {cleanPreview && cleanPreview !== domainInput.trim().toLowerCase() && (
            <div className="text-[10px] text-white/40 px-1 font-mono flex items-center gap-1">
              <span>Sanitized target:</span>
              <span className="text-red-400 font-bold">{parsedInputDomains.join(", ")}</span>
            </div>
          )}
        </div>

        {/* Duration Input (Keyboard + Quick Presets) & Bulk Engage Guard Button */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="relative">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/30">
              <Clock className="w-3.5 h-3.5" />
            </div>
            <input
              type="number"
              min="1"
              max="10080"
              placeholder="Duration in mins"
              value={durationInput}
              onChange={(e) => {
                const val = e.target.value;
                setDurationInput(val);
                const num = parseInt(val, 10);
                if (!isNaN(num) && num > 0) {
                  setSelectedDuration(num);
                }
              }}
              disabled={isSubmitting}
              className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-14 py-2.5 text-xs text-white font-mono placeholder:text-white/25 focus:outline-none focus:border-red-500/60 transition-all disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold text-red-400/80 uppercase pointer-events-none">
              MINS
            </span>
          </div>

          <button 
            type="submit"
            disabled={isSubmitting || (blockedTargets.length === 0 && !cleanPreview)}
            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-[10px] uppercase tracking-[0.18em] transition-all shadow-[0_2px_12px_rgba(220,38,38,0.3)] hover:shadow-[0_0_18px_rgba(220,38,38,0.5)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer"
            title="Lock all saved targets in your Blocked Targets for the selected duration"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Locking All...</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Engage Guard</span>
              </>
            )}
          </button>
        </div>

        {/* Quick Duration Preset Chips */}
        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
          <span className="text-[9px] font-mono text-white/30 uppercase tracking-wider mr-1">Quick:</span>
          {[15, 30, 45, 60, 120, 240].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setDurationInput(String(preset));
                setSelectedDuration(preset);
              }}
              className={cn(
                "px-2 py-0.5 rounded-md text-[10px] font-mono transition-all border cursor-pointer",
                (durationInput === String(preset) || selectedDuration === preset)
                  ? "bg-red-500/20 border-red-500/50 text-red-300 font-bold shadow-[0_0_8px_rgba(239,68,68,0.2)]"
                  : "bg-white/5 border-white/5 text-white/40 hover:text-white hover:bg-white/10"
              )}
            >
              {preset >= 60 ? `${preset / 60}h` : `${preset}m`}
            </button>
          ))}
        </div>
      </form>

      {/* Blocked Targets Saved Links List */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/5 flex-wrap">
          <div className="flex items-center gap-1">
            {(
              [
                { id: "all", label: `All (${blockedTargets.length})` },
                { id: "website", label: "Web" },
                { id: "android_app", label: "Android" },
                { id: "windows_app", label: "Windows" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPlatformTab(tab.id)}
                className={cn(
                  "px-2 py-1 rounded-md text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer",
                  platformTab === tab.id
                    ? "bg-white/10 text-white"
                    : "text-white/40 hover:text-white/75"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {activeLockedCount > 0 ? (
            <span className="text-[10px] font-mono font-bold tabular-nums text-red-400">
              {activeLockedCount} locked
            </span>
          ) : (
            <span className="text-[10px] text-white/35">
              {!user ? "Sign in required" : blockedTargets.length > 0 ? "Ready to lock" : "Private targets"}
            </span>
          )}
        </div>

        <div className="space-y-2 flex-1 overflow-y-auto pr-1 min-h-[160px] max-h-[300px] custom-scrollbar">
          {isLoadingTargets ? (
            <div className="h-full flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 text-red-500 animate-spin" />
            </div>
          ) : !user ? (
            <div className="h-full flex flex-col items-center justify-center py-8 border border-dashed border-white/5 rounded-xl opacity-60 text-center px-4">
              <Lock className="w-6 h-6 mb-2 text-white/40" />
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">
                Sign In For Personal Targets
              </p>
              <p className="text-[9px] text-white/35 mt-1">
                Your saved websites and locks are private to your account only.
              </p>
            </div>
          ) : blockedTargets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center py-8 border border-dashed border-white/5 rounded-xl opacity-50 text-center px-4">
              <ShieldCheck className="w-7 h-7 mb-2 text-white/40" />
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">
                No Saved Targets Yet
              </p>
              <p className="text-[9px] text-white/35 mt-1">
                Save links like facebook.com or instagram.com once, then click Engage Guard anytime to lock all together.
              </p>
            </div>
          ) : visibleTargets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center py-8 border border-dashed border-white/5 rounded-xl opacity-50 text-center px-4">
              <ShieldCheck className="w-7 h-7 mb-2 text-white/40" />
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">
                No Matching Targets
              </p>
              <p className="text-[10px] text-white/40 mt-1">
                Switch filter or add a website, Android package, or Windows executable above.
              </p>
            </div>
          ) : (
            visibleTargets.map((target) => {
              const remaining = getRemainingMinutes(target.lockedUntil);
              const isLocked = target.isActive && remaining > 0;
              const isAndroid = target.type === "android_app";
              const isWindows = target.type === "windows_app";
              const platformLabel = isAndroid ? "Android" : isWindows ? "Windows" : "Website";

              return (
                <div 
                  key={target.targetName}
                  className={cn(
                    "flex items-center justify-between px-3 py-2.5 rounded-xl border group/item transition-all duration-200",
                    isLocked 
                      ? "border-red-500/40 bg-red-500/[0.08] shadow-[inner_0_0_15px_rgba(239,68,68,0.08)]" 
                      : "bg-white/[0.03] border-white/[0.08] hover:border-white/15 hover:bg-white/[0.05]"
                  )}
                >
                  {/* Left info: Icon & Saved Target */}
                  <div className="flex items-center gap-2.5 overflow-hidden flex-1 mr-2">
                    <div className={cn(
                      "w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-all",
                      isLocked
                        ? "bg-red-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.5)]"
                        : "bg-white/5 border border-white/10 text-white/50"
                    )}>
                      {isLocked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : isAndroid ? (
                        <Smartphone className="w-3.5 h-3.5" />
                      ) : isWindows ? (
                        <Laptop className="w-3.5 h-3.5" />
                      ) : (
                        <Globe className="w-3.5 h-3.5" />
                      )}
                    </div>
                    
                    <div className="overflow-hidden min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-white truncate">
                          {target.displayLabel || target.targetName}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-white/40 truncate flex items-center gap-1.5 mt-0.5 tabular-nums">
                        <span>{platformLabel}</span>
                        {target.displayLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{target.targetName}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        {isLocked ? (
                          <span className="text-red-400 font-semibold">
                            {remaining}m left (until {new Date(target.lockedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                          </span>
                        ) : (
                          <span>Saved</span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Actions: Cancel active lock + Delete saved link */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {isLocked && !depexMode && (
                      <button 
                        type="button"
                        onClick={() => handleCancelTargetLock(target)}
                        className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500 border border-red-500/30 hover:border-red-500 text-red-400 hover:text-white text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer"
                        title="Cancel active lock"
                      >
                        CANCEL
                      </button>
                    )}

                    {!depexMode && (
                      <button 
                        type="button"
                        onClick={() => handleDeleteTarget(target)}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/30 hover:text-red-400 transition-all cursor-pointer"
                        title="Remove saved link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Access Denied Overlay Alert */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {deniedTarget && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md"
              onClick={() => setDeniedTarget(null)}
            >
              <motion.div 
                initial={{ scale: 0.92, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.92, y: 15 }}
                className="bg-black border border-red-500 rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center shadow-[0_0_90px_rgba(239,68,68,0.35)] relative overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4 shadow-[0_0_25px_rgba(239,68,68,0.4)]">
                  <Lock className="w-8 h-8 text-red-500" />
                </div>
                <h2 className="text-2xl font-sans font-black text-red-500 uppercase tracking-tighter mb-2 italic">
                  ACCESS INTERCEPTED
                </h2>
                <p className="text-white/70 text-xs sm:text-sm leading-relaxed mb-6 font-medium uppercase tracking-wider">
                  BYD CHROME GUARD ACTIVE.<br/>
                  <span className="text-red-500 font-bold">{deniedTarget.targetName}</span> IS RESTRICTED FOR ANOTHER <span className="text-white font-bold">{getRemainingMinutes(deniedTarget.lockedUntil)} MINUTES</span>.
                </p>
                <button 
                  onClick={() => setDeniedTarget(null)}
                  className="w-full py-3.5 rounded-xl bg-red-500 text-white font-black text-xs uppercase tracking-widest hover:bg-white hover:text-red-500 transition-all cursor-pointer shadow-[0_0_20px_rgba(239,68,68,0.3)]"
                >
                  ACKNOWLEDGE
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Depex Confirmation Modal */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {showConfirmDepex && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md"
              onClick={() => setShowConfirmDepex(false)}
            >
              <motion.div 
                initial={{ scale: 0.95, opacity: 0, y: 10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 10 }}
                className="bg-[#121417] border border-gray-700/80 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-[0_0_60px_rgba(0,0,0,0.8)] relative overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex flex-col items-center text-center">
                  <div className="w-14 h-14 bg-red-500/10 rounded-full flex items-center justify-center mb-5 border border-red-500/20 shadow-[0_0_20px_rgba(239,68,68,0.2)]">
                    <AlertTriangle className="w-7 h-7 text-red-500" />
                  </div>
                  
                  <h2 className="text-xl sm:text-2xl font-sans font-bold text-white tracking-tight mb-2">Engage DEPEX Mode?</h2>
                  <p className="text-gray-400 text-xs sm:text-sm mb-6 px-2">
                    Activating DEPEX Mode locks in strict security restraints across all guarded targets:
                  </p>
                  
                  <div className="w-full space-y-3 mb-6 text-left bg-black/40 p-4 sm:p-5 rounded-xl border border-white/5">
                    <div className="flex items-start gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 flex-shrink-0" />
                      <p className="text-xs sm:text-sm text-gray-300 leading-snug">Once Guard timer is engaged, DEPEX Mode cannot be turned off until the timer finishes.</p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 flex-shrink-0" />
                      <p className="text-xs sm:text-sm text-gray-300 leading-snug">Cancel and delete controls are locked in Firebase &amp; UI.</p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 flex-shrink-0" />
                      <p className="text-xs sm:text-sm text-gray-300 leading-snug">Synced across Firebase, Chrome Extension, and Web Dashboard.</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end w-full gap-3">
                    <button 
                      onClick={() => setShowConfirmDepex(false)}
                      className="px-5 py-2.5 rounded-xl border border-gray-700 text-gray-400 font-bold text-xs hover:bg-white/5 hover:text-white transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={async () => {
                        if (!depexMode) {
                          const allowed = await toggleDepexMode();
                          if (!allowed) {
                            setShowConfirmDepex(false);
                            setErrorMessage("Could not activate DEPEX Mode right now.");
                            return;
                          }
                        }
                        const activeOwnerUid = auth.currentUser?.uid || ownerUid;

                        // If targets are already running an active timer, bind DEPEX lock immediately in Firebase
                        const maxActiveMs = blockedTargets.reduce((maxMs, t) => {
                          if (!t.isActive || !t.lockedUntil) return maxMs;
                          const exp = new Date(t.lockedUntil).getTime();
                          return !isNaN(exp) && exp > Date.now() ? Math.max(maxMs, exp) : maxMs;
                        }, 0);

                        let lockSyncFailed = false;
                        if (activeOwnerUid && maxActiveMs > Date.now()) {
                          const maxIso = new Date(maxActiveMs).toISOString();
                          const nowIso = new Date().toISOString();
                          try {
                            const batch = writeBatch(db);
                            blockedTargets.forEach((t) => {
                              const exp = t.lockedUntil ? new Date(t.lockedUntil).getTime() : 0;
                              if (t.isActive && exp > Date.now()) {
                                const payload: Record<string, unknown> = {
                                  userId: activeOwnerUid,
                                  targetName: t.targetName,
                                  type: t.type || "website",
                                  lockedUntil: t.lockedUntil,
                                  lockedUntilTs: Timestamp.fromMillis(exp),
                                  duration: Math.max(1, Math.ceil((exp - Date.now()) / (60 * 1000))),
                                  isActive: true,
                                  depexLocked: true,
                                  createdAt: t.createdAt || nowIso
                                };
                                if (typeof t.displayLabel === "string" && t.displayLabel.length > 0) {
                                  payload.displayLabel = t.displayLabel;
                                }
                                if (typeof t.nativeIdentifier === "string" && t.nativeIdentifier.length > 0) {
                                  payload.nativeIdentifier = t.nativeIdentifier;
                                }
                                if (Array.isArray(t.platformScope) && t.platformScope.length > 0) {
                                  payload.platformScope = t.platformScope;
                                }
                                batch.set(doc(db, "users", activeOwnerUid, "blocked_targets", t.id), payload);
                                batch.set(doc(db, "blocked_targets", getExtensionSyncDocId(activeOwnerUid, t.targetName)), payload);
                              }
                            });
                            batch.set(doc(db, "users", activeOwnerUid, "depex_state", "active"), {
                              userId: activeOwnerUid,
                              isActive: true,
                              isTimerLocked: true,
                              lockedUntil: maxIso,
                              lockedUntilTs: Timestamp.fromMillis(maxActiveMs),
                              updatedAt: nowIso
                            });
                            await batch.commit();
                            await lockDepexTimer(maxIso);
                          } catch (err) {
                            lockSyncFailed = true;
                            console.warn("[DistractionGuard] Confirm Depex active lock sync warning:", err);
                          }
                        }

                        if (user?.id) {
                          logDistractionEventInFirestore(user.id, {
                            websiteName: 'Global Shield',
                            websiteUrl: 'all',
                            action: 'depex_activated'
                          });
                        }
                        setShowConfirmDepex(false);
                        if (lockSyncFailed) {
                          setErrorMessage("DEPEX Mode enabled, but failed to lock active timers.");
                        } else {
                          setSuccessMessage("DEPEX Mode activated.");
                        }
                      }}
                      className="px-5 py-2.5 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-500 transition-all shadow-[0_0_15px_rgba(220,38,38,0.3)] active:scale-95 cursor-pointer"
                    >
                      Confirm Depex
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
      <PWAInstallModal
        isOpen={showAppsHub}
        onClose={() => setShowAppsHub(false)}
        hasNativePrompt={hasNativePrompt}
        onNativeInstall={() => triggerInstall()}
      />
    </GlassCard>
  );
}
