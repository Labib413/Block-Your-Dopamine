import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { 
  ArrowLeft, 
  Shield, 
  Zap, 
  Users, 
  Trophy, 
  Flame, 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  Radio, 
  Clock, 
  Share2, 
  Heart, 
  Coffee, 
  CheckCircle2, 
  BookOpen, 
  X,
  Target,
  MessageSquare,
  Send,
  UserX,
  ShieldAlert,
  Crown,
  Award,
  Settings,
  Search,
  SlidersHorizontal,
  AlertTriangle,
  UserCheck,
  Check,
  UserPlus,
  ChevronRight,
  Edit3,
  Save,
  ChevronDown,
  ChevronUp,
  Trash2,
  Loader2,
  LogOut,
  Lock,
  Copy
} from "lucide-react";
import { GlassCard } from "./GlassCard";
import { useApp } from "../context/AppContext";
import { cn } from "@/src/lib/utils";
import { 
  subscribeToGuildCheers, 
  sendGuildCheerInFirebase, 
  GuildCheer,
  GuildMemberDesk,
  subscribeToGuildMembers,
  joinGuildInFirebase,
  updateGuildMemberFocusInFirebase,
  kickGuildMemberInFirebase,
  updateGuildMemberRoleInFirebase,
  updateGuildSettingsInFirebase,
  deleteGuildInFirebase,
  GuildEmblem,
  GuildStudySchedule,
  generateGuildEmblem
} from "../services/communityService";
import { GuildEmblemBadge } from "./GuildEmblemBadge";
import { updateUserGuildAssociation } from "../lib/firebase";

export type { GuildMemberDesk };

export type GuildMilitaryRank = 'commander' | 'general' | 'major' | 'lieutenant' | 'member';

export interface GuildRankConfig {
  id: GuildMilitaryRank;
  label: string;
  hierarchy: number;
  icon: string;
  badgeClass: string;
  borderClass: string;
  textClass: string;
  desc: string;
}

export const renderRankIcon = (icon: string, className = "w-3.5 h-3.5 object-contain inline-block") => {
  if (typeof icon === 'string' && (icon.startsWith('/') || icon.endsWith('.svg') || icon.endsWith('.png'))) {
    return (
      <img 
        src={icon} 
        alt="Rank Icon" 
        className={className} 
        referrerPolicy="no-referrer"
      />
    );
  }
  return <span>{icon}</span>;
};

export const GUILD_RANKS: Record<GuildMilitaryRank, GuildRankConfig> = {
  commander: {
    id: 'commander',
    label: 'Commander',
    hierarchy: 1,
    icon: '/assets/aistudio/01-Horned_Skull_Hexagon_Emblem__1_-removebg-preview_2a7a81c1.svg',
    badgeClass: 'bg-[#FFD700]/20 text-[#FFD700] border-[#FFD700]/40 shadow-[0_0_12px_rgba(255,215,0,0.25)]',
    borderClass: 'border-[#FFD700]/30',
    textClass: 'text-[#FFD700]',
    desc: 'Guild Supreme Leader',
  },
  general: {
    id: 'general',
    label: 'General',
    hierarchy: 2,
    icon: '🎖️',
    badgeClass: 'bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-[0_0_12px_rgba(245,158,11,0.2)]',
    borderClass: 'border-amber-500/30',
    textClass: 'text-amber-400',
    desc: '1st in Command below Commander',
  },
  major: {
    id: 'major',
    label: 'Major',
    hierarchy: 3,
    icon: '⚔️',
    badgeClass: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40 shadow-[0_0_12px_rgba(6,182,212,0.2)]',
    borderClass: 'border-cyan-500/30',
    textClass: 'text-cyan-400',
    desc: '2nd in Command (Senior Field Officer)',
  },
  lieutenant: {
    id: 'lieutenant',
    label: 'Lieutenant',
    hierarchy: 4,
    icon: '🛡️',
    badgeClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.2)]',
    borderClass: 'border-emerald-500/30',
    textClass: 'text-emerald-400',
    desc: '3rd in Command (Junior Field Officer)',
  },
  member: {
    id: 'member',
    label: 'Member',
    hierarchy: 5,
    icon: '👤',
    badgeClass: 'bg-white/5 text-white/50 border-white/10',
    borderClass: 'border-white/10',
    textClass: 'text-white/60',
    desc: 'Standard Squad Warrior',
  },
};

