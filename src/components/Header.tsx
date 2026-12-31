import { useState, useRef, useEffect } from "react";
import { Bell, ShieldCheck, Flame, Trophy, X, Trash2, Download } from "lucide-react";
import { useApp } from "../context/AppContext";
import { useIsFetching } from "@tanstack/react-query";
import { cn } from "@/src/lib/utils";
import { BADGES } from "../constants";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { PWAInstallModal } from "./PWAInstallModal";

export function Header({ onNavigate, onShowBadges }: { onNavigate?: (view: string) => void, onShowBadges?: () => void }) {
  const { 
    user,
    level, 
    xp, 
    streak, 
    consecutiveMissedDays,
    gender, 
    notificationsEnabled, 
    notifications, 
    deleteNotification, 
    clearAllNotifications,
    equippedBadges,
    badgeHealth,
    isSyncing
  } = useApp();
  
  const isFetching = useIsFetching();
  const honorific = user ? (gender === "Female" ? "Ma'am." : "Sir.") : "Guest.";
  const [showNotifications, setShowNotifications] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { hasNativePrompt, triggerInstall, showModal, setShowModal, isInstalled } = usePWAInstall();

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header ref={dropdownRef} className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between mb-6 lg:mb-8 relative z-40">
      {/* Top Row on Mobile/Tablet: Welcome + Actions */}
      <div className="flex items-start justify-between gap-3 xl:flex-1 min-w-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-sans font-bold tracking-tight flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="truncate">
              {user ? "Welcome back, " : "Welcome, "}
              <span className="text-neon-green italic">{honorific}</span>
            </span>
            {(isSyncing || isFetching > 0) && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-neon-green/10 border border-neon-green/20 animate-in fade-in duration-500 shrink-0">
                <span className="w-1 h-1 rounded-full bg-neon-green animate-pulse" />
                <span className="text-[8px] font-black uppercase tracking-[0.2em] text-neon-green/60">Syncing</span>
              </span>
            )}
          </h1>
          <p className="text-white/40 text-xs sm:text-sm mt-1">Your productivity is up 12% today.</p>
        </div>

        {/* Mobile/Tablet Action Buttons (hidden on xl where they sit at the far right) */}
        <div className="flex xl:hidden items-center gap-2 shrink-0">
          {!isInstalled && (
            <button
              onClick={() => triggerInstall()}
              className="pwa-install-btn flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-xl bg-neon-green/10 hover:bg-neon-green/20 border border-neon-green/40 text-neon-green transition-all active:scale-95 shrink-0"
              title="Install BYD App (PWA)"
            >
              <Download className="w-4 h-4 text-neon-green shrink-0" />
              <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider whitespace-nowrap">Install</span>
            </button>
          )}
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="Notifications"
            className={cn(
              "relative min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-xl border transition-all duration-300 shrink-0",
              notificationsEnabled
                ? "bg-neon-green/10 border-neon-green/30 hover:bg-neon-green/20"
                : "bg-red-500/10 border-red-500/30 hover:bg-red-500/20",
              showNotifications && "ring-2 ring-neon-green/50 border-neon-green/50"
            )}
          >
            <Bell className={cn("w-5 h-5", notificationsEnabled ? "text-neon-green" : "text-red-500")} />
            {notifications?.length > 0 && notificationsEnabled && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-neon-green rounded-full border-2 border-[#050505]" />
            )}
            {notifications?.length > 0 && !notificationsEnabled && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-[#050505]" />
            )}
          </button>
        </div>
      </div>

      {/* Stats Cluster: wraps cleanly on mobile & laptop, single row on desktop */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 xl:gap-6 xl:shrink-0">
        <div className={cn(
          "flex items-center gap-2.5 px-3 sm:px-4 py-2 rounded-2xl bg-white/5 border backdrop-blur-md transition-all duration-500 shrink-0",
          consecutiveMissedDays >= 2 ? "border-orange-500/50 shadow-[0_0_20px_rgba(249,115,22,0.15)] bg-orange-500/5" : "border-white/10"
        )}>
          <div className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center border transition-all duration-300 shrink-0",
            consecutiveMissedDays >= 2 
              ? "bg-orange-500/30 border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.4)] animate-pulse" 
              : "bg-orange-500/20 border-orange-500/30"
          )}>
            <Flame className={cn(
              "w-4 h-4",
              consecutiveMissedDays >= 2 ? "text-orange-400" : "text-orange-500"
            )} fill="currentColor" />
          </div>
          <div className="flex flex-col whitespace-nowrap">
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-widest leading-none",
              consecutiveMissedDays >= 2 ? "text-orange-400" : "text-white/40"
            )}>
              {consecutiveMissedDays >= 2 ? "Critical" : "Streak"}
            </span>
            <span className="text-xs sm:text-sm font-sans font-bold text-white tabular-nums">{streak} DAYS</span>
          </div>
        </div>

        <div className="flex items-center px-3 sm:px-4 py-2 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md max-w-full overflow-x-auto scrollbar-hide">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-neon-green/20 flex items-center justify-center border border-neon-green/30 shrink-0">
              <ShieldCheck className="w-4 h-4 text-neon-green" />
            </div>
            <div className="flex flex-col text-left whitespace-nowrap">
              <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest leading-none">Level</span>
              <span className="text-xs sm:text-sm font-sans font-bold text-neon-green neon-glow tabular-nums">Level {level}</span>
            </div>
          </div>
          <div className="h-8 w-px bg-white/10 mx-3 sm:mx-4 shrink-0" />
          <button 
            onClick={() => onShowBadges?.()}
            className="flex items-center gap-2 group/badge shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-neon-green/20 flex items-center justify-center border border-neon-green/40 shadow-[0_0_15px_rgba(0,230,118,0.2)] group-hover/badge:shadow-[0_0_20px_rgba(0,230,118,0.4)] group-hover/badge:border-neon-green/60 transition-all shrink-0">
              <Trophy className="w-4 h-4 text-neon-green" />
            </div>
            <div className="flex flex-col justify-center text-left h-full">
              <span className="text-[8px] font-black text-white/30 uppercase tracking-[0.2em] leading-none mb-1 group-hover/badge:text-white/50 transition-colors">Badges</span>
              <div className="flex gap-1.5 sm:gap-2 items-center">
                {equippedBadges.map((badgeId, i) => {
                  const badge = BADGES.find(b => b.id === badgeId);
                  return (
                    <div 
                      key={i} 
                      className={cn(
                        "transition-all relative overflow-visible flex items-center justify-center flex-shrink-0",
                        badge && typeof badge.icon === 'string' 
                          ? "w-7 h-7 sm:w-9 sm:h-9 bg-transparent border-none -my-1" 
                          : "w-6 h-6 sm:w-7 sm:h-7 rounded-lg border bg-white/5 border-white/5"
                      )}
                      style={badge && typeof badge.icon !== 'string' ? { 
                        boxShadow: `0 0 10px ${badge.color}22`,
                        borderColor: `${badge.color}44`
                      } : {}}
                    >
                      {badge ? (
                        <>
                          {typeof badge.icon !== 'string' && (
                            <div className="absolute inset-0 opacity-10" style={{ backgroundColor: badge.color }} />
                          )}
                          {typeof badge.icon === 'string' ? (
                            <img 
                              src={badge.icon} 
                              alt={badge.title}
                              className="w-full h-full relative z-10 object-contain drop-shadow-[0_0_10px_rgba(255,215,0,0.6)] hover:scale-110 transition-transform duration-200" 
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <badge.icon 
                              className="w-3.5 h-3.5 sm:w-4 sm:h-4 relative z-10 drop-shadow-[0_0_5px_rgba(255,255,255,0.3)]" 
                              style={{ color: badge.color }} 
                            />
                          )}
                          {badge.category !== 'Special' && (
                            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/10 z-20">
                              <div 
                                className={cn(
                                  "h-full transition-all duration-500",
                                  (badgeHealth[badge.id] ?? 100) > 60 ? "bg-neon-green" : 
                                  (badgeHealth[badge.id] ?? 100) > 30 ? "bg-yellow-400" : "bg-red-500"
                                )}
                                style={{ width: `${badgeHealth[badge.id] ?? 100}%` }}
                              />
                            </div>
                          )}
                          <div className="absolute -bottom-1 -right-1 w-2 h-2 rounded-full blur-[4px]" style={{ backgroundColor: badge.color }} />
                        </>
                      ) : (
                        <div className="w-1 h-1 rounded-full bg-white/10 group-hover/badge:bg-neon-green/20 transition-colors" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Desktop Actions & Notifications Dropdown Anchor */}
      <div className="hidden xl:flex items-center gap-3 shrink-0">
        {!isInstalled && (
          <button
            onClick={() => triggerInstall()}
            className="pwa-install-btn flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-neon-green/10 hover:bg-neon-green/20 border border-neon-green/40 hover:border-neon-green/70 text-neon-green transition-all shadow-[0_0_15px_rgba(57,255,20,0.15)] hover:shadow-[0_0_22px_rgba(57,255,20,0.35)] active:scale-95 group whitespace-nowrap shrink-0"
            title="Install BYD App (PWA)"
          >
            <div className="w-6 h-6 rounded-lg bg-neon-green/20 flex items-center justify-center border border-neon-green/40">
              <Download className="w-3.5 h-3.5 text-neon-green animate-bounce" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider">Install App</span>
          </button>
        )}

        <div className="relative">
          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="Notifications"
            className={cn(
              "relative p-2.5 rounded-xl border transition-all duration-300",
              notificationsEnabled 
                ? "bg-neon-green/10 border-neon-green/30 hover:bg-neon-green/20" 
                : "bg-red-500/10 border-red-500/30 hover:bg-red-500/20",
              showNotifications && "ring-2 ring-neon-green/50 border-neon-green/50"
            )}
          >
            <Bell className={cn(
              "w-5 h-5",
              notificationsEnabled ? "text-neon-green" : "text-red-500"
            )} />
            {notifications?.length > 0 && notificationsEnabled && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-neon-green rounded-full border-2 border-[#050505] shadow-[0_0_8px_rgba(0,255,102,0.8)]" />
            )}
            {notifications?.length > 0 && !notificationsEnabled && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-[#050505] shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
            )}
          </button>
        </div>
      </div>

      {/* Shared Notifications Dropdown (safe bounds on mobile & desktop) */}
      {showNotifications && (
        <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-2 sm:w-80 bg-[#0A0A0A]/95 border border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.65)] z-[100] overflow-hidden backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-200 origin-top-right">
            <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/5">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-neon-green" />
                Notifications
              </h3>
              <div className="flex gap-2">
                {notifications?.length > 0 && (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      clearAllNotifications();
                    }}
                    className="text-[10px] font-bold text-red-500 hover:text-red-400 transition-colors uppercase tracking-wider"
                  >
                    Clear All
                  </button>
                )}
                <button 
                  onClick={() => setShowNotifications(false)}
                  className="p-1 rounded-md hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4 text-white/40" />
                </button>
              </div>
            </div>

            <div className="max-h-[400px] overflow-y-auto scrollbar-hide">
              {(!notifications || notifications.length === 0) ? (
                <div className="p-8 text-center">
                  <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-3">
                    <Bell className="w-6 h-6 text-white/20" />
                  </div>
                  <p className="text-sm text-white/40">All caught up!</p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {(notifications || []).slice(0, 5).map((notif, idx) => (
                    <div key={notif?.id || `notif-${idx}`} className="p-4 hover:bg-white/5 transition-colors group relative">
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="text-xs font-bold text-white pr-6">{notif.title}</h4>
                        <span className="text-[9px] font-mono text-white/30">{notif.time}</span>
                      </div>
                      <p className="text-[11px] text-white/50 leading-relaxed line-clamp-2">{notif.message}</p>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteNotification(notif.id);
                        }}
                        className="absolute top-4 right-4 p-1.5 rounded-lg bg-red-500/10 text-red-500 opacity-0 group-hover:opacity-100 hover:bg-red-500 hover:text-white transition-all"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button 
              onClick={() => {
                setShowNotifications(false);
                onNavigate?.("Notifications");
              }}
              className="w-full p-3 text-center text-xs font-bold text-neon-green bg-neon-green/5 hover:bg-neon-green/10 transition-colors border-t border-white/5"
            >
              View All Alerts
            </button>
        </div>
      )}

    {/* PWA Install Modal Triggered From Header */}
    <PWAInstallModal
      isOpen={showModal}
      onClose={() => setShowModal(false)}
      hasNativePrompt={hasNativePrompt}
      onNativeInstall={() => triggerInstall()}
    />
  </header>
);
}
