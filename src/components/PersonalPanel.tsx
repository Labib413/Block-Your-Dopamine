import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../context/AppContext';
import { BADGES } from '../constants';
import { TheSparkIcon } from './icons/TheSparkIcon';
import { 
  User, 
  ShieldCheck, 
  Save, 
  LogOut, 
  Settings, 
  Sparkles, 
  Copy, 
  Check,
  X,
  ChevronDown,
  BookOpen,
  School,
  Calendar,
  Users,
  Info,
  UserCircle,
  Fingerprint,
  Trophy,
  Bell,
  Mail,
  MessageSquare,
  Zap,
  CheckCircle2,
  Clock,
  HeartPulse,
  Leaf,
  Cloud,
  RefreshCw,
  Lightbulb,
  Download,
  Upload,
  Database,
  FileCheck,
  Crown,
  Shield
} from "lucide-react";
import { cn } from "@/src/lib/utils";
import { logger } from "@/src/lib/logger";
import { GUILD_RANKS, normalizeGuildRole, renderRankIcon } from "./GuildStudyRoom";

const GlassSelect = ({ 
  value, 
  onChange, 
  options, 
  placeholder, 
  icon: Icon 
}: { 
  value?: string, 
  onChange?: (val: string) => void, 
  options: string[], 
  placeholder: string,
  icon: any
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full pl-10 pr-9 py-2.5 rounded-xl bg-white/[0.06] backdrop-blur-md border text-xs font-semibold text-white flex items-center justify-between transition-all cursor-pointer hover:bg-white/10 hover:border-[#00ff66]/40 text-left shadow-sm shadow-black/50",
          isOpen ? "border-[#00ff66] ring-2 ring-[#00ff66]/25 shadow-[0_0_15px_rgba(0,255,102,0.2)]" : "border-white/20"
        )}
      >
        <span className={!value ? "text-white/45 font-normal" : "text-white font-semibold"}>{value || placeholder}</span>
        <ChevronDown className={cn("w-3.5 h-3.5 text-white/60 transition-transform duration-300", isOpen && "rotate-180 text-[#00ff66]")} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 3, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute top-full left-0 right-0 z-[9999] mt-1.5 rounded-xl bg-[#0d0d0d]/98 backdrop-blur-2xl border border-[#00ff66]/40 shadow-[0_20px_50px_rgba(0,0,0,0.9)] custom-scrollbar overflow-hidden"
            style={{ 
              maxHeight: '160px', 
              overflowY: 'auto',
              overflowX: 'hidden',
              pointerEvents: 'auto',
              position: 'absolute'
            }}
          >
            <style>{`
              .custom-scrollbar::-webkit-scrollbar {
                width: 4px !important;
                display: block !important;
              }
              .custom-scrollbar::-webkit-scrollbar-track {
                background: rgba(0, 0, 0, 0.3) !important;
                border-radius: 4px;
              }
              .custom-scrollbar::-webkit-scrollbar-thumb {
                background: #39FF14 !important;
                border-radius: 4px;
                box-shadow: 0 0 6px rgba(57, 255, 20, 0.5);
              }
              .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                background: #00ff66 !important;
              }
              .custom-scrollbar {
                scrollbar-width: thin;
                scrollbar-color: #39FF14 rgba(0, 0, 0, 0.3);
                -ms-overflow-style: auto;
              }
            `}</style>
            <div className="py-1.5">
              {options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    onChange?.(opt);
                    setIsOpen(false);
                  }}
                  className={cn(
                    "w-full h-8.5 px-3.5 text-left text-xs font-semibold transition-all flex items-center gap-2.5 hover:bg-[#00ff66]/10 group relative",
                    value === opt ? "text-[#00ff66] bg-[#00ff66]/15" : "text-white/80 hover:text-white"
                  )}
                >
                  <div className={cn(
                    "absolute left-0 top-1/2 -translate-y-1/2 w-[2.5px] h-0 bg-[#00ff66] transition-all duration-200 shadow-[0_0_8px_#00ff66]",
                    value === opt ? "h-2/3" : "group-hover:h-2/3"
                  )} />
                  {opt}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const GlassField = ({ 
  label, 
  placeholder, 
  icon: Icon, 
  isSelect = false,
  options = [],
  value,
  onChange
}: { 
  label: string, 
  placeholder: string, 
  icon: any, 
  isSelect?: boolean,
  options?: string[],
  value?: string,
  onChange?: (val: string) => void
}) => (
  <div className="flex flex-col gap-1.5">
    <div className="relative group">
      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none z-10">
        <Icon className="w-3.5 h-3.5 text-[#00ff66] drop-shadow-[0_0_5px_rgba(0,255,102,0.5)]" />
      </div>
      {isSelect ? (
        <GlassSelect 
          value={value} 
          onChange={onChange} 
          options={options} 
          placeholder={placeholder} 
          icon={Icon}
        />
      ) : (
        <input 
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.06] backdrop-blur-md border border-white/20 hover:border-white/30 text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:border-[#00ff66] focus:ring-1 focus:ring-[#00ff66]/30 transition-all shadow-sm shadow-black/50"
        />
      )}
    </div>
    <label className="text-[10px] font-bold text-white/50 uppercase tracking-[0.15em] ml-3.5">{label}</label>
  </div>
);

export function PersonalPanel({ onShowBadges }: { onShowBadges?: () => void }) {
  const { 
    gender: savedGender, 
    updateGender, 
    notificationsEnabled, 
    setNotificationsEnabled,
    user,
    profile,
    updateProfile,
    logout,
    addNotification,
    lastSyncTime,
    lastResetDate,
    handleDailyReset,
    equippedBadges,
    badgeHealth,
    isSyncing,
    syncData
  } = useApp();

  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success'>('idle');
  const [copiedId, setCopiedId] = useState(false);

  // Harmonized palette based on equipped badge (defaults to gold / #FFD700)
  const primaryBadge = equippedBadges.map(id => BADGES.find(b => b.id === id)).find(Boolean) || BADGES.find(b => b.id === 's1');
  const badgeThemeColor = primaryBadge?.color || '#FFD700';

  const handleCopyUniqueId = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const idToCopy = user?.uniqueId || user?.id || "BYD-00000";
    const onCopied = () => {
      setCopiedId(true);
      addNotification?.("Copied!", `Unique ID ${idToCopy} copied to clipboard.`);
      setTimeout(() => setCopiedId(false), 2500);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(idToCopy).then(onCopied).catch(() => {
        const textArea = document.createElement("textarea");
        textArea.value = idToCopy;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        onCopied();
      });
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = idToCopy;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      onCopied();
    }
  };
  const [activeModules, setActiveModules] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('byd_notification_modules');
      return saved ? JSON.parse(saved) : {
        PLANNER: true,
        ROUTINE: true,
        HEALTH: true,
        WELLNESS: true
      };
    } catch (e) {
      return {
        PLANNER: true,
        ROUTINE: true,
        HEALTH: true,
        WELLNESS: true
      };
    }
  });

  useEffect(() => {
    localStorage.setItem('byd_notification_modules', JSON.stringify(activeModules));
  }, [activeModules]);

  const toggleModule = (module: string) => {
    setActiveModules(prev => ({ ...prev, [module]: !prev[module] }));
  };
  
  const [formData, setFormData] = useState({
    fullName: profile?.fullName || "",
    institution: profile?.institution || "",
    class: profile?.class || "",
    subject: profile?.subjectGroup || "",
    year: profile?.year || "",
    gender: profile?.gender || "Male"
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        fullName: profile.fullName || "",
        institution: profile.institution || "",
        class: profile.class || "",
        subject: profile.subjectGroup || "",
        year: profile.year || "",
        gender: profile.gender || "Male"
      });
    }
  }, [profile]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateProfile({
        fullName: formData.fullName,
        institution: formData.institution,
        class: formData.class,
        subjectGroup: formData.subject,
        year: formData.year,
        gender: formData.gender
      });
      setSaveStatus('success');
      addNotification("Profile Updated", "Your information has been successfully saved to the cloud.");
      setTimeout(() => setSaveStatus('idle'), 3000);
    } catch (err) {
      logger.error("Failed to save profile:", err);
      addNotification("Save Failed", "Could not sync profile data. Please check your connection.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSync = async () => {
    if (isSyncing) return;
    await syncData();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportData = () => {
    try {
      const backupData: Record<string, any> = {
        exportedAt: new Date().toISOString(),
        version: "1.0",
        profile: {
          ...formData,
          email: user?.email || "",
          username: user?.username || profile?.username || "user"
        },
        storage: {}
      };

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('byd_') || key.startsWith('app_') || key.includes('syllabus') || key.includes('routine') || key.includes('task'))) {
          try {
            backupData.storage[key] = JSON.parse(localStorage.getItem(key) || 'null');
          } catch {
            backupData.storage[key] = localStorage.getItem(key);
          }
        }
      }

      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const filename = `BYD_Backup_${formData.fullName.replace(/\s+/g, '_') || 'user'}_${new Date().toISOString().split('T')[0]}.json`;
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      addNotification("Backup Downloaded", "Your complete profile, syllabus, and progress data have been exported successfully.");
    } catch (err) {
      logger.error("Export failed:", err);
      addNotification("Export Failed", "Could not create data backup. Please try again.");
    }
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (parsed.storage && typeof parsed.storage === 'object') {
          Object.entries(parsed.storage).forEach(([key, val]) => {
            if (val !== undefined && val !== null) {
              localStorage.setItem(key, typeof val === 'object' ? JSON.stringify(val) : String(val));
            }
          });
        }

        if (parsed.profile) {
          await updateProfile({
            fullName: parsed.profile.fullName || formData.fullName,
            institution: parsed.profile.institution || formData.institution,
            class: parsed.profile.class || formData.class,
            subjectGroup: parsed.profile.subject || formData.subject,
            year: parsed.profile.year || formData.year,
            gender: parsed.profile.gender || formData.gender
          });
        }

        addNotification("Data Restored", "Your backup was restored successfully. Reloading system...");
        setTimeout(() => {
          window.location.reload();
        }, 1200);
      } catch (err) {
        logger.error("Import failed:", err);
        addNotification("Restore Failed", "Invalid backup file format. Please check the file.");
      }
    };
    reader.readAsText(file);
  };

  // Visual State Logic: Check if synced with system time
  const isSynced = lastResetDate === new Date().toISOString().split('T')[0];

  return (
    <div className="w-full min-h-full bg-[#050505] text-white font-sans flex flex-col items-center relative overflow-y-auto p-4 sm:p-6 md:p-8 pb-16 min-w-0">
      {/* Background Ambient Glows for Neon Effect */}
      <div className="absolute top-[-10%] left-[-10%] w-[45%] h-[45%] bg-[#00ff66]/10 blur-[130px] rounded-full pointer-events-none animate-pulse" />
      <div className="absolute bottom-[10%] right-[-5%] w-[35%] h-[35%] bg-[#00ff66]/5 blur-[100px] rounded-full pointer-events-none" />
      
      {/* Header Area */}
      <header className="mb-10 relative z-10 flex flex-col items-center text-center max-w-2xl">
        <div className="flex items-center gap-4 mb-4">
          <div className="relative">
            <div className="absolute inset-0 bg-[#00ff66]/20 blur-xl rounded-full animate-pulse" />
            <div className="w-14 h-14 rounded-2xl bg-white/5 backdrop-blur-xl border border-[#00ff66]/30 flex items-center justify-center shadow-[0_0_25px_rgba(0,255,102,0.2)] relative z-10">
              <User className="w-8 h-8 text-[#00ff66] drop-shadow-[0_0_8px_rgba(0,255,102,0.8)]" />
            </div>
          </div>
          <h1 className="text-4xl font-black tracking-tighter text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.2)]">
            PERSONAL <span className="text-[#00ff66]">PANEL</span>
          </h1>
        </div>
        <p className="text-white/50 text-xs font-bold tracking-[0.2em] uppercase opacity-80">
          Identity & System Configuration
        </p>
      </header>

      <div className="flex flex-col gap-8 relative z-10 max-w-2xl mx-auto w-full">
        {/* Student Infograph Main Container */}
        <section className="w-full flex flex-col gap-4">
          {/* Heading Box */}
          <div className="py-4 px-8 rounded-2xl bg-white/[0.03] backdrop-blur-3xl border border-[#00ff66]/20 shadow-[0_0_30px_rgba(0,255,102,0.1)] relative overflow-hidden flex flex-col items-center justify-center gap-2 z-10 mx-auto">
            {/* Animated neon scanline effect */}
            <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-[#00ff66] to-transparent opacity-50" />
            <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#00ff66]/20 to-transparent" />
            
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="absolute inset-0 bg-[#00ff66]/40 blur-md rounded-full animate-pulse" />
                {profile?.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="Avatar" className="w-5 h-5 rounded-full relative z-10 border border-[#00ff66]/30" />
                ) : (
                  <BookOpen className="w-5 h-5 text-[#00ff66] relative z-10 drop-shadow-[0_0_8px_rgba(0,255,102,0.8)]" />
                )}
              </div>
              <h2 className="text-sm font-black text-[#00ff66] tracking-[0.4em] uppercase drop-shadow-[0_0_10px_rgba(0,255,102,0.4)]">
                PERSONAL <span className="text-white">INFOGRAPH</span>
              </h2>
            </div>
          </div>

          <div className="p-8 rounded-[32px] bg-white/[0.02] backdrop-blur-2xl border border-white/10 shadow-[0_15px_40px_rgba(0,0,0,0.5)] relative overflow-visible">
            {/* Subtle neon edge glow */}
            <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-[#00ff66]/30 to-transparent" />
            
            {/* Top Stats Bar */}
            <div className="mb-10 flex flex-col sm:flex-row gap-4 relative z-10">
              {/* Unique ID Bar - Neon Style */}
              <div 
                onClick={handleCopyUniqueId}
                title="Click to copy Unique ID"
                className="flex-1 p-5 rounded-xl bg-white/5 backdrop-blur-md border border-[#00ff66]/20 flex items-center justify-between group hover:border-[#00ff66]/40 transition-all shadow-inner cursor-pointer"
              >
                <div className="flex items-center gap-4">
                  {/* Logo Box */}
                  <div className="w-9 h-9 rounded-lg bg-[#39FF14] flex items-center justify-center shadow-[0_0_20px_rgba(57,255,20,0.4)]">
                    <Fingerprint className="w-5 h-5 text-black" />
                  </div>
                  
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[10px] font-black text-[#00ff66] tracking-[0.3em] uppercase drop-shadow-[0_0_5px_rgba(0,255,102,0.5)]">UNIQUE ID</span>
                    </div>
                    <span className="text-sm font-mono font-bold text-white/90 truncate max-w-[150px]">
                      {user?.uniqueId || user?.id || "BYD-00000"}
                    </span>
                  </div>
                </div>
                <button 
                  type="button"
                  onClick={handleCopyUniqueId}
                  title={copiedId ? "Copied!" : "Copy Unique ID"}
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center border cursor-pointer transition-all group shadow-lg active:scale-95",
                    copiedId 
                      ? "bg-[#00ff66]/25 border-[#00ff66] shadow-[0_0_15px_rgba(0,255,102,0.4)]" 
                      : "bg-[#00ff66]/10 border-[#00ff66]/30 hover:bg-[#00ff66]/20 hover:border-[#00ff66]/60"
                  )}
                >
                  {copiedId ? (
                    <Check className="w-4.5 h-4.5 text-[#00ff66] animate-in zoom-in-75 duration-200" />
                  ) : (
                    <Copy className="w-4.5 h-4.5 text-[#00ff66] group-hover:scale-110 transition-transform" />
                  )}
                </button>
              </div>

              {/* Badges Box - Harmonized with badge color palette */}
              <div 
                onClick={onShowBadges}
                className="w-full sm:w-56 p-5 rounded-xl bg-white/[0.03] backdrop-blur-md flex items-center group transition-all shadow-inner cursor-pointer hover:scale-[1.02] hover:brightness-110 active:scale-[0.98] border relative overflow-hidden"
                style={{
                  borderColor: `${badgeThemeColor}35`,
                  boxShadow: `0 0 20px ${badgeThemeColor}0d, inset 0 0 15px ${badgeThemeColor}08`
                }}
              >
                {/* Subtle corner badge color aura */}
                <div 
                  className="absolute -top-10 -right-10 w-24 h-24 blur-[30px] rounded-full pointer-events-none opacity-20 group-hover:opacity-40 transition-opacity" 
                  style={{ backgroundColor: badgeThemeColor }} 
                />

                <div className="flex flex-col w-full relative z-10">
                  <div className="flex items-center gap-3 mb-3">
                    <div 
                      className="w-[30px] h-[30px] rounded-lg flex items-center justify-center transition-all border shrink-0"
                      style={{
                        backgroundColor: `${badgeThemeColor}1a`,
                        borderColor: `${badgeThemeColor}45`,
                        boxShadow: `0 0 14px ${badgeThemeColor}30`
                      }}
                    >
                      <Trophy className="w-4 h-4" style={{ color: badgeThemeColor }} />
                    </div>
                    <span 
                      className="text-[10px] font-black tracking-[0.3em] uppercase transition-colors"
                      style={{
                        color: badgeThemeColor,
                        textShadow: `0 0 8px ${badgeThemeColor}66`
                      }}
                    >
                      BADGES
                    </span>
                  </div>
                  
                  {/* 3 Segments (Badge Slots) */}
                  <div className="flex gap-2.5">
                    {equippedBadges.map((badgeId, i) => {
                      const badge = BADGES.find(b => b.id === badgeId);
                      return (
                        <div key={i} className={cn(
                          "flex-1 h-10 transition-all overflow-hidden relative flex items-center justify-center group/slot",
                          badge && typeof badge.icon === 'string' ? "bg-transparent border-none" : "rounded-lg border bg-white/5 border-white/10"
                        )}
                        style={!badge ? { borderColor: `${badgeThemeColor}20` } : undefined}
                        >
                          {badge ? (
                            <>
                              {typeof badge.icon !== 'string' && (
                                <div className="absolute inset-0 bg-gradient-to-br opacity-10" style={{ backgroundColor: badge.color }} />
                              )}
                              {badge.id === 'f1' ? (
                                <TheSparkIcon className="w-5 h-5 relative z-10 drop-shadow-[0_0_8px_rgba(255,255,255,0.5)] text-emerald-400" />
                              ) : typeof badge.icon === 'string' ? (
                                <img 
                                  src={badge.icon} 
                                  alt={badge.title}
                                  className="w-9 h-9 relative z-10 object-contain drop-shadow-[0_0_10px_rgba(255,215,0,0.5)]" 
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <badge.icon className="w-5 h-5 relative z-10 drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]" style={{ color: badge.color }} />
                              )}
                              {badge.category !== 'Special' && (
                                <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/10 z-20">
                                  <div 
                                    className={cn(
                                      "h-full transition-all duration-500",
                                      (badgeHealth[badge.id] ?? 100) > 60 ? "bg-[#00ff66]" : 
                                      (badgeHealth[badge.id] ?? 100) > 30 ? "bg-yellow-400" : "bg-red-500"
                                    )}
                                    style={{ width: `${badgeHealth[badge.id] ?? 100}%` }}
                                  />
                                </div>
                              )}
                              <div className="absolute -bottom-1 -right-1 w-2 h-2 rounded-full blur-[4px]" style={{ backgroundColor: badge.color }} />
                            </>
                          ) : (
                            <div 
                              className="w-1.5 h-1.5 rounded-full transition-colors group-hover/slot:scale-125" 
                              style={{ backgroundColor: `${badgeThemeColor}30` }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Guild Management Authority Segment */}
            {(() => {
              const role = (profile as any)?.guildRole;
              if (!role) return null;
              const normalized = normalizeGuildRole(role);
              if (normalized !== 'commander' && normalized !== 'general' && normalized !== 'major' && normalized !== 'lieutenant') {
                return null;
              }
              const rankConfig = GUILD_RANKS[normalized];
              const gName = (profile as any)?.guildName || "Study Syndicate";
              const gTag = (profile as any)?.guildTag || "BYD";

              return (
                <div className="mb-6 p-4 rounded-2xl bg-[#FFD700]/[0.04] border border-[#FFD700]/30 shadow-[0_0_25px_rgba(255,215,0,0.1)] relative overflow-hidden space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Crown className="w-4 h-4 text-[#FFD700]" />
                      <span className="text-xs font-bold text-[#FFD700] uppercase tracking-wider">Guild Management Segment</span>
                    </div>
                    <span className={cn("px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase font-mono border flex items-center gap-1", rankConfig.badgeClass)}>
                      <span>{renderRankIcon(rankConfig.icon, "w-3 h-3 object-contain inline-block")}</span>
                      <span>{rankConfig.label}</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <div>
                      <span className="text-[10px] text-white/40 block font-mono">Guild</span>
                      <span className="text-white font-bold tracking-tight">[{gTag}] {gName}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-white/40 block font-mono">Authority</span>
                      <span className="text-[#FFD700] font-bold font-mono text-[11px]">{rankConfig.desc}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Information Grid - 2 Columns per row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6 relative z-10">
              <GlassField 
                label="Full Name" 
                placeholder="Enter your name" 
                icon={User} 
                value={formData.fullName}
                onChange={(val) => setFormData(prev => ({ ...prev, fullName: val }))}
              />
              <GlassField 
                label="Institution" 
                placeholder="DUET, Gazipur" 
                icon={School} 
                value={formData.institution}
                onChange={(val) => setFormData(prev => ({ ...prev, institution: val }))}
              />
              
              <GlassField 
                label="Class" 
                placeholder="SSC" 
                icon={ChevronDown} 
                isSelect={true}
                options={["SSC", "HSC", "Honours", "Masters"]}
                value={formData.class}
                onChange={(val) => setFormData(prev => ({ ...prev, class: val }))}
              />
              <GlassField 
                label="Subject/Group" 
                placeholder="Science" 
                icon={Users} 
                isSelect={true}
                options={["Science", "Arts", "Commerce", "Engineering"]}
                value={formData.subject}
                onChange={(val) => setFormData(prev => ({ ...prev, subject: val }))}
              />
              
              <GlassField 
                label="Year" 
                placeholder="2026" 
                icon={Calendar} 
                value={formData.year}
                onChange={(val) => setFormData(prev => ({ ...prev, year: val }))}
              />
              <GlassField 
                label="Gender" 
                placeholder="Select Gender" 
                icon={ChevronDown} 
                isSelect={true}
                options={["Male", "Female", "Others"]}
                value={formData.gender}
                onChange={(val) => setFormData(prev => ({ ...prev, gender: val }))}
              />
            </div>

            {/* Action Buttons - Row layout */}
            <div className="mt-12 flex flex-wrap gap-4 relative z-10">
              <button 
                onClick={handleSave}
                disabled={isSaving}
                className={cn(
                  "flex-2 min-w-[180px] h-14 rounded-xl font-black text-base flex items-center justify-center gap-3 active:scale-[0.98] transition-all",
                  saveStatus === 'success' 
                    ? "bg-emerald-500 text-white shadow-[0_8px_25px_rgba(16,185,129,0.3)]" 
                    : "bg-[#00ff66] text-black shadow-[0_8px_25px_rgba(0,255,102,0.3)] hover:brightness-110 hover:shadow-[0_12px_35px_rgba(0,255,102,0.5)]",
                  isSaving && "opacity-70 cursor-wait"
                )}
              >
                {isSaving ? (
                  <>
                    <div className="w-5 h-5 border-2 border-black/30 border-t-black animate-spin rounded-full" />
                    SAVING...
                  </>
                ) : saveStatus === 'success' ? (
                  <>
                    <ShieldCheck className="w-5 h-5" />
                    CHANGES SAVED!
                  </>
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    SAVE CHANGES
                  </>
                )}
              </button>
              <button 
                onClick={logout}
                className="flex-1 min-w-[140px] h-14 rounded-xl bg-white/5 backdrop-blur-md border border-red-500/40 text-red-400 font-bold flex items-center justify-center gap-2 hover:bg-red-500/10 transition-all"
              >
                <LogOut className="w-4 h-4" />
                LOGOUT
              </button>
            </div>
          </div>
        </section>

        {/* System Settings Section */}
        <section className="w-full flex flex-col gap-5 mb-8">
          <div className="py-3 px-6 rounded-xl bg-white/[0.03] backdrop-blur-3xl border border-[#00ff66]/20 shadow-[0_0_20px_rgba(0,255,102,0.1)] relative overflow-hidden flex items-center justify-center gap-3 z-10 mx-auto w-fit">
            <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#00ff66]/30 to-transparent" />
            <Settings className="w-4 h-4 text-[#00ff66] drop-shadow-[0_0_5px_rgba(0,255,102,0.5)]" />
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]">
              SYSTEM <span className="text-[#00ff66]">SETTINGS</span>
            </h2>
          </div>

          {/* Notification Settings Card */}
          <div className="p-7 rounded-[32px] bg-white/[0.02] backdrop-blur-2xl border border-white/10 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-bl from-[#00ff66]/5 to-transparent pointer-events-none" />
            
            <div className="flex items-center justify-between mb-8 relative z-10">
              <div className="flex items-center gap-3">
                <Bell className="w-4.5 h-4.5 text-[#00ff66]" />
                <h3 className="text-base font-bold text-white/90">Notification Settings</h3>
              </div>
              
              {/* Toggle Button */}
              <button 
                onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                className={cn(
                  "w-12 h-6 rounded-full p-1 transition-all duration-300 flex items-center",
                  notificationsEnabled ? "bg-[#00ff66]" : "bg-white/10"
                )}
              >
                <div className={cn(
                  "w-4 h-4 rounded-full shadow-lg transition-all duration-300",
                  notificationsEnabled ? "translate-x-6 bg-black" : "translate-x-0 bg-white/40"
                )} />
              </button>
            </div>

            {/* Sub-options Grid */}
            <div className={cn(
              "grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10 transition-all duration-500",
              !notificationsEnabled && "opacity-30 grayscale pointer-events-none"
            )}>
              {[
                { label: "PLANNER", icon: Calendar, desc: "Daily schedule & tasks" },
                { label: "ROUTINE", icon: Clock, desc: "Habits & time blocks" },
                { label: "HEALTH", icon: HeartPulse, desc: "Physical metrics" },
                { label: "WELLNESS", icon: Leaf, desc: "Mental & emotional state" }
              ].map((opt, idx) => {
                const isActive = activeModules[opt.label];
                return (
                  <div 
                    key={idx} 
                    onClick={() => toggleModule(opt.label)}
                    className={cn(
                      "p-4 rounded-2xl bg-white/5 border transition-all group cursor-pointer",
                      isActive ? "border-white/10 hover:border-[#00ff66]/30" : "border-white/10 hover:border-red-500/30"
                    )}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <opt.icon className={cn(
                        "w-4 h-4 transition-colors",
                        isActive ? "text-[#00ff66]/60 group-hover:text-[#00ff66]" : "text-red-500/60 group-hover:text-red-500"
                      )} />
                      <div className={cn(
                        "w-2 h-2 rounded-full transition-all",
                        isActive 
                          ? "bg-[#00ff66] shadow-[0_0_8px_rgba(0,255,102,0.5)]" 
                          : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
                      )} />
                    </div>
                    <span className={cn(
                      "text-[9px] font-black tracking-widest uppercase transition-colors",
                      isActive ? "text-white/80" : "text-white/40"
                    )}>{opt.label}</span>
                    <p className={cn(
                      "text-[10px] mt-1 truncate transition-colors",
                      isActive ? "text-white/40" : "text-white/20"
                    )}>{opt.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cloud Sync Card */}
          <div className="p-7 rounded-[32px] bg-white/[0.02] backdrop-blur-2xl border border-white/10 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-bl from-[#00ff66]/5 to-transparent pointer-events-none" />
            
            <div className="flex items-start justify-between mb-5 relative z-10">
              <div className="flex items-center gap-3">
                <Cloud className="w-5 h-5 text-[#00ff66]" />
                <h3 className="text-base font-bold text-white/90">Cloud Sync</h3>
              </div>
              
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">
                    {isSynced ? "Active" : "Inactive"}
                  </span>
                  <div className={cn(
                    "w-2.5 h-2.5 rounded-full transition-all duration-500",
                    isSynced 
                      ? "bg-[#00ff66] shadow-[0_0_10px_rgba(0,255,102,0.8)] animate-pulse" 
                      : "bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)]"
                  )} />
                </div>
                <button 
                  onClick={handleSync}
                  disabled={isSyncing}
                  className={cn(
                    "flex items-center gap-1.5 transition-colors group",
                    isSyncing ? "text-[#00ff66]" : "text-white/40 hover:text-[#00ff66]"
                  )}
                >
                  <RefreshCw className={cn(
                    "w-3.5 h-3.5 transition-all duration-500",
                    isSyncing ? "animate-spin" : "group-hover:animate-spin"
                  )} />
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    {isSyncing ? "Syncing..." : "Sync Now"}
                  </span>
                </button>
              </div>
            </div>
            
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 relative z-10">
              <p className="text-xs text-white/60 leading-relaxed">
                Your data is synced with Central Time Engine. 
                Last synced: {lastSyncTime || "Just now"}.
              </p>
            </div>
          </div>

          {/* Data Backup & Export Card */}
          <div className="p-7 rounded-[32px] bg-white/[0.02] backdrop-blur-2xl border border-white/10 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-bl from-[#00ff66]/5 to-transparent pointer-events-none" />
            
            <div className="flex items-center gap-3 mb-3 relative z-10">
              <Database className="w-5 h-5 text-[#00ff66]" />
              <h3 className="text-base font-bold text-white/90">Data Backup & Export</h3>
            </div>
            
            <p className="text-[11px] text-white/50 leading-relaxed mb-6 relative z-10 font-medium">
              Export all your profile records, focus hours, syllabus completion, routines, and badges as a standalone JSON backup file.
            </p>

            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImportData} 
              accept=".json,application/json" 
              className="hidden" 
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-10">
              <button
                type="button"
                onClick={handleExportData}
                className="py-3.5 px-4 rounded-xl bg-[#00ff66]/10 hover:bg-[#00ff66]/20 border border-[#00ff66]/30 text-[#00ff66] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-[0_0_15px_rgba(0,255,102,0.15)]"
              >
                <Download className="w-4 h-4" />
                Export JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-3.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <Upload className="w-4 h-4" />
                Import Backup
              </button>
            </div>
          </div>

          {/* Feedback Card */}
          <div className="p-7 rounded-[32px] bg-[#1a1d21]/50 backdrop-blur-md border border-neon-green/20 shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-neon-green/5 to-transparent pointer-events-none" />
            
            <div className="flex items-center gap-3 mb-3 relative z-10">
              <Lightbulb className="w-5 h-5 text-neon-green" />
              <h3 className="text-base font-bold text-white/90">Help Us Build BYD</h3>
            </div>
            
            <p className="text-[11px] text-white/50 leading-relaxed mb-4 relative z-10 font-medium">
              Found a bug or have a killer idea? Your feedback helps us make the app better for everyone.
            </p>

            <ul className="text-[10px] text-white/40 space-y-1.5 mb-6 relative z-10 list-disc ml-4">
              <li>Write about bugs here</li>
              <li>Give us suggestions for new features</li>
              <li>Report any performance issues</li>
            </ul>

            <button 
              onClick={() => window.open('https://docs.google.com/forms/d/e/1FAIpQLScHKHARQjP2x-J5q-jQGtz7vo9WX_-irtmOo_35SY2djnkbQQ/viewform?usp=publish-editor', '_blank')}
              className="w-full py-4 rounded-xl bg-neon-green/10 backdrop-blur-md border border-neon-green/20 text-[10px] font-black text-neon-green tracking-[0.2em] hover:bg-neon-green/20 hover:shadow-[0_0_20px_rgba(57,255,20,0.3)] active:scale-[0.98] transition-all relative z-10"
            >
              LAUNCH FEEDBACK FORM
            </button>
          </div>
        </section>
      </div>

      {/* Copied Unique ID Toast - Bottom-Center Pop-Up Notification */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {copiedId && (
            <motion.div 
              key="copied-unique-id-toast"
              initial={{ opacity: 0, y: 32, x: "-50%", scale: 0.94 }}
              animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
              exit={{ opacity: 0, y: 24, x: "-50%", scale: 0.94 }}
              transition={{ type: "spring", stiffness: 450, damping: 28 }}
              className="fixed bottom-8 left-1/2 z-[99999] pointer-events-auto px-4 py-3 rounded-2xl bg-[#0c0e12]/95 backdrop-blur-2xl border border-[#00ff66]/40 text-white text-xs flex items-center justify-between gap-3 shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_25px_rgba(0,255,102,0.25)] max-w-md w-[calc(100%-2rem)] sm:w-auto"
            >
              <div className="flex items-center gap-2.5 truncate">
                <div className="w-6 h-6 rounded-lg bg-[#00ff66]/15 border border-[#00ff66]/30 flex items-center justify-center flex-shrink-0">
                  <Check className="w-3.5 h-3.5 text-[#00ff66]" />
                </div>
                <div className="flex items-center gap-1.5 truncate">
                  <span className="font-semibold text-white/90">Unique ID Copied!</span>
                  <span className="text-[#00ff66] font-mono font-bold text-[11px] truncate max-w-[140px]">
                    {user?.uniqueId || user?.id || "BYD-00000"}
                  </span>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setCopiedId(false)}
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
    </div>
  );
}