export const ASSIGNABLE_RANKS: { id: 'general' | 'major' | 'lieutenant' | 'member'; label: string; icon: string; desc: string; badgeClass: string }[] = [
  { id: 'general', label: 'General', icon: '🎖️', desc: '1st in Command (General)', badgeClass: 'bg-amber-500/20 text-amber-400 border-amber-500/40' },
  { id: 'major', label: 'Major', icon: '⚔️', desc: '2nd in Command (Senior Officer)', badgeClass: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40' },
  { id: 'lieutenant', label: 'Lieutenant', icon: '🛡️', desc: '3rd in Command (Field Officer)', badgeClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' },
  { id: 'member', label: 'Member', icon: '👤', desc: 'Reset to regular squad warrior', badgeClass: 'bg-white/5 text-white/50 border-white/10' },
];

export function normalizeGuildRole(role?: string, isLeader = false): GuildMilitaryRank {
  if (isLeader || role === 'commander' || role === 'leader') return 'commander';
  if (role === 'general') return 'general';
  if (role === 'major') return 'major';
  if (role === 'lieutenant') return 'lieutenant';
  if (role === 'officer') return 'major';
  return 'member';
}

export interface GuildData {
  id: string;
  name: string;
  tag: string;
  logoUrl?: string;
  emblem?: GuildEmblem;
  description: string;
  leader: string;
  membersCount: number;
  maxMembers: number;
  level: number;
  minLevel?: number;
  rank: number;
  totalXp: number;
  weeklyGoalHours: number;
  dailyFocusTargetMinutes?: number;
  studySchedule?: GuildStudySchedule;
  privacy?: "public" | "private";
  inviteCode?: string;
  joined: boolean;
  memberUserIds?: string[];
  category: "Engineering" | "Medical" | "Varsity" | "General" | "HSC";
  perks: string;
}

interface GuildStudyRoomProps {
  guild: GuildData;
  initialTab?: "Room" | "Leaderboard" | "CheerWall" | "Management";
  onBack: () => void;
  onToggleJoin: (guildId: string) => Promise<void> | void;
  onDeleteGuild?: (guildId: string) => Promise<void> | void;
}

function formatTimer(seconds: number, showHoursAlways = false): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  if (h > 0 || showHoursAlways) {
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function GuildStudyRoom({ guild, initialTab, onBack, onToggleJoin, onDeleteGuild }: GuildStudyRoomProps) {
  const { 
    user, 
    profile, 
    isFocusing, 
    startFocusSession, 
    stopFocusSession,
    totalNetFocusTime,
    level,
    streak,
    updateProfile
  } = useApp();

  const currentUsername = profile?.username || user?.user_metadata?.username || user?.email?.split("@")[0] || "you";
  const currentFullName = profile?.fullName || user?.user_metadata?.full_name || currentUsername;
  
  // Real-time guild desks loaded from Firestore
  const leaderKey = (guild.leader || "Leader").trim();
  const isMeLeader = Boolean(
    (currentUsername && leaderKey.toLowerCase() === currentUsername.toLowerCase()) || 
    (currentFullName && leaderKey.toLowerCase() === currentFullName.toLowerCase()) ||
    (user?.id && leaderKey.toLowerCase() === user.id.toLowerCase())
  );

  const [desks, setDesks] = useState<GuildMemberDesk[]>([
    {
      id: `desk_leader_${leaderKey.replace(/\s+/g, '_').toLowerCase()}`,
      username: leaderKey,
      fullName: leaderKey,
      role: 'leader',
      isFocusing: isMeLeader ? isFocusing : false,
      focusSecondsToday: isMeLeader ? (totalNetFocusTime || 0) : 21600,
      currentSessionSeconds: 0,
      currentSubject: "Guild Mission",
      streak: isMeLeader ? (streak || 5) : 5,
      level: isMeLeader ? (level || 1) : 1,
      cheersCount: 15,
      isCurrentUser: isMeLeader
    }
  ]);

  // Current user's desk & military rank in this guild
  const myDesk = desks.find(d => d.isCurrentUser);
  const myMemberRole = (profile as any)?.guildRole || myDesk?.role || (guild.joined && !isMeLeader ? 'member' : undefined);
  const myRank = normalizeGuildRole(myMemberRole, isMeLeader);

  // Commander, General, Major, and Lieutenant all have automatic Guild Management access
  const canAccessManagement = Boolean(
    isMeLeader || 
    myRank === 'commander' || 
    myRank === 'general' || 
    myRank === 'major' || 
    myRank === 'lieutenant'
  );

  const [activeTab, setActiveTab] = useState<"Room" | "Leaderboard" | "CheerWall" | "Management">(
    initialTab || "Room"
  );

  useEffect(() => {
    // Only redirect away from Management if the user lacks management authority
    if (!canAccessManagement && activeTab === "Management") {
      setActiveTab("Room");
    }
  }, [canAccessManagement, activeTab]);

  const [selectedDesk, setSelectedDesk] = useState<GuildMemberDesk | null>(null);
  const [isConfirmingDeleteGuild, setIsConfirmingDeleteGuild] = useState(false);
  const [isDeletingGuild, setIsDeletingGuild] = useState(false);
  const [isConfirmingLeaveGuild, setIsConfirmingLeaveGuild] = useState(false);
  const [isLeavingGuild, setIsLeavingGuild] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [floatingCheers, setFloatingCheers] = useState<{ id: number; deskId: string; emoji: string }[]>([]);
  const [ambientAudio, setAmbientAudio] = useState(false);
  const [ambientSoundType, setAmbientSoundType] = useState<"Rain" | "Library" | "WhiteNoise" | "Cafe">("Rain");
  const [cheerMsg, setCheerMsg] = useState("");
  const [guildCheers, setGuildCheers] = useState<GuildCheer[]>([
    { id: "c1", sender: leaderKey, text: `Welcome to [${guild.tag}] ${guild.name}! Push for focus and zero distractions.`, time: "Just now", emoji: "🔥" }
  ]);

  // Management Sub-view State
  const [managementFilter, setManagementFilter] = useState<"All" | "Underperforming" | "Active" | "Officers">("All");
  const [managementSearch, setManagementSearch] = useState("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editMinLevel, setEditMinLevel] = useState<number>(guild.minLevel || 1);
  const [editGoalHours, setEditGoalHours] = useState<number>(guild.weeklyGoalHours || 200);
  const [editDesc, setEditDesc] = useState<string>(guild.description || "");
  const [settingsSuccessMsg, setSettingsSuccessMsg] = useState("");
  const [memberToKick, setMemberToKick] = useState<GuildMemberDesk | null>(null);
  const [kickReason, setKickReason] = useState("Underperforming / Inactive");
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [openRankMenuId, setOpenRankMenuId] = useState<string | null>(null);

  const isDeskLeader = (d: GuildMemberDesk) => {
    const isNamedLeader = Boolean(
      (leaderKey && d.username && d.username.toLowerCase() === leaderKey.toLowerCase()) ||
      (leaderKey && d.fullName && d.fullName.toLowerCase() === leaderKey.toLowerCase()) ||
      (leaderKey && d.userId && d.userId.toLowerCase() === leaderKey.toLowerCase())
    );
    return isNamedLeader || d.role === 'leader' || d.role === 'commander';
  };

  useEffect(() => {
    if (!openRankMenuId) return;
    const handleClose = () => setOpenRankMenuId(null);
    const timer = setTimeout(() => {
      window.addEventListener('click', handleClose);
    }, 10);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('click', handleClose);
    };
  }, [openRankMenuId]);

  const handleDeleteGuild = async () => {
    setIsDeletingGuild(true);
    try {
      if (onDeleteGuild) {
        await onDeleteGuild(guild.id);
      } else {
        await deleteGuildInFirebase(guild.id);
      }
      onBack();
    } catch (err) {
      console.error("Error deleting guild:", err);
      setActionNotice("Failed to delete guild. Please try again.");
    } finally {
      setIsDeletingGuild(false);
      setIsConfirmingDeleteGuild(false);
    }
  };

  const handleConfirmLeaveGuild = async () => {
    setIsLeavingGuild(true);
    try {
      await onToggleJoin(guild.id);
      setIsConfirmingLeaveGuild(false);
      setActionNotice(`You left [${guild.tag}] ${guild.name}.`);
      setTimeout(() => setActionNotice(null), 3500);
    } catch (err) {
      console.error("[GuildStudyRoom] Failed to leave guild:", err);
      setActionNotice("Failed to leave guild. Please try again.");
      setTimeout(() => setActionNotice(null), 3500);
    } finally {
      setIsLeavingGuild(false);
    }
  };

  // Real-time guild desks subscription from Firestore
  useEffect(() => {
    if (!guild?.id) return;

    const unsub = subscribeToGuildMembers(guild.id, guild.leader, (firestoreDesks) => {
      const mapped: GuildMemberDesk[] = firestoreDesks.map(d => {
        const isMe = 
          (currentUsername && d.username?.toLowerCase() === currentUsername.toLowerCase()) ||
          (currentFullName && d.fullName?.toLowerCase() === currentFullName.toLowerCase()) ||
          (user?.id && d.userId === user.id);

        if (isMe) {
          return {
            ...d,
            isCurrentUser: true,
            isFocusing: isFocusing || d.isFocusing,
            focusSecondsToday: totalNetFocusTime || d.focusSecondsToday
          };
        }
        return {
          ...d,
          isCurrentUser: false
        };
      });

      // If user is joined to this guild, ensure their desk is included
      const hasMyDesk = mapped.some(d => d.isCurrentUser);
      if (guild.joined && !hasMyDesk && currentUsername && currentUsername !== "you") {
        const isThisUserLeader = (guild.leader && (guild.leader.toLowerCase() === currentUsername.toLowerCase() || guild.leader.toLowerCase() === currentFullName.toLowerCase()));
        const mySavedRole = (profile as any)?.guildRole || (isThisUserLeader ? 'leader' : 'member');
        const myDesk: GuildMemberDesk = {
          id: `desk_${currentUsername.replace(/\s+/g, '_').toLowerCase()}`,
          userId: user?.id,
          username: currentUsername,
          fullName: currentFullName,
          avatarUrl: profile?.avatarUrl || "",
          role: mySavedRole,
          isFocusing,
          focusSecondsToday: totalNetFocusTime || 0,
          currentSessionSeconds: 0,
          currentSubject: "Deep Focus Session",
          streak: streak || 3,
          level: level || 1,
          cheersCount: 0,
          isCurrentUser: true
        };
        mapped.push(myDesk);
        joinGuildInFirebase(guild.id, {
          id: user?.id || `user_${currentUsername}`,
          username: currentUsername,
          fullName: currentFullName,
          avatarUrl: profile?.avatarUrl || "",
          level: level || 1,
          streak: streak || 3,
          totalNetFocusTime,
          isFocusing,
          role: mySavedRole
        }).catch(() => {});
      }

      setDesks(mapped);
    });

    return () => unsub();
  }, [guild?.id, guild.leader, guild.joined, currentUsername, currentFullName, user?.id, isFocusing, totalNetFocusTime, streak, level, profile?.avatarUrl]);

  // Sync current user's live focus status to Firestore so other members see it live
  useEffect(() => {
    if (!guild?.id || !currentUsername || currentUsername === "you") return;
    updateGuildMemberFocusInFirebase(guild.id, currentUsername, isFocusing, totalNetFocusTime);
  }, [guild?.id, currentUsername, isFocusing, totalNetFocusTime]);

  // Real-time cheer wall subscription from Firestore
  useEffect(() => {
    if (!guild?.id) return;
    const unsub = subscribeToGuildCheers(guild.id, (freshCheers) => {
      if (freshCheers && freshCheers.length > 0) {
        setGuildCheers(freshCheers);
      }
    });
    return () => unsub();
  }, [guild?.id]);

  // Sync user focusing status to desk
  useEffect(() => {
    setDesks(prev => prev.map(d => {
      if (d.isCurrentUser) {
        return {
          ...d,
          isFocusing: isFocusing,
          focusSecondsToday: totalNetFocusTime || d.focusSecondsToday
        };
      }
      return d;
    }));
  }, [isFocusing, totalNetFocusTime]);

  // Real-time ticking timer for active focusing members
  useEffect(() => {
    const timer = setInterval(() => {
      setDesks(prev => prev.map(d => {
        if (d.isFocusing) {
          return {
            ...d,
            currentSessionSeconds: d.currentSessionSeconds + 1,
            focusSecondsToday: d.focusSecondsToday + 1
          };
        }
        return d;
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const activeFocusCount = useMemo(() => {
    return desks.filter(d => d.isFocusing).length;
  }, [desks]);

  const activeTodayMembersCount = useMemo(() => {
    return desks.filter(d => d.isFocusing || d.focusSecondsToday > 0).length;
  }, [desks]);

  const underperformingCount = useMemo(() => {
    return desks.filter(d => d.focusSecondsToday === 0 && !d.isFocusing).length;
  }, [desks]);

  const officerMembersCount = useMemo(() => {
    return desks.filter(d => {
      const rank = normalizeGuildRole(d.role, isDeskLeader(d));
      return rank !== 'member';
    }).length;
  }, [desks, leaderKey]);

  const filteredManagementDesks = useMemo(() => {
    return desks.filter(d => {
      // 1. Search Query filter (matches Name, Username, Subject, and UID / userId)
      const q = managementSearch.trim().toLowerCase();
      const searchMatch = !q || 
        d.fullName.toLowerCase().includes(q) ||
        d.username.toLowerCase().includes(q) ||
        (d.currentSubject && d.currentSubject.toLowerCase().includes(q)) ||
        (d.userId && d.userId.toLowerCase().includes(q)) ||
        (d.id && d.id.toLowerCase().includes(q)) ||
        ((d as any).uniqueId && (d as any).uniqueId.toLowerCase().includes(q));

      if (!searchMatch) return false;

      // 2. Tab Filter
      if (managementFilter === "Active") {
        return d.isFocusing || d.focusSecondsToday > 0;
      }
      if (managementFilter === "Underperforming") {
        return d.focusSecondsToday === 0 && !d.isFocusing;
      }
      if (managementFilter === "Officers") {
        const rank = normalizeGuildRole(d.role, isDeskLeader(d));
        return rank !== 'member';
      }
      return true;
    });
  }, [desks, managementSearch, managementFilter, leaderKey]);

  const totalGuildFocusTodayFormatted = useMemo(() => {
    const totalSec = desks.reduce((acc, d) => acc + d.focusSecondsToday, 0);
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    return `${hours}h ${mins}m`;
  }, [desks]);

  const handleSendCheer = (deskId: string, emoji: string) => {
    const newCheer = { id: Date.now(), deskId, emoji };
    setFloatingCheers(prev => [...prev, newCheer]);
    setTimeout(() => {
      setFloatingCheers(prev => prev.filter(c => c.id !== newCheer.id));
    }, 2000);

    setDesks(prev => prev.map(d => {
      if (d.id === deskId) {
        return { ...d, cheersCount: d.cheersCount + 1 };
      }
      return d;
    }));
  };

  const handlePostCheerMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cheerMsg.trim()) return;

    const cheerPayload = {
      sender: currentUsername,
      text: cheerMsg.trim(),
      time: "Just now",
      emoji: "🔥"
    };

    // Optimistic update
    setGuildCheers(prev => [
      {
        id: `c_${Date.now()}`,
        ...cheerPayload
      },
      ...prev
    ]);
    setCheerMsg("");

    try {
      await sendGuildCheerInFirebase(guild.id, cheerPayload);
    } catch (err) {
      console.warn("[GuildStudyRoom] Failed to sync cheer to Firebase:", err);
    }
  };

  const handleKickMember = async (targetDesk: GuildMemberDesk) => {
    if (!isMeLeader) return;
    try {
      // Optimistically remove desk locally
      setDesks(prev => prev.filter(d => d.id !== targetDesk.id));
      setSelectedDesk(null);
      setMemberToKick(null);

      await kickGuildMemberInFirebase(
        guild.id, 
        targetDesk.id, 
        targetDesk.username, 
        targetDesk.userId
      );

      setActionNotice(`${targetDesk.username} was removed from the guild.`);
      setTimeout(() => setActionNotice(null), 3500);
    } catch (err) {
      console.error("[GuildStudyRoom] Failed to kick member:", err);
    }
  };

  const handleAssignRank = async (memberDeskId: string, targetRank: GuildMilitaryRank) => {
    if (!isMeLeader) return;
    try {
      setDesks(prev => prev.map(d => d.id === memberDeskId ? { ...d, role: targetRank } : d));
      setOpenRankMenuId(null);

      const targetDesk = desks.find(d => d.id === memberDeskId);
      await updateGuildMemberRoleInFirebase(
        guild.id, 
        memberDeskId, 
        targetRank,
        targetDesk?.username,
        targetDesk?.userId
      );
      
      if (targetDesk?.userId) {
        updateUserGuildAssociation(targetDesk.userId, guild.id, guild.name, guild.tag, targetRank).catch(() => {});
      }
      if (targetDesk?.isCurrentUser) {
        updateProfile({ guildRole: targetRank } as any).catch(() => {});
      }

      const targetName = targetDesk?.fullName || targetDesk?.username || 'Warrior';
      const rankConfig = GUILD_RANKS[targetRank];
      setActionNotice(
        targetRank === 'member'
          ? `${targetName} reset to Standard Member 👤`
          : `🎖️ ${targetName} promoted to ${rankConfig.label} (${rankConfig.icon}) — Guild Management Unlocked!`
      );
      setTimeout(() => setActionNotice(null), 3500);
    } catch (err) {
      console.error("[GuildStudyRoom] Failed to update member rank:", err);
      setActionNotice("Failed to update rank. Please try again.");
      setTimeout(() => setActionNotice(null), 3500);
    }
  };

  const handleSaveGuildSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMeLeader) return;
    try {
      await updateGuildSettingsInFirebase(guild.id, {
        minLevel: Number(editMinLevel) || 1,
        weeklyGoalHours: Number(editGoalHours) || 200,
        description: editDesc.trim() || guild.description
      });
      setSettingsSuccessMsg("Guild policy & settings updated successfully!");
      setTimeout(() => setSettingsSuccessMsg(""), 3500);
    } catch (err) {
      console.error("[GuildStudyRoom] Failed to save guild settings:", err);
    }
  };

  const handleNudgeUnderperforming = async (idleCount: number) => {
    if (!isMeLeader) return;
    const nudgeMsg = {
      sender: currentUsername,
      text: `⚔️ [COMMANDER NOTICE] Attention ${idleCount} idle warriors with 0 focus today: Begin a focus sprint now or report your status! Let's hit our weekly ${guild.weeklyGoalHours}h target! 🔥`,
      time: "Just now",
      emoji: "⚡"
    };
    setGuildCheers(prev => [{ id: `c_${Date.now()}`, ...nudgeMsg }, ...prev]);
    setActionNotice(`Broadcast alert sent to ${idleCount} inactive warriors on Cheer Wall! ⚡`);
    setTimeout(() => setActionNotice(null), 3500);
    sendGuildCheerInFirebase(guild.id, nudgeMsg).catch(() => {});
  };

  return (
    <div className="flex-1 overflow-y-auto scrollbar-hide p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8 animate-in fade-in duration-500 min-w-0">
      {/* Top Navigation Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-white/[0.06]">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <GuildEmblemBadge
            emblem={guild.emblem || generateGuildEmblem(guild.name, guild.category, guild.tag)}
            name={guild.name}
            tag={guild.tag}
            category={guild.category}
            size="lg"
            className="shadow-[0_0_25px_rgba(57,255,20,0.3)]"
          />

          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight flex items-center gap-2">
                {guild.name}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-white/60 text-xs font-semibold">
                Lv.{guild.level}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1.5 text-xs text-white/50 flex-wrap">
              <span className="text-[#39FF14] font-medium flex items-center gap-1 font-mono">
                <Zap className="w-3.5 h-3.5" /> {guild.perks}
              </span>
              <span>•</span>
              <span>Leader: <span className="text-white/80 font-medium">{guild.leader}</span></span>
              <span>•</span>
              <span className="text-[#FFD700] font-mono">Rank #{guild.rank} Global</span>
              {guild.studySchedule?.label && (
                <>
                  <span>•</span>
                  <span className="text-white/60 font-mono tabular-nums">
                    {guild.studySchedule.label} ({guild.studySchedule.startTime}–{guild.studySchedule.endTime})
                  </span>
                </>
              )}
              {guild.dailyFocusTargetMinutes && (
                <>
                  <span>•</span>
                  <span className="text-white/60 font-mono tabular-nums">
                    Goal: {guild.dailyFocusTargetMinutes >= 60 ? `${guild.dailyFocusTargetMinutes / 60}h` : `${guild.dailyFocusTargetMinutes}m`}/day
                  </span>
                </>
              )}
              {guild.privacy === "private" && (
                <>
                  <span>•</span>
                  <span className="text-amber-400 inline-flex items-center gap-1 font-mono">
                    <Lock className="w-3 h-3" /> Private
                    {(isMeLeader || guild.joined) && guild.inviteCode && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(guild.inviteCode || "");
                            setCopiedInvite(true);
                            setTimeout(() => setCopiedInvite(false), 2000);
                          } catch {}
                        }}
                        className="ml-1 inline-flex items-center gap-1 text-white/85 hover:text-white underline underline-offset-2 cursor-pointer"
                        title="Copy guild invite code"
                      >
                        <span>{guild.inviteCode}</span>
                        {copiedInvite ? (
                          <Check className="w-3 h-3 text-[#39FF14]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Live Guild Room Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Quick Focus Button */}
          <button
            onClick={() => {
              if (isFocusing) {
                stopFocusSession?.();
              } else {
                startFocusSession?.();
              }
            }}
            className={cn(
              "px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all shadow-lg",
              isFocusing
                ? "bg-[#FF8C00] text-black shadow-[0_0_20px_rgba(255,140,0,0.3)] animate-pulse"
                : "bg-[#39FF14] hover:bg-[#32e012] text-black shadow-[0_0_20px_rgba(57,255,20,0.25)]"
            )}
          >
            {isFocusing ? (
              <>
                <Pause className="w-4 h-4" />
                <span>You're Focusing ({formatTimer(desks.find(d => d.isCurrentUser)?.currentSessionSeconds || 0)})</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Join Desk & Focus</span>
              </>
            )}
          </button>

          {/* Join / Leave Guild Toggle */}
          <button
            type="button"
            onClick={() => {
              if (guild.joined) {
                setIsConfirmingLeaveGuild(true);
              } else {
                onToggleJoin(guild.id);
              }
            }}
            className={cn(
              "px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition-colors flex items-center gap-2 cursor-pointer",
              guild.joined
                ? "bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20 hover:border-red-500/50"
                : "bg-[#39FF14]/10 border-[#39FF14]/30 text-[#39FF14] hover:bg-[#39FF14]/20"
            )}
          >
            {guild.joined ? (
              <>
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave Guild</span>
              </>
            ) : (
              <span>Join Guild</span>
            )}
          </button>
        </div>
      </div>

      {/* Guild Stats Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <GlassCard className="p-4 flex items-center gap-3.5 border-[#FF8C00]/20 bg-[#FF8C00]/[0.03]">
          <div className="w-10 h-10 rounded-xl bg-[#FF8C00]/10 border border-[#FF8C00]/30 flex items-center justify-center">
            <Radio className="w-5 h-5 text-[#FF8C00] animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-white/40 block">Currently Studying</span>
            <span className="text-lg font-bold text-[#FF8C00] font-mono">{activeFocusCount} Warriors Active</span>
          </div>
        </GlassCard>

        <GlassCard className="p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
            <Users className="w-5 h-5 text-white/70" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-white/40 block">Guild Members</span>
            <span className="text-lg font-bold text-white font-mono">{desks.length}/{guild.maxMembers}</span>
          </div>
        </GlassCard>

        <GlassCard className="p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#39FF14]/10 border border-[#39FF14]/30 flex items-center justify-center">
            <Clock className="w-5 h-5 text-[#39FF14]" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-white/40 block">Total Focus Today</span>
            <span className="text-lg font-bold text-[#39FF14] font-mono">{totalGuildFocusTodayFormatted}</span>
          </div>
        </GlassCard>

        <GlassCard className="p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FFD700]/10 border border-[#FFD700]/30 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-[#FFD700]" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-white/40 block">Weekly Target</span>
            <span className="text-lg font-bold text-[#FFD700] font-mono">{guild.weeklyGoalHours} Hours</span>
          </div>
        </GlassCard>
      </div>

      {/* Tabs Switcher: Virtual Desks Room / Today's Ranking / Cheer Wall */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 bg-[#0e0e0e] border border-white/[0.06] rounded-2xl w-fit">
          <button
            onClick={() => setActiveTab("Room")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
              activeTab === "Room"
                ? "bg-[#FF8C00] text-black shadow-[0_0_20px_rgba(255,140,0,0.3)]"
                : "text-white/50 hover:text-white hover:bg-white/5"
            )}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Virtual Study Desks</span>
            <span className={cn(
              "px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold",
              activeTab === "Room" ? "bg-black/20 text-black" : "bg-[#FF8C00]/20 text-[#FF8C00]"
            )}>
              {activeFocusCount} Live
            </span>
          </button>

          <button
            onClick={() => setActiveTab("Leaderboard")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
              activeTab === "Leaderboard"
                ? "bg-[#39FF14] text-black shadow-[0_0_20px_rgba(57,255,20,0.3)]"
                : "text-white/50 hover:text-white hover:bg-white/5"
            )}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Guild Today Rank</span>
          </button>

          <button
            onClick={() => setActiveTab("CheerWall")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
              activeTab === "CheerWall"
                ? "bg-[#39FF14] text-black shadow-[0_0_20px_rgba(57,255,20,0.3)]"
                : "text-white/50 hover:text-white hover:bg-white/5"
            )}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Cheer Wall</span>
          </button>

          {/* Guild Management Tab (Accessible to Commander, General, Major, and Lieutenant) */}
          {canAccessManagement && (
            <button
              onClick={() => setActiveTab("Management")}
              className={cn(
                "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
                activeTab === "Management"
                  ? "bg-[#FFD700] text-black shadow-[0_0_20px_rgba(255,215,0,0.3)] font-bold"
                  : "text-white/50 hover:text-white hover:bg-white/5"
              )}
            >
              <Crown className="w-3.5 h-3.5 text-current" />
              <span>Guild Management</span>
              <span className={cn(
                "px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold",
                activeTab === "Management" ? "bg-black/20 text-black" : "bg-[#FFD700]/20 text-[#FFD700]"
              )}>
                {isMeLeader ? "Leader HQ" : `${GUILD_RANKS[myRank]?.label || 'Officer'} HQ`}
              </span>
            </button>
          )}
        </div>

        {/* Ambient Study Room Soundscape Toggle */}
        <div className="flex items-center gap-2 bg-[#0e0e0e] border border-white/[0.06] p-1.5 rounded-2xl">
          <button
            onClick={() => setAmbientAudio(!ambientAudio)}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all",
              ambientAudio
                ? "bg-[#39FF14]/20 border border-[#39FF14]/40 text-[#39FF14]"
                : "text-white/40 hover:text-white"
            )}
          >
            {ambientAudio ? <Volume2 className="w-3.5 h-3.5 animate-bounce" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="text-[11px]">{ambientAudio ? "Room Sound: On" : "Room Ambience"}</span>
          </button>

          {ambientAudio && (
            <div className="flex items-center gap-1">
              {(["Rain", "Library", "WhiteNoise"] as const).map((sound) => (
                <button
                  key={sound}
                  onClick={() => setAmbientSoundType(sound)}
                  className={cn(
                    "px-2 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors",
                    ambientSoundType === sound
                      ? "bg-white/15 text-white"
                      : "text-white/40 hover:text-white"
                  )}
                >
                  {sound}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tab 1: Virtual Study Desks Room (Replicating exact user-provided visual reference) */}
      {activeTab === "Room" && (
        <div className="space-y-6">
          {/* Virtual Desks Grid (Compact 4-6 columns matching user reference) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5 bg-[#0a0a0a]/90 border border-white/[0.06] p-3.5 sm:p-5 rounded-2xl backdrop-blur-xl relative overflow-hidden">
            {desks.map((desk, idx) => {
              const isDeskActive = desk.isFocusing;
              const deskCheers = floatingCheers.filter(c => c.deskId === desk.id);

              return (
                <motion.div
                  key={desk?.id || desk?.userId || `desk-${desk?.username || ''}-${idx}`}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedDesk(desk)}
                  className={cn(
                    "p-2.5 sm:p-3 rounded-xl flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 relative group border min-h-[124px] sm:min-h-[134px]",
                    isDeskActive 
                      ? "bg-[#FF7A00]/[0.15] border-[#FF7A00] shadow-[0_0_25px_rgba(255,122,0,0.35)] ring-2 ring-[#FF7A00]/50" 
                      : "bg-white/[0.02] border-white/[0.04] hover:bg-white/[0.05] hover:border-white/10"
                  )}
                >
                  {/* Floating Cheer Particles */}
                  <AnimatePresence>
                    {deskCheers.map((c, cheerIdx) => (
                      <motion.div
                        key={c?.id || `cheer-${cheerIdx}`}
                        initial={{ opacity: 1, y: 0, scale: 0.8 }}
                        animate={{ opacity: 0, y: -35, scale: 1.2 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1 }}
                        className="absolute top-1 text-xl pointer-events-none z-20"
                      >
                        {c.emoji}
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {/* Active Focus Ping Badge */}
                  {isDeskActive && (
                    <div className="absolute top-2 right-2 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#FF7A00] animate-ping" />
                      <Flame className="w-3.5 h-3.5 text-[#FF7A00] fill-current animate-bounce" />
                    </div>
                  )}

                  {/* Desk Visual Icon - Changes to Glowing Orange Fire Study Station when focusing */}
                  <div className="relative mb-2 flex items-center justify-center w-full min-h-[52px] sm:min-h-[60px]">
                    {isDeskActive ? (
                      /* Active: Student actively studying at desk (user's uploaded SVG) */
                      <div className="relative">
                        <img 
                          src="/assets/aistudio/Monochrome_Study_Desk_Icon__1_-removebg-preview__1__e785f805.svg" 
                          alt="Active Study Desk" 
                          className="w-20 h-13 sm:w-24 sm:h-16 object-contain filter drop-shadow-[0_0_12px_rgba(255,122,0,0.95)] select-none pointer-events-none scale-110" 
                        />
                      </div>
                    ) : (
                      /* Inactive: Sleeping student at unlit desk (user's uploaded SVG - enlarged for clarity) */
                      <img 
                        src="/assets/aistudio/01-01-Sleeping_Student_at_Unlit_Desk-removebg-preview_95b34a17.svg" 
                        alt="Resting Desk" 
                        className="w-20 h-13 sm:w-24 sm:h-16 object-contain opacity-55 group-hover:opacity-85 transition-all select-none pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)] scale-110" 
                      />
                    )}
                  </div>

                  {/* Username */}
                  <span className={cn(
                    "text-[11px] font-semibold max-w-[100px] truncate block leading-tight",
                    isDeskActive ? "text-[#FF7A00] font-mono drop-shadow-[0_0_6px_rgba(255,122,0,0.7)] font-bold" : "text-white/70"
                  )}>
                    {desk.username}{desk.isCurrentUser ? " (You)" : ""}
                  </span>

                  {/* Timer */}
                  <span className={cn(
                    "text-[10px] sm:text-[11px] font-mono font-bold mt-0.5 tracking-wider block leading-none",
                    isDeskActive ? "text-[#FF7A00] drop-shadow-[0_0_5px_rgba(255,122,0,0.5)]" : "text-white/40"
                  )}>
                    {isDeskActive 
                      ? formatTimer(desk.currentSessionSeconds)
                      : formatTimer(desk.focusSecondsToday, true)
                    }
                  </span>

                  {/* Quick Cheer Button on hover */}
                  <div className="mt-1.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSendCheer(desk.id, "🔥");
                      }}
                      className="p-1 rounded-md bg-white/10 hover:bg-[#FF8C00]/20 text-[9px] transition-colors"
                      title="Send Fire"
                    >
                      🔥
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSendCheer(desk.id, "⚡");
                      }}
                      className="p-1 rounded-md bg-white/10 hover:bg-[#39FF14]/20 text-[9px] transition-colors"
                      title="Send Energy"
                    >
                      ⚡
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Guild Today Leaderboard */}
      {activeTab === "Leaderboard" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white tracking-tight">Today's Focus Champions</h3>
            <span className="text-xs font-mono text-white/40">Resets daily at 00:00</span>
          </div>

          <div className="space-y-2.5">
            {[...desks].sort((a, b) => b.focusSecondsToday - a.focusSecondsToday).map((member, idx) => (
              <GlassCard 
                key={member?.id || member?.userId || `champ-${member?.username || ''}-${idx}`}
                className={cn(
                  "p-4 flex items-center justify-between gap-4 transition-all duration-300",
                  member.isFocusing 
                    ? "border-[#FF7A00] bg-[#FF7A00]/[0.08] shadow-[0_0_20px_rgba(255,122,0,0.25)] ring-1 ring-[#FF7A00]/40" 
                    : "hover:border-white/20"
                )}
              >
                <div className="flex items-center gap-4">
                  {/* Rank / Profile Icon: Switches to Glowing Orange Flame when Focusing */}
                  <div className={cn(
                    "w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-xs relative transition-all duration-200",
                    member.isFocusing 
                      ? "bg-[#FF7A00]/20 border border-[#FF7A00] text-[#FF7A00] shadow-[0_0_15px_rgba(255,122,0,0.5)] ring-1 ring-[#FF7A00]/40" 
                      : idx === 0 ? "bg-[#FFD700]/20 text-[#FFD700] border border-[#FFD700]/40" 
                      : idx === 1 ? "bg-slate-300/20 text-slate-200 border border-slate-300/40" 
                      : idx === 2 ? "bg-amber-600/20 text-amber-500 border border-amber-600/40" 
                      : "bg-white/5 text-white/40 border border-white/5"
                  )}>
                    {member.isFocusing ? (
                      <Flame className="w-5 h-5 text-[#FF7A00] fill-current animate-pulse drop-shadow-[0_0_6px_rgba(255,122,0,0.8)]" />
                    ) : (
                      <span>#{idx + 1}</span>
                    )}
                    {member.isFocusing && (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FF7A00] border border-black absolute -top-1 -right-1 animate-ping" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={cn(
                        "text-sm font-bold transition-colors",
                        member.isFocusing ? "text-[#FF7A00] drop-shadow-[0_0_5px_rgba(255,122,0,0.5)]" : "text-white"
                      )}>
                        {member.fullName}
                      </span>
                      {(() => {
                        const rank = normalizeGuildRole(member.role, isDeskLeader(member));
                        const rConfig = GUILD_RANKS[rank];
                        return (
                          <span className={cn(
                            "px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider font-mono flex items-center gap-1 border",
                            rConfig.badgeClass
                          )}>
                            <span>{renderRankIcon(rConfig.icon, "w-3.5 h-3.5 object-contain inline-block")}</span>
                            <span>{rConfig.label}</span>
                          </span>
                        );
                      })()}
                      {member.isFocusing && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FF7A00]/20 border border-[#FF7A00]/40 text-[#FF7A00] text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 animate-pulse font-mono shadow-[0_0_10px_rgba(255,122,0,0.3)]">
                          <Flame className="w-3 h-3 fill-current" />
                          Focusing Now
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/40 mt-0.5">Subject: <span className={member.isFocusing ? "text-[#FF7A00]/90 font-medium" : "text-white/70 font-medium"}>{member.currentSubject}</span></p>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-white/40 block">Today's Time</span>
                    <span className={cn(
                      "text-base font-bold font-mono",
                      member.isFocusing ? "text-[#FF7A00] drop-shadow-[0_0_6px_rgba(255,122,0,0.5)]" : "text-white"
                    )}>
                      {formatTimer(member.focusSecondsToday, true)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSendCheer(member.id, "🔥")}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors border border-white/10 text-xs flex items-center gap-1"
                      title="Send Fire"
                    >
                      <span>🔥</span>
                      <span className="font-mono text-[11px]">{member.cheersCount}</span>
                    </button>

                    {isMeLeader && !member.isCurrentUser && !isDeskLeader(member) && (
                      <button
                        onClick={() => {
                          setMemberToKick(member);
                        }}
                        className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs transition-colors flex items-center gap-1 cursor-pointer"
                        title="Commander Authority: Kick Member"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span className="text-[10px] uppercase font-bold">Kick</span>
                      </button>
                    )}
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Cheer Wall & Live Guild Chat */}
      {activeTab === "CheerWall" && (
        <div className="space-y-6">
          <GlassCard className="p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#FF8C00]" />
              <span>Send Guild Cheer & Motivation</span>
            </h3>

            <form onSubmit={handlePostCheerMsg} className="flex gap-3">
              <input
                type="text"
                value={cheerMsg}
                onChange={(e) => setCheerMsg(e.target.value)}
                placeholder="Cheer your comrades, share your today's study target..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-[#39FF14]/50 transition-colors"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#39FF14] hover:bg-[#32e012] text-black font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-[0_0_15px_rgba(57,255,20,0.2)] transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </GlassCard>

          <div className="space-y-3">
            {guildCheers.map((cheer, idx) => (
              <GlassCard key={cheer?.id || `cheer-${idx}`} className="p-4 flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#FF8C00]/10 border border-[#FF8C00]/30 flex items-center justify-center text-lg shrink-0">
                  {cheer.emoji}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white font-mono">{cheer.sender}</span>
                    <span className="text-[10px] text-white/40">{cheer.time}</span>
                  </div>
                  <p className="text-xs text-white/70 mt-1 font-sans leading-relaxed">{cheer.text}</p>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Guild Management Sub-View */}
      {activeTab === "Management" && (
        <div className="space-y-6">
          {/* Action Notice Toast */}
          <AnimatePresence>
            {actionNotice && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-3.5 rounded-2xl bg-[#39FF14]/10 border border-[#39FF14]/30 text-[#39FF14] text-xs font-semibold flex items-center gap-2.5 shadow-[0_0_20px_rgba(57,255,20,0.15)]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{actionNotice}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Header & Quick Management Stats */}
          <GlassCard className="p-6 space-y-6 border-[#FFD700]/20 bg-[#FFD700]/[0.02]">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 flex items-center justify-center p-0 bg-transparent border-none shadow-none">
                  <img 
                    src="/assets/aistudio/01-Horned_Skull_Hexagon_Emblem__1_-removebg-preview_2a7a81c1.svg" 
                    alt="Commander HQ" 
                    className="w-full h-full object-contain drop-shadow-[0_0_12px_rgba(255,215,0,0.6)] scale-110" 
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-white tracking-tight">
                      {isMeLeader ? "Commander Headquarters & Management" : `${GUILD_RANKS[myRank]?.label || 'Officer'} Headquarters & Management`}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFD700]/10 border border-[#FFD700]/30 text-[#FFD700] text-[10px] font-bold font-mono">
                      {isMeLeader ? "Supreme HQ" : `${GUILD_RANKS[myRank]?.label || 'Officer'} HQ`}
                    </span>
                  </div>
                  <p className="text-xs text-white/50 mt-0.5 font-medium">
                    {isMeLeader 
                      ? "Command squad military ranks (General > Major > Lieutenant), enforce qualification requirements, and monitor warrior focus stats."
                      : `Appointed by Commander as ${GUILD_RANKS[myRank]?.label}. Oversee squad operations, monitor warrior focus metrics, and enforce focus discipline.`}
                  </p>
                </div>
              </div>

              {isMeLeader && (
                <button
                  onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                  className={cn(
                    "px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all",
                    isSettingsOpen
                      ? "bg-white/15 text-white border border-white/20"
                      : "bg-[#FFD700]/10 hover:bg-[#FFD700]/20 text-[#FFD700] border border-[#FFD700]/30"
                  )}
                >
                  <Settings className="w-4 h-4" />
                  <span>{isSettingsOpen ? "Hide Governance Rules" : "Guild Rules & Settings"}</span>
                  {isSettingsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                <span className="text-[10px] uppercase font-bold text-white/40 block font-sans">Squad Capacity</span>
                <span className="text-base font-bold text-white block mt-0.5">{desks.length} / {guild.maxMembers} Warriors</span>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                <span className="text-[10px] uppercase font-bold text-white/40 block font-sans">Active Warriors Today</span>
                <span className="text-base font-bold text-[#39FF14] block mt-0.5">{activeTodayMembersCount} Online / Studied</span>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                <span className="text-[10px] uppercase font-bold text-white/40 block font-sans">Underperforming (0h)</span>
                <span className={cn(
                  "text-base font-bold block mt-0.5",
                  underperformingCount > 0 ? "text-amber-400" : "text-white/60"
                )}>
                  {underperformingCount} Inactive
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                <span className="text-[10px] uppercase font-bold text-white/40 block font-sans">Min Join Requirement</span>
                <span className="text-base font-bold text-[#FFD700] block mt-0.5">Lv. {editMinLevel} Required</span>
              </div>
            </div>


          </GlassCard>



          {/* Military Command Structure Hierarchy Bar */}
          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-white/40">Command Hierarchy:</span>
              <div className="flex items-center gap-1.5 flex-wrap font-mono text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded-lg bg-[#FFD700]/15 text-[#FFD700] border border-[#FFD700]/30 flex items-center gap-1.5">
                  <img 
                    src="/assets/aistudio/01-Horned_Skull_Hexagon_Emblem__1_-removebg-preview_2a7a81c1.svg" 
                    alt="Commander" 
                    className="w-4 h-4 object-contain inline-block drop-shadow-[0_0_4px_rgba(255,215,0,0.4)]" 
                    referrerPolicy="no-referrer"
                  />
                  <span>Commander</span>
                </span>
                <span className="text-white/30">&gt;</span>
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                  <span>🎖️</span> General
                </span>
                <span className="text-white/30">&gt;</span>
                <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center gap-1">
                  <span>⚔️</span> Major
                </span>
                <span className="text-white/30">&gt;</span>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <span>🛡️</span> Lieutenant
                </span>
                <span className="text-white/30">&gt;</span>
                <span className="px-2 py-0.5 rounded-lg bg-white/5 text-white/50 border border-white/5 flex items-center gap-1">
                  <span>👤</span> Member
                </span>
              </div>
            </div>
            {isMeLeader ? (
              <span className="text-[10px] font-mono text-[#FFD700]/80 flex items-center gap-1.5">
                <img 
                  src="/assets/aistudio/01-Horned_Skull_Hexagon_Emblem__1_-removebg-preview_2a7a81c1.svg" 
                  alt="Commander Authority" 
                  className="w-3.5 h-3.5 object-contain inline-block drop-shadow-[0_0_4px_rgba(255,215,0,0.4)]" 
                  referrerPolicy="no-referrer"
                />
                Commander Authority: Click any warrior's rank to promote or reassign
              </span>
            ) : (
              <span className="text-[10px] font-mono text-amber-400/90 flex items-center gap-1.5">
                <span>{GUILD_RANKS[myRank]?.icon}</span>
                {GUILD_RANKS[myRank]?.label} Authority: Active Squad Officer
              </span>
            )}
          </div>

          {/* Member Roster Filters & Search */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {(["All", "Active", "Underperforming", "Officers"] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setManagementFilter(filter)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer",
                    managementFilter === filter
                      ? "bg-[#FFD700] text-black shadow-[0_0_15px_rgba(255,215,0,0.25)]"
                      : "bg-white/5 border border-white/5 text-white/50 hover:text-white hover:bg-white/10"
                  )}
                >
                  {filter === "All" && `All Warriors (${desks.length})`}
                  {filter === "Active" && `Active Today (${activeTodayMembersCount})`}
                  {filter === "Underperforming" && `Idle (0h) (${underperformingCount})`}
                  {filter === "Officers" && `Leadership / Ranks (${officerMembersCount})`}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search warrior or task..."
                value={managementSearch}
                onChange={(e) => setManagementSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-[#FFD700]/50 transition-colors"
              />
            </div>
          </div>

          {/* Member Contribution Roster Cards */}
          <div className="space-y-3">
            {filteredManagementDesks.map((member, idx) => {
              const memberRank = normalizeGuildRole(member.role, isDeskLeader(member));
              const rankConfig = GUILD_RANKS[memberRank];
              const isLeader = memberRank === 'commander';
              const isOfficer = memberRank === 'general' || memberRank === 'major' || memberRank === 'lieutenant';
              const isIdle = member.focusSecondsToday === 0 && !member.isFocusing;

              const isMenuOpen = openRankMenuId === member.id;

              return (
                <GlassCard
                  key={member?.id || member?.userId || `roster-${member?.username || ''}-${idx}`}
                  hoverEffect={false}
                  className={cn(
                    "p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative",
                    isMenuOpen ? "z-40" : "z-0",
                    member.isFocusing 
                      ? "border-[#FF7A00] bg-[#FF7A00]/[0.08] shadow-[0_0_20px_rgba(255,122,0,0.25)] ring-1 ring-[#FF7A00]/40" 
                      : isLeader ? "border-[#FFD700]/30 bg-[#FFD700]/[0.02]" 
                      : memberRank === 'general' ? "border-amber-500/30 bg-amber-500/[0.02]"
                      : memberRank === 'major' ? "border-cyan-500/30 bg-cyan-500/[0.02]"
                      : memberRank === 'lieutenant' ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                      : isIdle ? "border-amber-500/10 hover:border-amber-500/30" 
                      : "hover:border-white/20"
                  )}
                >
                  {/* Member Identity & Status */}
                  <div className="flex items-center gap-3.5">
                    <div className={cn(
                      "w-11 h-11 flex items-center justify-center font-bold text-sm shrink-0 transition-all duration-200 relative",
                      member.isFocusing 
                        ? "rounded-2xl border bg-[#FF7A00]/20 border-[#FF7A00] text-[#FF7A00] shadow-[0_0_15px_rgba(255,122,0,0.5)] ring-1 ring-[#FF7A00]/50" 
                        : (isLeader || (typeof rankConfig.icon === 'string' && rankConfig.icon.startsWith('/')))
                          ? "border-none bg-transparent shadow-none" 
                          : cn(
                              "rounded-2xl border",
                              memberRank === 'general' ? "bg-amber-500/10 border-amber-500/40 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.2)]" :
                              memberRank === 'major' ? "bg-cyan-500/10 border-cyan-500/40 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]" :
                              memberRank === 'lieutenant' ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.2)]" :
                              "bg-white/5 border-white/10 text-white/70"
                            )
                    )}>
                      {member.isFocusing ? (
                        <Flame className="w-6 h-6 text-[#FF7A00] fill-current animate-pulse drop-shadow-[0_0_8px_rgba(255,122,0,0.8)]" />
                      ) : (
                        renderRankIcon(
                          rankConfig.icon, 
                          (isLeader || (typeof rankConfig.icon === 'string' && rankConfig.icon.startsWith('/')))
                            ? "w-full h-full object-contain drop-shadow-[0_0_12px_rgba(255,215,0,0.5)] scale-110" 
                            : "text-base"
                        )
                      )}
                      {member.isFocusing && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FF7A00] border border-black absolute -top-1 -right-1 animate-ping" />
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn(
                          "text-sm font-bold transition-colors",
                          member.isFocusing ? "text-[#FF7A00]" : "text-white"
                        )}>
                          {member.fullName}
                        </span>
                        
                        {/* Military Rank Badge */}
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider font-mono flex items-center gap-1 border",
                          rankConfig.badgeClass
                        )}>
                          <span>{renderRankIcon(rankConfig.icon, "w-3.5 h-3.5 object-contain inline-block")}</span>
                          <span>{rankConfig.label}</span>
                        </span>

                        {member.isFocusing && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FF7A00]/20 border border-[#FF7A00]/40 text-[#FF7A00] text-[9px] font-bold uppercase font-mono animate-pulse flex items-center gap-1 shadow-[0_0_10px_rgba(255,122,0,0.3)]">
                            <Flame className="w-3 h-3 fill-current" />
                            Studying in Focus
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-white/40 mt-1 flex items-center gap-2 font-mono flex-wrap">
                        <span className="text-white/70 font-sans">Task: {member.currentSubject}</span>
                        <span>•</span>
                        <span className="text-orange-400">{member.streak}d Streak</span>
                        <span>•</span>
                        <span className="text-[#39FF14]">Lv.{member.level}</span>
                        <span>•</span>
                        <span className="text-white/40 text-[10px]">{rankConfig.desc}</span>
                      </p>
                    </div>
                  </div>

                  {/* Contribution Stats & Management Power Tools */}
                  <div className="flex items-center justify-between md:justify-end gap-4 w-full md:w-auto border-t md:border-t-0 pt-3 md:pt-0 border-white/5 flex-wrap">
                    <div className="text-left md:text-right">
                      <span className="text-[10px] uppercase font-bold text-white/40 block">Today's Focus</span>
                      <span className={cn(
                        "text-base font-bold font-mono block",
                        member.isFocusing ? "text-[#FF8C00]" :
                        member.focusSecondsToday > 0 ? "text-[#39FF14]" : "text-white/40"
                      )}>
                        {formatTimer(member.focusSecondsToday, true)}
                      </span>
                    </div>

                    {/* Commander Authority Power Tools */}
                    {isMeLeader && !member.isCurrentUser && !isLeader && (
                      <div className="flex items-center gap-2 relative">
                        {/* Assign Military Rank Popover Menu */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenRankMenuId(openRankMenuId === member.id ? null : member.id);
                            }}
                            className={cn(
                              "px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all border cursor-pointer",
                              memberRank === 'general' ? "bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border-amber-500/30 shadow-[0_0_12px_rgba(245,158,11,0.2)]" :
                              memberRank === 'major' ? "bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-400 border-cyan-500/30 shadow-[0_0_12px_rgba(6,182,212,0.2)]" :
                              memberRank === 'lieutenant' ? "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.2)]" :
                              "bg-white/5 hover:bg-white/10 text-white/70 border-white/10"
                            )}
                            title="Commander Authority: Assign Military Rank"
                          >
                            <span>{renderRankIcon(rankConfig.icon, "w-3.5 h-3.5 object-contain inline-block")}</span>
                            <span className="text-[10px]">Rank: {rankConfig.label}</span>
                            <ChevronDown className={cn("w-3 h-3 transition-transform duration-200", openRankMenuId === member.id && "rotate-180")} />
                          </button>

                          {/* Rank Selection Dropdown Popover */}
                          {openRankMenuId === member.id && (
                            <>
                              <div 
                                className="fixed inset-0 z-40 bg-transparent cursor-default" 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenRankMenuId(null);
                                }} 
                              />
                              <div 
                                className="absolute right-0 top-full mt-2 w-64 p-2 rounded-2xl bg-[#0d0d0d] border border-white/15 shadow-[0_12px_45px_rgba(0,0,0,0.95)] z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 space-y-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                              <div className="px-2.5 py-1.5 border-b border-white/5 mb-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-white/40 block">Assign Military Rank</span>
                                <span className="text-[9px] text-[#FFD700] font-mono block">General &gt; Major &gt; Lieutenant</span>
                              </div>

                              {ASSIGNABLE_RANKS.map((r) => {
                                const isCurrentRank = memberRank === r.id;
                                return (
                                  <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => handleAssignRank(member.id, r.id)}
                                    className={cn(
                                      "w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between transition-all group cursor-pointer",
                                      isCurrentRank 
                                        ? "bg-white/10 border border-white/20 text-white" 
                                        : "hover:bg-white/5 text-white/70 hover:text-white"
                                    )}
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <span className="text-base shrink-0">{r.icon}</span>
                                      <div>
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-xs font-bold">{r.label}</span>
                                          {isCurrentRank && (
                                            <span className="text-[9px] font-mono text-[#39FF14] bg-[#39FF14]/10 px-1 rounded border border-[#39FF14]/20">Active</span>
                                          )}
                                        </div>
                                        <span className="text-[10px] text-white/40 block leading-tight">{r.desc}</span>
                                      </div>
                                    </div>
                                    {isCurrentRank && <Check className="w-3.5 h-3.5 text-[#39FF14] shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                        </div>

                        {/* Kick Member Button */}
                        <button
                          onClick={() => setMemberToKick(member)}
                          className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer"
                          title="Kick from Guild"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span className="text-[10px]">Kick</span>
                        </button>
                      </div>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>

          {/* Danger Zone: Permanent Guild Disband / Delete (Guild Leader Authority Only) */}
          {isMeLeader && (
            <GlassCard className="p-6 border-red-500/30 bg-red-500/[0.03] space-y-4 mt-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(239,68,68,0.2)]">
                    <Trash2 className="w-5 h-5 text-red-400" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>Disband & Delete Guild</span>
                      <span className="text-[10px] font-mono font-bold bg-red-500/20 text-red-400 px-2 py-0.5 rounded border border-red-500/30 uppercase">
                        Danger Zone
                      </span>
                    </h4>
                    <p className="text-xs text-white/50 mt-1 max-w-xl">
                      Permanently delete <span className="text-white font-bold">[{guild.tag}] {guild.name}</span>. All members will be automatically released from the guild, all desks and chat history will be wiped from Firebase, and the guild will disappear for all users.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsConfirmingDeleteGuild(true)}
                  className="px-4 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500 border border-red-500/40 text-red-400 hover:text-white text-xs font-bold uppercase tracking-wider transition-all shrink-0 flex items-center gap-2 shadow-[0_0_15px_rgba(239,68,68,0.2)] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Guild</span>
                </button>
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {/* Disband / Delete Guild Confirmation Modal */}
      <AnimatePresence>
        {isConfirmingDeleteGuild && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-md bg-[#0d0d0d] border border-red-500/40 rounded-3xl p-6 space-y-5 shadow-[0_0_60px_rgba(239,68,68,0.3)] relative overflow-hidden"
            >
              <button
                disabled={isDeletingGuild}
                onClick={() => setIsConfirmingDeleteGuild(false)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center shadow-[0_0_25px_rgba(239,68,68,0.3)] shrink-0">
                  <Trash2 className="w-6 h-6 text-red-500 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white tracking-tight">Permanently Delete Guild?</h3>
                  <span className="text-[11px] text-red-400 font-mono uppercase tracking-wider font-semibold block mt-0.5">
                    Irreversible Leader Action
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-white/80 leading-relaxed">
                Are you sure you want to delete <span className="text-white font-bold font-mono">[{guild.tag}] {guild.name}</span>?
                <ul className="list-disc list-inside mt-2 space-y-1 text-white/70 text-[11px]">
                  <li>All <span className="text-white font-semibold">{desks.length} member desks</span> will be removed immediately.</li>
                  <li>All guild members will automatically leave this guild.</li>
                  <li>The guild will be deleted from Firebase Firestore in real-time.</li>
                </ul>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={isDeletingGuild}
                  onClick={() => setIsConfirmingDeleteGuild(false)}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-colors border border-white/10 disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingGuild}
                  onClick={handleDeleteGuild}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(239,68,68,0.4)] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isDeletingGuild ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>Yes, Delete Guild</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Expel / Kick Member Confirmation Modal */}
      <AnimatePresence>
        {memberToKick && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-md bg-[#0d0d0d] border border-red-500/30 rounded-3xl p-6 space-y-5 shadow-[0_0_50px_rgba(239,68,68,0.2)] relative overflow-hidden"
            >
              <button
                onClick={() => setMemberToKick(null)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center shadow-[0_0_20px_rgba(239,68,68,0.2)] shrink-0">
                  <UserX className="w-6 h-6 text-red-400 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white tracking-tight">Expel Warrior from Guild?</h3>
                  <span className="text-[11px] text-red-400/80 font-mono uppercase tracking-wider font-semibold">
                    Commander Disciplinary Action
                  </span>
                </div>
              </div>

              <p className="text-xs text-white/70 leading-relaxed font-sans">
                You are about to kick <span className="text-white font-bold">{memberToKick.fullName}</span> from <span className="text-white font-semibold">[{guild.tag}] {guild.name}</span>. Their study desk will be removed from the virtual room.
              </p>

              <div>
                <label className="text-[10px] uppercase font-bold text-white/60 block mb-1.5 tracking-wider">
                  Reason for Removal
                </label>
                <div className="relative group">
                  <select
                    value={kickReason}
                    onChange={(e) => setKickReason(e.target.value)}
                    className="w-full pl-3.5 pr-9 py-2 rounded-xl bg-[#121212] border border-white/20 hover:border-red-500/50 focus:border-red-500 text-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-red-500/30 transition-all appearance-none cursor-pointer shadow-sm shadow-black/50"
                  >
                    <option value="Underperforming / 0 Focus Today" className="bg-[#141414] text-white py-1">Underperforming / 0 Net Focus Logged</option>
                    <option value="Inactive for Multiple Days" className="bg-[#141414] text-white py-1">Inactive / Missing Focus Sprints</option>
                    <option value="Squad Quota Rebalancing" className="bg-[#141414] text-white py-1">Squad Capacity Rebalancing</option>
                    <option value="Violated Study Room Code" className="bg-[#141414] text-white py-1">Disruptive on Cheer Wall</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-white/50 group-hover:text-red-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 transition-colors" />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setMemberToKick(null)}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-colors border border-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleKickMember(memberToKick)}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(239,68,68,0.3)] flex items-center justify-center gap-1.5"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>Confirm Kick</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Member Desk Modal on click */}
      <AnimatePresence>
        {selectedDesk && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-[#0d0d0d] border border-white/10 rounded-3xl p-6 space-y-6 shadow-2xl relative"
            >
              <button
                onClick={() => setSelectedDesk(null)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-16 h-16 rounded-2xl flex items-center justify-center border transition-all duration-300 relative",
                  selectedDesk.isFocusing 
                    ? "bg-[#FF7A00]/20 border-[#FF7A00] text-[#FF7A00] shadow-[0_0_25px_rgba(255,122,0,0.5)] ring-2 ring-[#FF7A00]/50" 
                    : "bg-white/5 border-white/10 text-white/60"
                )}>
                  {selectedDesk.isFocusing ? (
                    <img 
                      src="/assets/aistudio/Monochrome_Study_Desk_Icon__1_-removebg-preview__1__e785f805.svg" 
                      alt="Active Study Desk" 
                      className="w-14 h-14 object-contain filter drop-shadow-[0_0_12px_rgba(255,122,0,0.95)] select-none pointer-events-none" 
                    />
                  ) : (
                    <img 
                      src="/assets/aistudio/01-01-Sleeping_Student_at_Unlit_Desk-removebg-preview_95b34a17.svg" 
                      alt="Resting Desk"
                      className="w-14 h-14 object-contain opacity-85 select-none pointer-events-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
                    />
                  )}
                  {selectedDesk.isFocusing && (
                    <span className="w-3 h-3 rounded-full bg-[#FF7A00] border border-black absolute -top-1 -right-1 animate-ping" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className={cn(
                      "text-lg font-bold transition-colors",
                      selectedDesk.isFocusing ? "text-[#FF7A00] drop-shadow-[0_0_6px_rgba(255,122,0,0.6)]" : "text-white"
                    )}>
                      {selectedDesk.fullName}
                    </h3>
                    {(() => {
                      const deskRank = normalizeGuildRole(selectedDesk.role, isDeskLeader(selectedDesk));
                      const rConfig = GUILD_RANKS[deskRank];
                      return (
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider font-mono flex items-center gap-1 border",
                          rConfig.badgeClass
                        )}>
                          <span>{renderRankIcon(rConfig.icon, "w-3.5 h-3.5 object-contain inline-block")}</span>
                          <span>{rConfig.label}</span>
                        </span>
                      );
                    })()}
                    {selectedDesk.isFocusing && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FF7A00]/20 border border-[#FF7A00]/40 text-[#FF7A00] text-[9px] font-bold uppercase font-mono animate-pulse flex items-center gap-1 shadow-[0_0_12px_rgba(255,122,0,0.3)]">
                        <Flame className="w-3 h-3 fill-current" />
                        Focusing Now
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#39FF14] font-medium mt-0.5">Studying: {selectedDesk.currentSubject}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/5">
                  <span className="text-[10px] uppercase font-bold text-white/40 block">Today's Focus</span>
                  <span className="text-base font-bold text-white font-mono">
                    {formatTimer(selectedDesk.focusSecondsToday, true)}
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-white/5 border border-white/5">
                  <span className="text-[10px] uppercase font-bold text-white/40 block">Current Session</span>
                  <span className="text-base font-bold text-[#FF8C00] font-mono">
                    {selectedDesk.isFocusing ? formatTimer(selectedDesk.currentSessionSeconds) : "Resting"}
                  </span>
                </div>
              </div>

              {/* Guild Management Authority Segment */}
              {(() => {
                const deskRank = normalizeGuildRole(selectedDesk.role, isDeskLeader(selectedDesk));
                const hasManagement = deskRank === 'commander' || deskRank === 'general' || deskRank === 'major' || deskRank === 'lieutenant';
                if (!hasManagement) return null;
                const rConfig = GUILD_RANKS[deskRank];

                return (
                  <div className="p-3.5 rounded-2xl bg-[#FFD700]/[0.03] border border-[#FFD700]/25 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Crown className="w-4 h-4 text-[#FFD700]" />
                        <span className="text-[11px] font-bold text-[#FFD700] uppercase tracking-wider">Guild Management</span>
                      </div>
                      <span className={cn("px-2 py-0.5 rounded-full text-[9px] font-bold uppercase font-mono border flex items-center gap-1", rConfig.badgeClass)}>
                        <span>{renderRankIcon(rConfig.icon, "w-3 h-3 object-contain inline-block")}</span>
                        <span>{rConfig.label}</span>
                      </span>
                    </div>
                    <div className="text-xs text-white/70 flex items-center justify-between">
                      <span className="text-[11px] text-white/50">{rConfig.desc}</span>
                      <span className="text-[10px] text-[#39FF14] font-mono font-bold">Active Authority</span>
                    </div>
                    {(selectedDesk.isCurrentUser || isMeLeader || canAccessManagement) && (
                      <button
                        onClick={() => {
                          setSelectedDesk(null);
                          setActiveTab("Management");
                        }}
                        className="w-full mt-1 py-2 rounded-xl bg-[#FFD700] hover:bg-[#ffe033] text-black text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(255,215,0,0.25)] cursor-pointer"
                      >
                        <Crown className="w-3.5 h-3.5 fill-black" />
                        <span>Go to Guild Management HQ</span>
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Cheering Actions */}
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-white/40 block">Send Instant Cheer</span>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { emoji: "🔥", label: "Fire" },
                    { emoji: "⚡", label: "Energy" },
                    { emoji: "🧠", label: "Brain" },
                    { emoji: "☕", label: "Coffee" }
                  ].map((cheer) => (
                    <button
                      key={cheer.label}
                      onClick={() => {
                        handleSendCheer(selectedDesk.id, cheer.emoji);
                        setSelectedDesk(null);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-center transition-all hover:scale-105"
                    >
                      <span className="text-xl block">{cheer.emoji}</span>
                      <span className="text-[9px] font-bold text-white/50 block mt-1">{cheer.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => setSelectedDesk(null)}
                  className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-colors border border-white/10 cursor-pointer"
                >
                  Close Desk
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Leave Guild Confirmation Warning Modal */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {isConfirmingLeaveGuild && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
              onClick={() => !isLeavingGuild && setIsConfirmingLeaveGuild(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="w-full max-w-md bg-[#0d0d0d] border border-red-500/35 rounded-3xl p-6 space-y-5 shadow-[0_0_50px_rgba(239,68,68,0.2)] relative"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  disabled={isLeavingGuild}
                  onClick={() => setIsConfirmingLeaveGuild(false)}
                  className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center shadow-[0_0_20px_rgba(239,68,68,0.2)] shrink-0">
                    <AlertTriangle className="w-6 h-6 text-red-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white tracking-tight">Leave Guild?</h3>
                    <span className="text-[11px] text-red-400/80 font-mono uppercase tracking-wider font-semibold">
                      Membership Warning
                    </span>
                  </div>
                </div>

                {isMeLeader ? (
                  <p className="text-xs text-white/70 leading-relaxed font-sans">
                    You are the Commander of <span className="text-white font-bold">[{guild.tag}] {guild.name}</span>. Leaders cannot leave directly without disbanding the guild from Management HQ.
                  </p>
                ) : (
                  <div className="space-y-2.5 text-xs text-white/70 leading-relaxed font-sans">
                    <p>
                      Are you sure you want to leave <span className="text-white font-bold">[{guild.tag}] {guild.name}</span>?
                    </p>
                    <div className="p-3.5 rounded-2xl bg-black/40 border border-white/5 space-y-2 text-[11px] text-white/60">
                      <div className="flex items-start gap-2.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                        <span>Your study desk will be removed from this guild room immediately.</span>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                        <span>You will lose your guild rank, perks, and Cheer Wall access until you rejoin.</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={isLeavingGuild}
                    onClick={() => setIsConfirmingLeaveGuild(false)}
                    className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-colors border border-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    Stay
                  </button>
                  {isMeLeader ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsConfirmingLeaveGuild(false);
                        setActiveTab("Management");
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(245,158,11,0.3)] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>Open Management</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isLeavingGuild}
                      onClick={handleConfirmLeaveGuild}
                      className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(239,68,68,0.3)] flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {isLeavingGuild ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Leaving...</span>
                        </>
                      ) : (
                        <>
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Leave Guild</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Floating Bottom-Center Notification Toast */}
      {typeof document !== "undefined" && actionNotice && createPortal(
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[99999] pointer-events-none animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="p-3.5 px-5 rounded-2xl bg-[#0a0a0a]/95 border border-[#FFD700]/40 text-white text-xs font-semibold flex items-center gap-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.9)] backdrop-blur-xl">
            <CheckCircle2 className="w-4 h-4 text-[#39FF14] shrink-0" />
            <span>{actionNotice}</span>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
