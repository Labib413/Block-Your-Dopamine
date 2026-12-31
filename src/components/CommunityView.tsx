import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Users, 
  Trophy, 
  Flame, 
  ShieldCheck, 
  Zap, 
  Sparkles, 
  Radio, 
  MessageSquare, 
  Send, 
  Heart, 
  Share2, 
  Crown, 
  Medal, 
  Search, 
  Filter, 
  ArrowLeft,
  ChevronRight, 
  ChevronDown,
  Lock, 
  CheckCircle2, 
  Clock, 
  Plus,
  FlameKindling,
  Target,
  Award,
  Shield,
  BookOpen,
  X,
  Database,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Dices,
  RefreshCw,
  LayoutGrid,
  List,
  GraduationCap,
  Calendar,
  Layers
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useApp } from "../context/AppContext";
import { GlassCard } from "./GlassCard";
import { cn } from "@/src/lib/utils";
import { BADGES } from "../constants";
import { db, doc, onSnapshot } from "../firebase";
import { TheSparkIcon } from "./icons/TheSparkIcon";
import { GuildStudyRoom, GUILD_RANKS, normalizeGuildRole, renderRankIcon } from "./GuildStudyRoom";
import { GuildEmblemBadge } from "./GuildEmblemBadge";
import {
  CommunityMember,
  CommunityPost,
  DetoxChallenge,
  Guild,
  GuildEmblem,
  INITIAL_GUILDS,
  INITIAL_MEMBERS,
  INITIAL_CHALLENGES,
  INITIAL_POSTS,
  fetchPostsFromFirebase,
  subscribeToCommunityPosts,
  createPostInFirebase,
  updatePostReactionsInFirebase,
  fetchChallengesFromFirebase,
  subscribeToCommunityChallenges,
  updateChallengeParticipationInFirebase,
  fetchGuildsFromFirebase,
  subscribeToGuilds,
  createGuildInFirebase,
  updateGuildMembershipInFirebase,
  joinGuildInFirebase,
  leaveGuildInFirebase,
  fetchMembersFromFirebase,
  subscribeToCommunityMembers,
  syncMemberPresenceToFirebase,
  compareCommunityMembers,
  searchUserByUidInFirebase,
  deleteGuildInFirebase,
  generateGuildEmblem,
  EMBLEM_PALETTES
} from "../services/communityService";

export function CommunityView({ onBack, onNavigate }: { onBack?: () => void; onNavigate?: (view: string) => void }) {
  const { user, profile, streak, level, xp, totalNetFocusTime, detoxPercent, equippedBadges, isFocusing } = useApp();
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState<"Leaderboard" | "Live Pods" | "Feed" | "Challenges" | "Guild">("Leaderboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [leaderboardFilter, setLeaderboardFilter] = useState<"All Time" | "Weekly" | "Today">("All Time");

  const [guildFilter, setGuildFilter] = useState<string>("All");
  const [guildSearch, setGuildSearch] = useState<string>("");
  const [guildViewMode, setGuildViewMode] = useState<"grid" | "list">(() => {
    try {
      const saved = localStorage.getItem("byd_guild_view_mode");
      if (saved === "grid" || saved === "list") return saved;
    } catch {}
    return "list";
  });
  const [selectedGuildRoomId, setSelectedGuildRoomId] = useState<string | null>(null);
  const [selectedGuildRoomTab, setSelectedGuildRoomTab] = useState<"Room" | "Leaderboard" | "CheerWall" | "Management">("Room");
  const [isCreateGuildOpen, setIsCreateGuildOpen] = useState(false);
  const [newGuildName, setNewGuildName] = useState("");
  const [newGuildTag, setNewGuildTag] = useState("");
  const [newGuildDesc, setNewGuildDesc] = useState("");
  const [newGuildCategory, setNewGuildCategory] = useState<Guild["category"]>("Engineering");
  const [newGuildMinLevel, setNewGuildMinLevel] = useState<number>(1);
  const [customEmblem, setCustomEmblem] = useState<GuildEmblem | null>(null);

  // Dynamic Live Clan Logo Preview
  const previewEmblem = useMemo(() => {
    return customEmblem || generateGuildEmblem(newGuildName || "Titan Squad", newGuildCategory, newGuildTag || "WAR");
  }, [customEmblem, newGuildName, newGuildCategory, newGuildTag]);

  const handleRollRandomEmblem = () => {
    const icons: GuildEmblem["icon"][] = ["dragon", "swords", "shield", "crown", "phoenix", "flame", "atom", "caduceus", "skull", "wolf", "lightning"];
    const randomIcon = icons[Math.floor(Math.random() * icons.length)];
    const randomPalette = EMBLEM_PALETTES[Math.floor(Math.random() * EMBLEM_PALETTES.length)];
    const shapes: GuildEmblem["shape"][] = ["rounded"];
    const randomShape = shapes[0];
    
    setCustomEmblem({
      icon: randomIcon,
      bgGradient: randomPalette.bgGradient,
      glowColor: randomPalette.glowColor,
      borderColor: randomPalette.borderColor,
      shape: randomShape
    });
  };

  const [pendingGuildSwitch, setPendingGuildSwitch] = useState<{
    currentGuild: Guild;
    targetGuild: Guild;
    autoEnter?: boolean;
  } | null>(null);

  const [levelRestrictionModal, setLevelRestrictionModal] = useState<{
    guildName: string;
    guildTag: string;
    requiredLevel: number;
    currentLevel: number;
  } | null>(null);

  const [newPostContent, setNewPostContent] = useState("");
  const [selectedMember, setSelectedMember] = useState<CommunityMember | null>(null);
  const [liveSelectedMember, setLiveSelectedMember] = useState<CommunityMember | null>(null);

  // Real-time Firestore sync for selected leaderboard profile
  useEffect(() => {
    if (!selectedMember?.id && !selectedMember?.username) {
      setLiveSelectedMember(null);
      return;
    }

    const memberDocId = selectedMember.id || `user_${selectedMember.username}`;

    const unsub = onSnapshot(doc(db, "community_members", memberDocId), async (snap) => {
      if (snap.exists()) {
        const d = snap.data() as any;
        const liveBadges = Array.isArray(d.equipped_badges) 
          ? d.equipped_badges.filter(Boolean) 
          : Array.isArray(d.equippedBadges)
          ? d.equippedBadges.filter(Boolean)
          : Array.isArray(d.badges) 
          ? d.badges.filter(Boolean) 
          : [];

        setLiveSelectedMember(prev => ({
          ...(prev || selectedMember),
          ...d,
          badges: liveBadges
        }));
      } else {
        // Fallback: search by uniqueId or username in Firestore
        try {
          const lookedUp = await searchUserByUidInFirebase(selectedMember.uniqueId || selectedMember.id || selectedMember.username);
          if (lookedUp) {
            setLiveSelectedMember(lookedUp);
          }
        } catch {}
      }
    }, (err) => {
      console.warn("[Community] live member snapshot error:", err);
    });

    return () => unsub();
  }, [selectedMember?.id, selectedMember?.username, selectedMember?.uniqueId]);

  // 1. TanStack Query for Community Posts (Feed)
  const { data: posts = INITIAL_POSTS, isLoading: isPostsLoading } = useQuery<CommunityPost[]>({
    queryKey: ['community', 'posts'],
    queryFn: fetchPostsFromFirebase,
    initialData: INITIAL_POSTS,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  // 2. TanStack Query for Challenges
  const { data: challenges = INITIAL_CHALLENGES } = useQuery<DetoxChallenge[]>({
    queryKey: ['community', 'challenges'],
    queryFn: fetchChallengesFromFirebase,
    initialData: INITIAL_CHALLENGES,
    staleTime: 1000 * 60 * 5,
  });

  // 3. TanStack Query for Guilds
  const { data: guilds = INITIAL_GUILDS } = useQuery<Guild[]>({
    queryKey: ['community', 'guilds'],
    queryFn: fetchGuildsFromFirebase,
    initialData: INITIAL_GUILDS,
    staleTime: 1000 * 60 * 5,
  });

  // 4. TanStack Query for Community Members (Leaderboard)
  const { data: firestoreMembers = INITIAL_MEMBERS } = useQuery<CommunityMember[]>({
    queryKey: ['community', 'members'],
    queryFn: fetchMembersFromFirebase,
    initialData: INITIAL_MEMBERS,
    staleTime: 1000 * 60 * 2,
  });

  // Real-time Firestore subscriptions to keep TanStack Query cache in sync
  useEffect(() => {
    const unsubPosts = subscribeToCommunityPosts((freshPosts) => {
      queryClient.setQueryData(['community', 'posts'], freshPosts);
    });

    const unsubChallenges = subscribeToCommunityChallenges((freshChallenges) => {
      queryClient.setQueryData(['community', 'challenges'], freshChallenges);
    });

    const unsubGuilds = subscribeToGuilds((freshGuilds) => {
      queryClient.setQueryData(['community', 'guilds'], freshGuilds);
    });

    const unsubMembers = subscribeToCommunityMembers((freshMembers) => {
      queryClient.setQueryData(['community', 'members'], freshMembers);
    });

    return () => {
      unsubPosts();
      unsubChallenges();
      unsubGuilds();
      unsubMembers();
    };
  }, [queryClient]);

  const currentUsername = profile?.username || user?.user_metadata?.username || user?.email?.split("@")[0] || "you";
  const currentFullName = profile?.fullName || user?.user_metadata?.full_name || "Tasnem Hossen";

  // Build current user entry in leaderboard
  const myNetMinutes = Math.floor((totalNetFocusTime || 0) / 60);
  const myMemberEntry: CommunityMember = useMemo(() => ({
    id: user?.id || `user_${currentUsername}`,
    uniqueId: (user as any)?.uniqueId || (profile as any)?.uniqueId || user?.id || `BYD-${currentUsername.toUpperCase()}`,
    username: currentUsername,
    fullName: currentFullName,
    avatarUrl: profile?.avatarUrl || "",
    level: level || 1,
    xp: xp || 0,
    streak: streak || 3,
    netFocusMinutes: myNetMinutes || 480,
    detoxScore: detoxPercent || 92,
    status: isFocusing ? "focusing" : "idle",
    currentTask: isFocusing ? "Deep Focus Session in Progress" : "",
    badges: (equippedBadges && equippedBadges.filter(Boolean).length > 0 ? (equippedBadges.filter(Boolean) as string[]) : []),
    institution: profile?.institution || "",
    class: profile?.class || (profile as any)?.classGroup || "",
    subject: profile?.subjectGroup || (profile as any)?.subject || "",
    year: profile?.year || ""
  }), [user, currentUsername, currentFullName, profile, level, xp, streak, myNetMinutes, detoxPercent, isFocusing, equippedBadges]);

  // Sync current user presence and live focus status to Firestore
  const lastSyncedRef = useRef<string>("");
  useEffect(() => {
    // Only sync real signed-in users (not default guest placeholders)
    if (!user?.id || currentUsername === "you") return;
    const serialized = JSON.stringify({
      id: myMemberEntry.id,
      uniqueId: myMemberEntry.uniqueId,
      xp: myMemberEntry.xp,
      level: myMemberEntry.level,
      streak: myMemberEntry.streak,
      netFocusMinutes: myMemberEntry.netFocusMinutes,
      detoxScore: myMemberEntry.detoxScore,
      status: myMemberEntry.status,
      badges: myMemberEntry.badges,
      isFocusing
    });
    if (lastSyncedRef.current !== serialized) {
      lastSyncedRef.current = serialized;
      syncMemberPresenceToFirebase(myMemberEntry).catch(err => {
        console.warn("[Community] Could not sync user presence:", err);
      });
    }
  }, [myMemberEntry, isFocusing, user?.id, currentUsername]);

  // Real-time searched user doc when searching by UID
  const [searchedUserDoc, setSearchedUserDoc] = useState<CommunityMember | null>(null);
  const [isSearchingUid, setIsSearchingUid] = useState(false);

  // Combine and sort leaderboard members with 100% deterministic ranking
  const allMembers = useMemo(() => {
    const memberMap = new Map<string, CommunityMember>();

    // 1. Populate all real Firestore members
    for (const m of firestoreMembers) {
      if (m.id === "user_you" || m.username === "you") continue;
      const key = m.id || m.username;
      if (key) {
        memberMap.set(key, m);
      }
    }

    // 2. If user is authenticated, reflect their current session in the map without duplicates
    if (user?.id && currentUsername !== "you") {
      const myKey = user.id;
      const existing = memberMap.get(myKey) || memberMap.get(currentUsername) || memberMap.get(`user_${currentUsername}`);
      const merged: CommunityMember = {
        ...existing,
        ...myMemberEntry,
        id: myKey,
        uniqueId: myMemberEntry.uniqueId || existing?.uniqueId || myKey,
        xp: Math.max(existing?.xp || 0, myMemberEntry.xp || 0),
        netFocusMinutes: Math.max(existing?.netFocusMinutes || 0, myMemberEntry.netFocusMinutes || 0),
        streak: Math.max(existing?.streak || 0, myMemberEntry.streak || 0),
      };
      memberMap.set(myKey, merged);
      if (memberMap.has(currentUsername) && currentUsername !== myKey) {
        memberMap.delete(currentUsername);
      }
      if (memberMap.has(`user_${currentUsername}`) && `user_${currentUsername}` !== myKey) {
        memberMap.delete(`user_${currentUsername}`);
      }
    }

    // 3. Sort deterministically using compareCommunityMembers so all clients display identical ranks
    const list = Array.from(memberMap.values()).filter(Boolean);
    list.sort(compareCommunityMembers);
    return list.map((m, idx) => ({ ...m, rank: idx + 1 }));
  }, [firestoreMembers, myMemberEntry, currentUsername, user?.id]);

  // Debounced search for direct Firestore UID / uniqueId lookup
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q || q.length < 2) {
      setSearchedUserDoc(null);
      setIsSearchingUid(false);
      return;
    }

    const timer = setTimeout(async () => {
      // Check if already in active client list
      const qLower = q.toLowerCase();
      const alreadyInList = allMembers.some(m => {
        const idLower = (m?.id || "").toLowerCase();
        const uniqueLower = (m?.uniqueId || "").toLowerCase();
        const unameLower = (m?.username || "").toLowerCase();
        const nameLower = (m?.fullName || "").toLowerCase();
        return idLower === qLower || uniqueLower === qLower || unameLower === qLower || nameLower.includes(qLower);
      });

      if (!alreadyInList) {
        setIsSearchingUid(true);
        try {
          const res = await searchUserByUidInFirebase(q);
          if (res) {
            setSearchedUserDoc(res);
          } else {
            setSearchedUserDoc(null);
          }
        } catch {
          setSearchedUserDoc(null);
        } finally {
          setIsSearchingUid(false);
        }
      } else {
        setSearchedUserDoc(null);
        setIsSearchingUid(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, allMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    
    let baseList = allMembers;
    if (searchedUserDoc && !allMembers.some(m => m.id === searchedUserDoc.id)) {
      baseList = [{ ...searchedUserDoc, rank: 1 }, ...allMembers];
    }

    if (!q) return baseList;

    return baseList.filter(m => {
      if (!m) return false;
      const matchName = (m.fullName || "").toLowerCase().includes(q);
      const matchUsername = (m.username || "").toLowerCase().includes(q);
      const matchInstitution = (m.institution || "").toLowerCase().includes(q);
      const matchId = (m.id || "").toLowerCase().includes(q);
      const matchUniqueId = (m.uniqueId || (m as any).unique_id || "").toLowerCase().includes(q);
      const matchUserId = ((m as any).userId || "").toLowerCase().includes(q);
      const matchUid = ((m as any).uid || "").toLowerCase().includes(q);

      return matchName || matchUsername || matchInstitution || matchId || matchUniqueId || matchUserId || matchUid;
    });
  }, [allMembers, searchQuery, searchedUserDoc]);

  const livePods = useMemo(() => {
    return allMembers.filter(m => m.status === "focusing");
  }, [allMembers]);

  // --- TanStack Mutations with Optimistic Updates ---

  // 1. Create Post Mutation
  const createPostMutation = useMutation({
    mutationFn: createPostInFirebase,
    onMutate: async (newPostPayload) => {
      await queryClient.cancelQueries({ queryKey: ['community', 'posts'] });
      const prevPosts = queryClient.getQueryData<CommunityPost[]>(['community', 'posts']) || [];
      const optimisticPost: CommunityPost = {
        ...newPostPayload,
        id: newPostPayload.id || `post_${Date.now()}`
      };
      queryClient.setQueryData<CommunityPost[]>(['community', 'posts'], [optimisticPost, ...prevPosts]);
      return { prevPosts };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevPosts) {
        queryClient.setQueryData(['community', 'posts'], context.prevPosts);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['community', 'posts'] });
    }
  });

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostContent.trim()) return;

    createPostMutation.mutate({
      userId: user?.id || `user_${currentUsername}`,
      username: currentUsername,
      fullName: currentFullName,
      avatarUrl: profile?.avatarUrl || "",
      timestamp: "Just now",
      type: "reflection",
      content: newPostContent.trim(),
      ...(streak > 0 ? {
        statsHighlight: {
          label: "Streak",
          value: `${streak} Days`
        }
      } : {}),
      reactions: { fire: 1, boost: 0, shield: 0, diamond: 0 },
      userReactions: ["fire"]
    });

    setNewPostContent("");
  };

  // 2. Toggle Reaction Mutation
  const toggleReactionMutation = useMutation({
    mutationFn: ({ postId, reactions, userReactions, post }: { postId: string; reactions: CommunityPost["reactions"]; userReactions: string[]; post?: Partial<CommunityPost> }) =>
      updatePostReactionsInFirebase(postId, reactions, userReactions, post),
    onMutate: async ({ postId, reactions, userReactions }) => {
      await queryClient.cancelQueries({ queryKey: ['community', 'posts'] });
      const prevPosts = queryClient.getQueryData<CommunityPost[]>(['community', 'posts']) || [];
      queryClient.setQueryData<CommunityPost[]>(['community', 'posts'], prev => 
        (prev || []).map(p => p.id === postId ? { ...p, reactions, userReactions } : p)
      );
      return { prevPosts };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevPosts) {
        queryClient.setQueryData(['community', 'posts'], context.prevPosts);
      }
    }
  });

  const handleToggleReaction = (postId: string, reactionKey: "fire" | "boost" | "shield" | "diamond") => {
    const post = posts.find(p => p.id === postId);
    if (!post) return;

    const userReactions = post.userReactions || [];
    const hasReacted = userReactions.includes(reactionKey);
    
    const newReactions = { ...post.reactions };
    let newUserReactions = [...userReactions];

    if (hasReacted) {
      newReactions[reactionKey] = Math.max(0, newReactions[reactionKey] - 1);
      newUserReactions = newUserReactions.filter(r => r !== reactionKey);
    } else {
      newReactions[reactionKey] = (newReactions[reactionKey] || 0) + 1;
      newUserReactions.push(reactionKey);
    }

    toggleReactionMutation.mutate({
      postId,
      reactions: newReactions,
      userReactions: newUserReactions,
      post
    });
  };

  // 3. Toggle Challenge Mutation
  const toggleChallengeMutation = useMutation({
    mutationFn: ({ challengeId, joined, participantsCount, challenge }: { challengeId: string; joined: boolean; participantsCount: number; challenge?: Partial<DetoxChallenge> }) =>
      updateChallengeParticipationInFirebase(challengeId, joined, participantsCount, challenge),
    onMutate: async ({ challengeId, joined, participantsCount }) => {
      await queryClient.cancelQueries({ queryKey: ['community', 'challenges'] });
      const prevChallenges = queryClient.getQueryData<DetoxChallenge[]>(['community', 'challenges']) || [];
      queryClient.setQueryData<DetoxChallenge[]>(['community', 'challenges'], prev =>
        (prev || []).map(c => c.id === challengeId ? { ...c, joined, participantsCount } : c)
      );
      return { prevChallenges };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevChallenges) {
        queryClient.setQueryData(['community', 'challenges'], context.prevChallenges);
      }
    }
  });

  const handleToggleChallenge = (challengeId: string) => {
    const challenge = challenges.find(c => c.id === challengeId);
    if (!challenge) return;

    const nextJoined = !challenge.joined;
    const nextCount = nextJoined ? challenge.participantsCount + 1 : Math.max(0, challenge.participantsCount - 1);

    toggleChallengeMutation.mutate({
      challengeId,
      joined: nextJoined,
      participantsCount: nextCount,
      challenge
    });
  };

  // 4. Guild Join Mutation
  const toggleGuildMutation = useMutation({
    mutationFn: ({ guildId, joined, membersCount, guild }: { guildId: string; joined: boolean; membersCount: number; guild?: Partial<Guild> }) =>
      updateGuildMembershipInFirebase(guildId, joined, membersCount, guild),
    onMutate: async ({ guildId, joined, membersCount }) => {
      await queryClient.cancelQueries({ queryKey: ['community', 'guilds'] });
      const prevGuilds = queryClient.getQueryData<Guild[]>(['community', 'guilds']) || [];
      queryClient.setQueryData<Guild[]>(['community', 'guilds'], prev =>
        (prev || []).map(g => g.id === guildId ? { ...g, joined, membersCount } : g)
      );
      return { prevGuilds };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevGuilds) {
        queryClient.setQueryData(['community', 'guilds'], context.prevGuilds);
      }
    }
  });

  const isGuildJoinedByMe = (g: Guild | undefined): boolean => {
    if (!g) return false;
    const myId = user?.id;
    const myUsername = (currentUsername || "").toLowerCase();
    const myFullName = (currentFullName || "").toLowerCase();

    // Check if user is the leader of this guild
    if (g.leader) {
      const l = g.leader.toLowerCase();
      if ((myUsername && l === myUsername) || (myFullName && l === myFullName)) {
        return true;
      }
    }

    // Check memberUserIds list
    if (Array.isArray(g.memberUserIds) && g.memberUserIds.length > 0) {
      const isMember = g.memberUserIds.some(id => {
        if (!id) return false;
        const clean = id.toLowerCase();
        return (
          (myId && id === myId) ||
          (myUsername && clean === myUsername) ||
          (myFullName && clean === myFullName)
        );
      });
      if (isMember) return true;
    }

    return false;
  };

  const executeJoinGuild = async (targetGuild: Guild, autoEnter = true) => {
    // 1. If currently in a different guild, leave it first
    const previousGuild = guilds.find(g => g.id !== targetGuild.id && isGuildJoinedByMe(g));
    if (previousGuild) {
      const prevCount = Math.max(1, previousGuild.membersCount - 1);
      const prevIds = (Array.isArray(previousGuild.memberUserIds) ? previousGuild.memberUserIds : [])
        .filter(id => id !== currentUsername && id !== user?.id && id !== currentFullName);

      toggleGuildMutation.mutate({
        guildId: previousGuild.id,
        joined: false,
        membersCount: prevCount,
        guild: {
          ...previousGuild,
          memberUserIds: prevIds
        }
      });

      leaveGuildInFirebase(previousGuild.id, {
        id: user?.id,
        username: currentUsername
      }).catch(err => console.warn("[Community] Error leaving previous guild:", err));
    }

    // 2. Join target guild
    const nextCount = targetGuild.membersCount + 1;
    const currentIds = Array.isArray(targetGuild.memberUserIds) ? targetGuild.memberUserIds : [];
    const updatedIds = Array.from(new Set([...currentIds, currentUsername, user?.id || ""].filter(Boolean)));

    toggleGuildMutation.mutate({
      guildId: targetGuild.id,
      joined: true,
      membersCount: nextCount,
      guild: {
        ...targetGuild,
        memberUserIds: updatedIds
      }
    });

    try {
      await joinGuildInFirebase(targetGuild.id, {
        id: user?.id || `user_${currentUsername}`,
        username: currentUsername,
        fullName: currentFullName,
        avatarUrl: profile?.avatarUrl || "",
        level,
        streak,
        totalNetFocusTime,
        isFocusing
      });
    } catch (err) {
      console.warn("[Community] Error joining guild:", err);
    }

    if (autoEnter) {
      setSelectedGuildRoomId(targetGuild.id);
    }
  };

  const handleRequestJoinGuild = (targetGuild: Guild, autoEnter = true) => {
    const isAlreadyJoined = isGuildJoinedByMe(targetGuild);
    if (isAlreadyJoined) {
      if (autoEnter) {
        setSelectedGuildRoomId(targetGuild.id);
      }
      return;
    }

    // Check minimum user level requirement set by Guild Leader
    const userLevel = level || 1;
    const requiredLevel = targetGuild.minLevel || 1;
    if (userLevel < requiredLevel) {
      setLevelRestrictionModal({
        guildName: targetGuild.name,
        guildTag: targetGuild.tag,
        requiredLevel,
        currentLevel: userLevel
      });
      return;
    }

    // Check if user is currently joined in another guild
    const activeCurrentGuild = guilds.find(g => g.id !== targetGuild.id && isGuildJoinedByMe(g));
    if (activeCurrentGuild) {
      // Show popup warning asking user to leave current guild
      setPendingGuildSwitch({
        currentGuild: activeCurrentGuild,
        targetGuild,
        autoEnter
      });
      return;
    }

    // Direct join if not currently in any guild
    executeJoinGuild(targetGuild, autoEnter);
  };

  const handleToggleGuild = async (guildId: string) => {
    const targetGuild = guilds.find(g => g.id === guildId);
    if (!targetGuild) return;

    const alreadyJoined = isGuildJoinedByMe(targetGuild);

    if (alreadyJoined) {
      // Leaving this guild
      const nextCount = Math.max(1, targetGuild.membersCount - 1);
      const currentIds = Array.isArray(targetGuild.memberUserIds) ? targetGuild.memberUserIds : [];
      const updatedIds = currentIds.filter(id => id !== currentUsername && id !== user?.id && id !== currentFullName);

      toggleGuildMutation.mutate({
        guildId,
        joined: false,
        membersCount: nextCount,
        guild: {
          ...targetGuild,
          memberUserIds: updatedIds
        }
      });

      try {
        await leaveGuildInFirebase(guildId, {
          id: user?.id,
          username: currentUsername
        });
      } catch (err) {
        console.warn("[Community] Error leaving guild:", err);
      }
    } else {
      handleRequestJoinGuild(targetGuild, false);
    }
  };

  // 5. Create Guild Mutation
  const createGuildMutation = useMutation({
    mutationFn: createGuildInFirebase,
    onMutate: async (newGuildPayload) => {
      await queryClient.cancelQueries({ queryKey: ['community', 'guilds'] });
      const prevGuilds = queryClient.getQueryData<Guild[]>(['community', 'guilds']) || [];
      queryClient.setQueryData<Guild[]>(['community', 'guilds'], [newGuildPayload, ...prevGuilds]);
      return { prevGuilds };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevGuilds) {
        queryClient.setQueryData(['community', 'guilds'], context.prevGuilds);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['community', 'guilds'] });
    }
  });

  // 6. Delete / Disband Guild Mutation
  const deleteGuildMutation = useMutation({
    mutationFn: deleteGuildInFirebase,
    onMutate: async (guildId: string) => {
      await queryClient.cancelQueries({ queryKey: ['community', 'guilds'] });
      const prevGuilds = queryClient.getQueryData<Guild[]>(['community', 'guilds']) || [];
      queryClient.setQueryData<Guild[]>(['community', 'guilds'], prevGuilds.filter(g => g.id !== guildId));
      if (selectedGuildRoomId === guildId) {
        setSelectedGuildRoomId(null);
        setSelectedGuildRoomTab("Room");
      }
      return { prevGuilds };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevGuilds) {
        queryClient.setQueryData(['community', 'guilds'], context.prevGuilds);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['community', 'guilds'] });
    }
  });

  const handleDeleteGuild = async (guildId: string) => {
    deleteGuildMutation.mutate(guildId);
    setSelectedGuildRoomId(null);
    setSelectedGuildRoomTab("Room");
  };

  const handleCreateGuild = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuildName.trim() || !newGuildTag.trim()) return;

    const leaderName = currentUsername || currentFullName || "Warrior";

    // If user is already in another guild, leave it first
    const previousGuild = guilds.find(g => isGuildJoinedByMe(g));
    if (previousGuild) {
      const prevCount = Math.max(1, previousGuild.membersCount - 1);
      const prevIds = (Array.isArray(previousGuild.memberUserIds) ? previousGuild.memberUserIds : [])
        .filter(id => id !== currentUsername && id !== user?.id && id !== currentFullName);

      toggleGuildMutation.mutate({
        guildId: previousGuild.id,
        joined: false,
        membersCount: prevCount,
        guild: {
          ...previousGuild,
          memberUserIds: prevIds
        }
      });

      leaveGuildInFirebase(previousGuild.id, {
        id: user?.id,
        username: currentUsername
      }).catch(err => console.warn("[Community] Error leaving previous guild on create:", err));
    }

    const finalEmblem = customEmblem || generateGuildEmblem(newGuildName.trim(), newGuildCategory, newGuildTag.trim().toUpperCase());

    const newGuild: Guild = {
      id: `g_${Date.now()}`,
      name: newGuildName.trim(),
      tag: newGuildTag.trim().toUpperCase(),
      emblem: finalEmblem,
      description: newGuildDesc.trim() || "A high-focus academic syndicate dedicated to zero distractions.",
      leader: leaderName,
      membersCount: 1,
      maxMembers: 50,
      level: 1,
      minLevel: Number(newGuildMinLevel) || 1,
      rank: guilds.length + 1,
      totalXp: 2500,
      weeklyGoalHours: 200,
      joined: false,
      memberUserIds: [leaderName, user?.id || ""].filter(Boolean),
      category: newGuildCategory,
      perks: "+5% Synergy Focus Boost"
    };

    createGuildMutation.mutate(newGuild);
    setIsCreateGuildOpen(false);
    setCustomEmblem(null);
    setNewGuildName("");
    setNewGuildTag("");
    setNewGuildDesc("");
    setNewGuildMinLevel(1);
    setSelectedGuildRoomId(newGuild.id);
  };

  const filteredGuilds = useMemo(() => {
    return guilds.filter(g => {
      const matchesSearch = g.name.toLowerCase().includes(guildSearch.toLowerCase()) || 
                            g.tag.toLowerCase().includes(guildSearch.toLowerCase()) ||
                            g.description.toLowerCase().includes(guildSearch.toLowerCase());
      const matchesCategory = guildFilter === "All" || g.category === guildFilter;
      return matchesSearch && matchesCategory;
    });
  }, [guilds, guildSearch, guildFilter]);

  const userJoinedGuild = useMemo(() => {
    return guilds.find(g => isGuildJoinedByMe(g));
  }, [guilds, currentUsername, currentFullName, user?.id]);

  const activeGuildForRoom = useMemo(() => {
    const found = guilds.find(g => g.id === selectedGuildRoomId);
    if (!found) return undefined;
    return {
      ...found,
      joined: isGuildJoinedByMe(found)
    };
  }, [guilds, selectedGuildRoomId, currentUsername, currentFullName, user?.id]);

  return (
    <div className="flex-1 overflow-y-auto scrollbar-hide p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8 min-w-0">
      {/* Header Banner - Hidden when Guild tab is active */}
      {activeTab !== "Guild" && (
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {onBack && (
              <button 
                onClick={onBack}
                className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#39FF14]/10 border border-[#39FF14]/30 flex items-center justify-center shadow-[0_0_15px_rgba(57,255,20,0.2)] shrink-0">
                  <Users className="w-4 h-4 sm:w-5 sm:h-5 text-[#39FF14]" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-sans font-bold text-white tracking-tight truncate">
                  Community <span className="text-[#39FF14]">Hub</span>
                </h1>
              </div>
              <p className="text-white/40 text-xs mt-1 font-medium tracking-wide">
                Connect with fellow dopamine detox warriors, compete on global leaderboards, and study in live focus pods.
              </p>
            </div>
          </div>

          {/* Global Summary Stats */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="px-3 py-2 rounded-2xl bg-[#39FF14]/5 border border-[#39FF14]/20 backdrop-blur-md flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#39FF14] shadow-[0_0_8px_#39FF14] animate-pulse" />
              <div className="text-left">
                <span className="text-[9px] uppercase font-bold text-[#39FF14]/60 block leading-none">Database</span>
                <span className="text-xs font-mono font-bold text-white">Firebase Connected</span>
              </div>
            </div>

            <div className="px-4 py-2 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex items-center gap-3">
              <Radio className="w-4 h-4 text-[#39FF14] animate-pulse" />
              <div className="text-left">
                <span className="text-[10px] uppercase font-bold text-white/40 block leading-none">Live Detoxers</span>
                <span className="text-sm font-bold text-white">{livePods.length + 14} Online</span>
              </div>
            </div>

            <div className="px-4 py-2 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex items-center gap-3">
              <Trophy className="w-4 h-4 text-[#FFD700]" />
              <div className="text-left">
                <span className="text-[10px] uppercase font-bold text-white/40 block leading-none">Your Rank</span>
                <span className="text-sm font-bold text-[#39FF14]">#{myMemberEntry.rank || 4} Global</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-3 flex-wrap">
        {onBack && activeTab === "Guild" && !selectedGuildRoomId && (
          <button 
            onClick={onBack}
            className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="flex items-center gap-2 p-1.5 bg-[#0e0e0e] border border-white/[0.06] rounded-2xl w-fit">
          {(["Leaderboard", "Live Pods", "Feed", "Challenges", "Guild"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-5 py-2.5 rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-2",
                activeTab === tab
                  ? "bg-[#39FF14] text-black shadow-[0_0_20px_rgba(57,255,20,0.3)]"
                  : "text-white/50 hover:text-white hover:bg-white/5"
              )}
            >
              {tab === "Leaderboard" && <Trophy className="w-3.5 h-3.5" />}
              {tab === "Live Pods" && <Radio className="w-3.5 h-3.5" />}
              {tab === "Feed" && <MessageSquare className="w-3.5 h-3.5" />}
              {tab === "Challenges" && <Target className="w-3.5 h-3.5" />}
              {tab === "Guild" && <Shield className="w-3.5 h-3.5" />}
              {tab}
              {tab === "Live Pods" && (
                <span className={cn(
                  "px-1.5 py-0.5 rounded-full text-[9px] font-black",
                  activeTab === tab ? "bg-black/20 text-black" : "bg-[#39FF14]/20 text-[#39FF14]"
                )}>
                  {livePods.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Leaderboard */}
      {activeTab === "Leaderboard" && (
        <div className="space-y-6">
          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search warriors, institutions, or UID (e.g. BYD-XXXX)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-[#39FF14]/50 transition-colors"
              />
              {isSearchingUid ? (
                <Loader2 className="w-3.5 h-3.5 text-[#39FF14] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
              ) : searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="w-4 h-4 rounded-full bg-white/10 hover:bg-white/20 text-white/40 hover:text-white flex items-center justify-center text-[10px] absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                >
                  ✕
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {(["All Time", "Weekly", "Today"] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setLeaderboardFilter(filter)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors",
                    leaderboardFilter === filter
                      ? "bg-white/10 text-white border border-white/20"
                      : "text-white/40 hover:text-white hover:bg-white/5"
                  )}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {/* Top 3 Podium Card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {allMembers.slice(0, 3).map((member, idx) => {
              const isFirst = idx === 0;
              const isSecond = idx === 1;
              const isThird = idx === 2;

              return (
                <GlassCard 
                  key={member?.id || member?.username || `member-top-${idx}`}
                  onClick={() => setSelectedMember(member)}
                  className={cn(
                    "cursor-pointer relative flex flex-col items-center text-center p-6 transition-all duration-300",
                    isFirst && "border-[#FFD700]/40 bg-[#FFD700]/5 shadow-[0_0_30px_rgba(255,215,0,0.1)]",
                    isSecond && "border-slate-300/30 bg-white/5",
                    isThird && "border-amber-600/30 bg-amber-600/5",
                    member?.username === currentUsername && "ring-1 ring-[#39FF14]/60 shadow-[0_0_20px_rgba(57,255,20,0.15)]"
                  )}
                >
                  <div className="absolute top-4 right-4">
                    {isFirst && <Crown className="w-6 h-6 text-[#FFD700]" />}
                    {isSecond && <Medal className="w-5 h-5 text-slate-300" />}
                    {isThird && <Medal className="w-5 h-5 text-amber-500" />}
                  </div>

                  <div className="relative mb-3">
                    <div className="w-16 h-16 rounded-full bg-[#121212] border-2 border-white/20 flex items-center justify-center overflow-hidden">
                      {member?.avatarUrl ? (
                        <img src={member.avatarUrl} alt={member?.fullName || "Warrior"} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xl font-bold text-white/70">{(member?.fullName || member?.username || "W").charAt(0)}</span>
                      )}
                    </div>
                    <div className={cn(
                      "absolute -bottom-2 -right-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider",
                      isFirst ? "bg-[#FFD700] text-black" : isSecond ? "bg-slate-300 text-black" : "bg-amber-600 text-white"
                    )}>
                      #{idx + 1}
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                    {member?.fullName || member?.username || "Warrior"}
                    {member?.username === currentUsername && (
                      <span className="text-[10px] text-[#39FF14] font-black uppercase tracking-wider">(You)</span>
                    )}
                  </h3>

                  <div className="mt-4 grid grid-cols-2 gap-2 w-full pt-4 border-t border-white/5">
                    <div className="p-2 rounded-xl bg-white/5 border border-white/5 flex flex-col">
                      <span className="text-[10px] text-white/40 uppercase font-bold">XP</span>
                      <span className="text-sm font-bold text-[#39FF14]">{member?.xp ?? 0}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5 border border-white/5 flex flex-col">
                      <span className="text-[10px] text-white/40 uppercase font-bold">Streak</span>
                      <span className="text-sm font-bold text-orange-400">{member?.streak ?? 0}d</span>
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>

          {/* Full Leaderboard Table */}
          <div className="bg-[#090909]/90 border border-white/[0.08] rounded-2xl p-2 sm:p-2.5 overflow-hidden">
            <div className="px-3.5 py-2 mb-1.5 grid grid-cols-12 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-white/40">
              <span className="col-span-1 text-center">Rank</span>
              <span className="col-span-4">Warrior</span>
              <span className="col-span-2 text-center">Level & XP</span>
              <span className="col-span-2 text-center">Streak</span>
              <span className="col-span-2 text-center">Net Focus</span>
              <span className="col-span-1 text-right">Detox %</span>
            </div>

            <div className="space-y-1.5">
              {filteredMembers.map((member, idx) => {
                const isMe = member.username === currentUsername;
                return (
                  <div
                    key={member?.id || member?.username || `member-row-${idx}`}
                    onClick={() => setSelectedMember(member)}
                    className={cn(
                      "px-3.5 py-2 sm:py-2.5 rounded-xl border grid grid-cols-12 items-center cursor-pointer transition-all duration-200",
                      isMe
                        ? "bg-[#39FF14]/[0.08] border-[#39FF14]/50 shadow-[0_0_15px_rgba(57,255,20,0.12)] ring-1 ring-[#39FF14]/30"
                        : "bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/15"
                    )}
                  >
                    <div className="col-span-1 text-center font-mono font-bold text-xs sm:text-sm">
                      {member.rank === 1 ? (
                        <span className="text-[#FFD700] drop-shadow-[0_0_8px_rgba(255,215,0,0.4)]">🥇 1</span>
                      ) : member.rank === 2 ? (
                        <span className="text-slate-300 drop-shadow-[0_0_8px_rgba(203,213,225,0.4)]">🥈 2</span>
                      ) : member.rank === 3 ? (
                        <span className="text-amber-500 drop-shadow-[0_0_8px_rgba(245,158,11,0.4)]">🥉 3</span>
                      ) : (
                        <span className="text-white/40">#{member.rank}</span>
                      )}
                    </div>

                    <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                      <div className="w-7.5 h-7.5 sm:w-8 sm:h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                        {member?.avatarUrl ? (
                          <img src={member.avatarUrl} alt={member?.fullName || "Warrior"} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-white/70">{(member?.fullName || member?.username || "W").charAt(0)}</span>
                        )}
                      </div>
                      <div className="flex flex-col truncate min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-white truncate flex items-center gap-1.5">
                          {member?.fullName || member?.username || "Warrior"}
                          {isMe && <span className="text-[8px] font-black text-[#39FF14] uppercase px-1 py-0.2 rounded bg-[#39FF14]/15 border border-[#39FF14]/30">(You)</span>}
                        </span>
                      </div>
                    </div>

                    <div className="col-span-2 text-center">
                      <span className="text-xs font-bold text-white block">Lvl {member?.level ?? 1}</span>
                      <span className="text-[9px] text-white/40 font-mono">{member?.xp ?? 0} XP</span>
                    </div>

                    <div className="col-span-2 text-center flex items-center justify-center gap-1">
                      <Flame className="w-3 h-3 text-orange-500 fill-current" />
                      <span className="text-xs font-bold text-white">{member?.streak ?? 0}d</span>
                    </div>

                    <div className="col-span-2 text-center">
                      <span className="text-xs font-bold text-[#39FF14] block">
                        {Math.floor((member?.netFocusMinutes || 0) / 60)}h {(member?.netFocusMinutes || 0) % 60}m
                      </span>
                    </div>

                    <div className="col-span-1 text-right">
                      <span className="px-2 py-0.5 rounded-lg bg-[#39FF14]/10 border border-[#39FF14]/20 text-[#39FF14] text-[11px] font-bold font-mono">
                        {member?.detoxScore ?? 100}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Live Focus Pods */}
      {activeTab === "Live Pods" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-gradient-to-r from-[#39FF14]/10 via-transparent to-blue-500/10 border border-[#39FF14]/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Radio className="w-4 h-4 text-[#39FF14] animate-pulse" />
                <span className="text-xs font-bold text-[#39FF14] uppercase tracking-widest">Active Study Pods</span>
              </div>
              <h2 className="text-xl font-bold text-white">Live Peer Accountability</h2>
              <p className="text-xs text-white/40 mt-1 max-w-xl">
                Enter deep focus mode alongside fellow BYD members. Broadcast your live sprint or join an active session.
              </p>
            </div>

            <button
              onClick={() => onNavigate?.("Detox")}
              className="px-5 py-2.5 rounded-xl bg-[#39FF14] hover:bg-[#32e012] text-black font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-[0_0_15px_rgba(57,255,20,0.3)] shrink-0 flex items-center gap-2"
            >
              <Flame className="w-4 h-4" fill="currentColor" />
              {isFocusing ? "Resume My Focus Session" : "Start Live Focus Sprint"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {livePods.map((member, idx) => (
              <GlassCard key={member?.id || member?.username || `live-pod-${idx}`} className="p-5 flex flex-col justify-between space-y-4 border-[#FF7A00]/50 bg-[#FF7A00]/[0.04] shadow-[0_0_20px_rgba(255,122,0,0.15)] ring-1 ring-[#FF7A00]/25">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#FF7A00]/15 border-2 border-[#FF7A00] flex items-center justify-center overflow-hidden shrink-0 relative shadow-[0_0_12px_rgba(255,122,0,0.4)]">
                      {member?.avatarUrl ? (
                        <img src={member.avatarUrl} alt={member?.fullName || "Warrior"} className="w-full h-full object-cover" />
                      ) : (
                        <Flame className="w-6 h-6 text-[#FF7A00] fill-current animate-pulse drop-shadow-[0_0_6px_rgba(255,122,0,0.8)]" />
                      )}
                      <div className="w-2.5 h-2.5 rounded-full bg-[#FF7A00] border border-black absolute -top-0.5 -right-0.5 animate-ping" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#FF7A00] drop-shadow-[0_0_5px_rgba(255,122,0,0.5)]">{member?.fullName || member?.username || "Warrior"}</h4>
                    </div>
                  </div>

                  <span className="px-2.5 py-0.5 rounded-full bg-[#FF7A00]/20 border border-[#FF7A00]/40 text-[#FF7A00] text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-[0_0_10px_rgba(255,122,0,0.25)] animate-pulse">
                    <Flame className="w-3 h-3 fill-current" />
                    In Focus
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
                  <div className="flex items-center gap-2 text-[10px] uppercase font-bold text-[#FF7A00]">
                    <Target className="w-3 h-3 text-[#FF7A00]" /> Current Objective
                  </div>
                  <p className="text-xs font-medium text-white/90 leading-snug">
                    {member.currentTask || "Deep Monkish Focus Sprint"}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs text-white/40">
                  <span className="flex items-center gap-1.5 text-[#FF7A00] font-medium">
                    <Clock className="w-3.5 h-3.5 text-[#FF7A00]" /> Active Sprint
                  </span>
                  <span className="font-mono text-white/70 font-semibold">Streak: {member.streak}d</span>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Community Feed */}
      {activeTab === "Feed" && (
        <div className="space-y-6 max-w-3xl mx-auto">
          {/* Create Post Form */}
          <GlassCard className="p-5">
            <form onSubmit={handleCreatePost} className="space-y-3">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 rounded-full bg-[#39FF14]/20 border border-[#39FF14]/40 flex items-center justify-center text-xs font-bold text-[#39FF14]">
                  {(currentFullName || "W").charAt(0)}
                </div>
                <div>
                  <span className="text-xs font-bold text-white block leading-none">{currentFullName || "Warrior"}</span>
                  <span className="text-[10px] text-white/40 font-mono leading-none">Share your breakthrough</span>
                </div>
              </div>

              <textarea
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                placeholder="Share a milestone, focus insight, or motivational breakthrough with the BYD community..."
                rows={3}
                className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-[#39FF14]/50 transition-colors resize-none"
              />

              <div className="flex items-center justify-between pt-2">
                <span className="text-[10px] text-white/40 font-mono">
                  🔥 Automatic badge & streak badges attached
                </span>
                <button
                  type="submit"
                  disabled={!newPostContent.trim()}
                  className="px-4 py-2 rounded-xl bg-[#39FF14] hover:bg-[#32e012] disabled:opacity-40 disabled:hover:bg-[#39FF14] text-black font-bold text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 shadow-[0_0_12px_rgba(57,255,20,0.2)]"
                >
                  <Send className="w-3.5 h-3.5" /> Post
                </button>
              </div>
            </form>
          </GlassCard>

          {/* Posts Feed */}
          <div className="space-y-4">
            {posts.map((post, idx) => (
              <GlassCard key={post?.id || `post-${idx}`} className="p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                      {post?.avatarUrl ? (
                        <img src={post.avatarUrl} alt={post?.fullName || "Warrior"} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-sm font-bold text-white/70">{(post?.fullName || post?.username || "W").charAt(0)}</span>
                      )}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">{post?.fullName || post?.username || "Warrior"}</h4>
                      <span className="text-xs text-white/40 font-mono">{post?.timestamp || "Just now"}</span>
                    </div>
                  </div>

                  {post?.statsHighlight && (
                    <div className="px-3 py-1 rounded-xl bg-[#39FF14]/10 border border-[#39FF14]/20 flex items-center gap-2">
                      <Flame className="w-3.5 h-3.5 text-[#39FF14]" fill="currentColor" />
                      <div className="text-right">
                        <span className="text-[9px] uppercase font-bold text-white/40 block leading-none">{post.statsHighlight.label}</span>
                        <span className="text-xs font-bold text-[#39FF14] font-mono leading-none">{post.statsHighlight.value}</span>
                      </div>
                    </div>
                  )}
                </div>

                <p className="text-xs text-white/90 leading-relaxed font-sans">
                  {post?.content || ""}
                </p>

                {/* Reaction Buttons */}
                <div className="flex items-center gap-2 pt-3 border-t border-white/5">
                  <button
                    onClick={() => handleToggleReaction(post.id, "fire")}
                    className={cn(
                      "px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors",
                      post?.userReactions?.includes("fire")
                        ? "bg-orange-500/10 border-orange-500/40 text-orange-400"
                        : "bg-white/5 border-white/5 text-white/40 hover:text-white"
                    )}
                  >
                    🔥 <span>{post?.reactions?.fire ?? 0}</span>
                  </button>

                  <button
                    onClick={() => handleToggleReaction(post.id, "boost")}
                    className={cn(
                      "px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors",
                      post?.userReactions?.includes("boost")
                        ? "bg-[#39FF14]/10 border-[#39FF14]/40 text-[#39FF14]"
                        : "bg-white/5 border-white/5 text-white/40 hover:text-white"
                    )}
                  >
                    ⚡ <span>{post?.reactions?.boost ?? 0}</span>
                  </button>

                  <button
                    onClick={() => handleToggleReaction(post.id, "shield")}
                    className={cn(
                      "px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors",
                      post?.userReactions?.includes("shield")
                        ? "bg-blue-500/10 border-blue-500/40 text-blue-400"
                        : "bg-white/5 border-white/5 text-white/40 hover:text-white"
                    )}
                  >
                    🛡️ <span>{post?.reactions?.shield ?? 0}</span>
                  </button>

                  <button
                    onClick={() => handleToggleReaction(post.id, "diamond")}
                    className={cn(
                      "px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors",
                      post?.userReactions?.includes("diamond")
                        ? "bg-purple-500/10 border-purple-500/40 text-purple-400"
                        : "bg-white/5 border-white/5 text-white/40 hover:text-white"
                    )}
                  >
                    💎 <span>{post?.reactions?.diamond ?? 0}</span>
                  </button>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Challenges */}
      {activeTab === "Challenges" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {challenges.map((challenge, idx) => (
              <GlassCard key={challenge?.id || `challenge-${idx}`} className="p-6 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold uppercase tracking-wider text-white/50">
                      {challenge.category}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#FFD700] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> +{challenge.rewardXp} XP
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white leading-snug">{challenge.title}</h3>
                  <p className="text-xs text-white/40 leading-relaxed font-sans">{challenge.description}</p>
                </div>

                <div className="space-y-4 pt-4 border-t border-white/5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/40 font-medium">Goal: {challenge.goal}</span>
                    <span className="text-[#39FF14] font-mono font-bold">{challenge.endsInDays}d left</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-white/40 font-mono">
                      <Users className="w-3.5 h-3.5 text-white/30" />
                      <span>{challenge.participantsCount} Warriors</span>
                    </div>

                    <button
                      onClick={() => handleToggleChallenge(challenge.id)}
                      className={cn(
                        "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200",
                        challenge.joined
                          ? "bg-white/10 text-white border border-white/20 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30"
                          : "bg-[#39FF14] hover:bg-[#32e012] text-black shadow-[0_0_15px_rgba(57,255,20,0.2)]"
                      )}
                    >
                      {challenge.joined ? "Joined ✓" : "Join Challenge"}
                    </button>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Guild */}
      {activeTab === "Guild" && (
        selectedGuildRoomId && activeGuildForRoom ? (
          <GuildStudyRoom 
            guild={activeGuildForRoom} 
            initialTab={selectedGuildRoomTab}
            onBack={() => {
              setSelectedGuildRoomId(null);
              setSelectedGuildRoomTab("Room");
            }} 
            onToggleJoin={handleToggleGuild} 
            onDeleteGuild={handleDeleteGuild}
          />
        ) : (
          <div className="space-y-6">
            {/* Active Guild Banner if Joined */}
            {userJoinedGuild && (
              <GlassCard className="p-6 border-[#39FF14]/30 relative overflow-hidden bg-gradient-to-r from-[#39FF14]/10 via-black to-transparent">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
                  <div className="flex items-center gap-4">
                    <GuildEmblemBadge
                      emblem={userJoinedGuild.emblem || generateGuildEmblem(userJoinedGuild.name, userJoinedGuild.category, userJoinedGuild.tag)}
                      name={userJoinedGuild.name}
                      tag={userJoinedGuild.tag}
                      category={userJoinedGuild.category}
                      size="lg"
                      className="shadow-[0_0_20px_rgba(0,240,255,0.25)]"
                    />
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-xl font-bold text-white tracking-tight">{userJoinedGuild.name}</h3>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/10 text-white/60 font-semibold font-mono">
                          Rank #{userJoinedGuild.rank}
                        </span>
                      </div>
                      <p className="text-xs text-white/50 mt-1 font-sans max-w-xl">{userJoinedGuild.description}</p>
                      <div className="flex items-center gap-4 mt-2 text-[11px] font-mono flex-wrap">
                        <span className="text-[#39FF14] flex items-center gap-1 font-bold">
                          <Zap className="w-3.5 h-3.5" /> {userJoinedGuild.perks}
                        </span>
                        <span className="text-white/40">•</span>
                        <span className="text-white/60">Leader: {userJoinedGuild.leader}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-4 md:pt-0 border-white/10 flex-wrap">
                    {/* If current user is the leader, give quick access to Manage Guild */}
                    {Boolean(
                      userJoinedGuild && (
                        (currentUsername && userJoinedGuild.leader?.toLowerCase() === currentUsername.toLowerCase()) ||
                        (currentFullName && userJoinedGuild.leader?.toLowerCase() === currentFullName.toLowerCase()) ||
                        (user?.id && userJoinedGuild.leader?.toLowerCase() === user.id.toLowerCase())
                      )
                    ) && (
                      <button
                        onClick={() => {
                          setSelectedGuildRoomTab("Management");
                          setSelectedGuildRoomId(userJoinedGuild.id);
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-[#FFD700]/10 hover:bg-[#FFD700]/20 text-[#FFD700] border border-[#FFD700]/30 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors shadow-[0_0_15px_rgba(255,215,0,0.15)]"
                      >
                        <Crown className="w-4 h-4" />
                        <span>Manage Guild</span>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setSelectedGuildRoomTab("Room");
                        setSelectedGuildRoomId(userJoinedGuild.id);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#FF8C00] hover:bg-[#ff9d26] text-black font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-[0_0_20px_rgba(255,140,0,0.25)] transition-all"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>Enter Study Room</span>
                    </button>
                    <button
                      onClick={() => handleToggleGuild(userJoinedGuild.id)}
                      className="px-3.5 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-bold uppercase tracking-wider transition-colors"
                    >
                      Leave
                    </button>
                  </div>
                </div>
              </GlassCard>
            )}

            {/* Search, Filter & Create Guild Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search guild name or tag..."
                    value={guildSearch}
                    onChange={(e) => setGuildSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-[#39FF14]/50 transition-colors"
                  />
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                  {(["All", "Engineering", "Medical", "Varsity", "HSC"] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setGuildFilter(cat)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors",
                        guildFilter === cat
                          ? "bg-[#39FF14]/20 border border-[#39FF14]/50 text-[#39FF14]"
                          : "bg-white/5 border border-white/5 text-white/50 hover:text-white hover:bg-white/10"
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right: View Mode Toggle & Create Guild Button */}
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                {/* View Mode Toggle: Grid vs List */}
                <div className="flex items-center p-1 rounded-xl bg-white/5 border border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setGuildViewMode("grid");
                      try { localStorage.setItem("byd_guild_view_mode", "grid"); } catch {}
                    }}
                    className={cn(
                      "p-1.5 rounded-lg transition-all flex items-center justify-center cursor-pointer",
                      guildViewMode === "grid"
                        ? "bg-[#39FF14] text-black shadow-[0_0_10px_rgba(57,255,20,0.3)]"
                        : "text-white/40 hover:text-white"
                    )}
                    title="Grid View"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGuildViewMode("list");
                      try { localStorage.setItem("byd_guild_view_mode", "list"); } catch {}
                    }}
                    className={cn(
                      "p-1.5 rounded-lg transition-all flex items-center justify-center cursor-pointer",
                      guildViewMode === "list"
                        ? "bg-[#39FF14] text-black shadow-[0_0_10px_rgba(57,255,20,0.3)]"
                        : "text-white/40 hover:text-white"
                    )}
                    title="List View"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>

                {/* Create Guild Button */}
                <button
                  onClick={() => setIsCreateGuildOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#39FF14] hover:bg-[#32e012] text-black font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-[0_0_20px_rgba(57,255,20,0.25)] transition-all shrink-0 justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Guild</span>
                </button>
              </div>
            </div>

            {/* Guilds Container: Grid or List Mode */}
            {guildViewMode === "grid" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredGuilds.map((guild, idx) => {
                  const isJoined = isGuildJoinedByMe(guild);
                  return (
                    <GlassCard 
                      key={guild?.id || `guild-grid-${idx}`} 
                      onClick={() => {
                        if (!isJoined) {
                          handleToggleGuild(guild.id);
                        }
                        setSelectedGuildRoomId(guild.id);
                      }}
                      className="p-6 flex flex-col justify-between space-y-6 hover:border-[#39FF14]/40 cursor-pointer group transition-all"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3.5">
                            <GuildEmblemBadge
                              emblem={guild.emblem || generateGuildEmblem(guild.name, guild.category, guild.tag)}
                              name={guild.name}
                              tag={guild.tag}
                              category={guild.category}
                              size="md"
                              className="group-hover:scale-105 transition-transform"
                            />
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-base font-bold text-white group-hover:text-[#39FF14] transition-colors leading-tight">{guild.name}</h4>
                                <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-white/60">
                                  Lv.{guild.level}
                                </span>
                                {guild.minLevel && guild.minLevel > 1 && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono font-bold text-amber-400">
                                    Min Lv.{guild.minLevel}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-white/40 mt-0.5">Leader: <span className="text-white/70 font-medium">{guild.leader}</span></p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end">
                            <span className="text-xs font-mono font-bold text-[#FFD700] flex items-center gap-1">
                              <Trophy className="w-3.5 h-3.5" /> #{guild.rank}
                            </span>
                            <span className="text-[10px] text-white/30 uppercase font-semibold mt-0.5">{guild.category}</span>
                          </div>
                        </div>

                        <p className="text-xs text-white/50 leading-relaxed font-sans">{guild.description}</p>

                        <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center gap-2 text-xs text-[#39FF14]">
                          <Zap className="w-3.5 h-3.5 shrink-0" />
                          <span className="text-[11px] font-medium">{guild.perks}</span>
                        </div>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-white/5">
                        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                          <div className="p-2 rounded-lg bg-white/5 border border-white/5">
                            <span className="text-[10px] uppercase text-white/40 block font-sans font-bold">Total XP</span>
                            <span className="text-white font-bold">{guild.totalXp.toLocaleString()} XP</span>
                          </div>
                          <div className="p-2 rounded-lg bg-white/5 border border-white/5">
                            <span className="text-[10px] uppercase text-white/40 block font-sans font-bold">Warriors</span>
                            <span className="text-white font-bold">{guild.membersCount}/{guild.maxMembers}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 pt-1">
                          <div className="flex items-center gap-1.5 text-xs text-white/40 font-mono">
                            <Users className="w-3.5 h-3.5 text-white/30" />
                            <span>{guild.weeklyGoalHours}h weekly goal</span>
                          </div>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isJoined) {
                                setSelectedGuildRoomId(guild.id);
                              } else {
                                handleRequestJoinGuild(guild, true);
                              }
                            }}
                            className={cn(
                              "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5",
                              isJoined
                                ? "bg-[#FF8C00] hover:bg-[#ff9d26] text-black shadow-[0_0_15px_rgba(255,140,0,0.25)]"
                                : "bg-[#39FF14] hover:bg-[#32e012] text-black shadow-[0_0_15px_rgba(57,255,20,0.2)]"
                            )}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>{isJoined ? "Enter Room" : "Join & Enter"}</span>
                          </button>
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredGuilds.map((guild, idx) => {
                  const isJoined = isGuildJoinedByMe(guild);
                  return (
                    <GlassCard 
                      key={guild?.id || `guild-list-${idx}`} 
                      onClick={() => {
                        if (!isJoined) {
                          handleToggleGuild(guild.id);
                        }
                        setSelectedGuildRoomId(guild.id);
                      }}
                      className="p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:border-[#39FF14]/40 cursor-pointer group transition-all"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <GuildEmblemBadge
                          emblem={guild.emblem || generateGuildEmblem(guild.name, guild.category, guild.tag)}
                          name={guild.name}
                          tag={guild.tag}
                          category={guild.category}
                          size="md"
                          className="group-hover:scale-105 transition-transform shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm sm:text-base font-bold text-white group-hover:text-[#39FF14] transition-colors truncate">
                              {guild.name}
                            </h4>
                            <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-white/60 shrink-0">
                              Lv.{guild.level}
                            </span>
                            <span className="text-[10px] font-mono text-white/40 uppercase bg-white/[0.03] px-2 py-0.5 rounded border border-white/5 shrink-0">
                              {guild.category}
                            </span>
                            {guild.minLevel && guild.minLevel > 1 && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono font-bold text-amber-400 shrink-0">
                                Min Lv.{guild.minLevel}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-white/50 truncate max-w-xl mt-0.5 font-sans">
                            {guild.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between md:justify-end gap-5 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-white/5 shrink-0">
                        <div className="flex items-center gap-4 text-xs font-mono">
                          <div className="text-left md:text-right">
                            <span className="text-[9px] uppercase text-white/40 block font-sans font-bold">Warriors</span>
                            <span className="text-white font-bold">{guild.membersCount}/{guild.maxMembers}</span>
                          </div>
                          <div className="text-left md:text-right">
                            <span className="text-[9px] uppercase text-white/40 block font-sans font-bold">Total XP</span>
                            <span className="text-[#39FF14] font-bold">{guild.totalXp.toLocaleString()}</span>
                          </div>
                          <div className="text-left md:text-right hidden sm:block">
                            <span className="text-[9px] uppercase text-white/40 block font-sans font-bold">Rank</span>
                            <span className="text-[#FFD700] font-bold flex items-center gap-1">
                              <Trophy className="w-3 h-3" /> #{guild.rank}
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isJoined) {
                              setSelectedGuildRoomId(guild.id);
                            } else {
                              handleRequestJoinGuild(guild, true);
                            }
                          }}
                          className={cn(
                            "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5 shrink-0",
                            isJoined
                              ? "bg-[#FF8C00] hover:bg-[#ff9d26] text-black shadow-[0_0_15px_rgba(255,140,0,0.25)]"
                              : "bg-[#39FF14] hover:bg-[#32e012] text-black shadow-[0_0_15px_rgba(57,255,20,0.2)]"
                          )}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>{isJoined ? "Enter" : "Join"}</span>
                        </button>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </div>
        )
      )}

      {/* Confirmation Modal: Switch Guild Warning */}
      <AnimatePresence>
        {pendingGuildSwitch && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-md bg-[#0d0d0d] border border-amber-500/30 rounded-3xl p-6 space-y-5 shadow-[0_0_50px_rgba(245,158,11,0.15)] relative overflow-hidden"
            >
              <button
                onClick={() => setPendingGuildSwitch(null)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.2)] shrink-0">
                  <AlertTriangle className="w-6 h-6 text-amber-400 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white tracking-tight">Leave Current Guild?</h3>
                  <span className="text-[11px] text-amber-400/80 font-mono uppercase tracking-wider font-semibold">
                    1-Guild Membership Rule
                  </span>
                </div>
              </div>

              <p className="text-xs text-white/70 leading-relaxed font-sans">
                You are currently an active warrior in <span className="text-white font-bold">[{pendingGuildSwitch.currentGuild.tag}] {pendingGuildSwitch.currentGuild.name}</span>. You can only belong to one guild at a time.
              </p>

              {/* Guild Switch Comparison Badge */}
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
                  <div className="text-left">
                    <span className="text-[9px] uppercase font-bold text-white/40 block">Current</span>
                    <span className="font-semibold text-white/90 truncate max-w-[110px] block">
                      {pendingGuildSwitch.currentGuild.name}
                    </span>
                  </div>
                </div>

                <div className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-white/40 shrink-0">
                  <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#39FF14] shrink-0" />
                  <div className="text-left">
                    <span className="text-[9px] uppercase font-bold text-white/40 block">Target Guild</span>
                    <span className="font-semibold text-[#39FF14] truncate max-w-[110px] block">
                      {pendingGuildSwitch.targetGuild.name}
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-white/40 leading-normal">
                Joining <span className="text-white/80 font-medium">[{pendingGuildSwitch.targetGuild.tag}] {pendingGuildSwitch.targetGuild.name}</span> will immediately remove your study desk from your current guild.
              </p>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingGuildSwitch(null)}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-colors border border-white/10"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { targetGuild, autoEnter } = pendingGuildSwitch;
                    setPendingGuildSwitch(null);
                    executeJoinGuild(targetGuild, autoEnter ?? true);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(245,158,11,0.3)] flex items-center justify-center gap-1.5"
                >
                  <span>Leave Guild</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create Guild Modal */}
      <AnimatePresence>
        {isCreateGuildOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-[#0d0d0d] border border-white/10 rounded-3xl p-6 space-y-6 shadow-2xl relative"
            >
              <button
                onClick={() => setIsCreateGuildOpen(false)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#39FF14]/10 border border-[#39FF14]/30 flex items-center justify-center shadow-[0_0_15px_rgba(57,255,20,0.2)]">
                  <Shield className="w-6 h-6 text-[#39FF14]" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Found a New Guild</h3>
                  <p className="text-xs text-white/40 mt-0.5 font-medium">Create a study syndicate for your batch or college.</p>
                </div>
              </div>

              <form onSubmit={handleCreateGuild} className="space-y-4">
                {/* Live Clan Crest Logo Generator & Preview */}
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <GuildEmblemBadge
                      emblem={previewEmblem}
                      name={newGuildName || "Clan"}
                      tag={newGuildTag || "WAR"}
                      category={newGuildCategory}
                      size="xl"
                      className="shadow-[0_0_30px_rgba(57,255,20,0.3)] shrink-0"
                    />
                    <div>
                      <span className="text-[10px] uppercase font-bold text-white/40 block">Auto-Generated Clan Crest</span>
                      <span className="text-sm font-bold text-white font-mono flex items-center gap-1.5 mt-0.5">
                        <span className="text-[#39FF14]">[{newGuildTag || "TAG"}]</span> {newGuildName || "Your Syndicate"}
                      </span>
                      <span className="text-[11px] text-white/50 block capitalize mt-0.5">
                        {previewEmblem.icon} Crest • {previewEmblem.shape} frame
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRollRandomEmblem}
                    className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                    title="Roll New Random Clan Crest"
                  >
                    <Dices className="w-4 h-4 text-[#39FF14]" />
                    <span>Roll Crest</span>
                  </button>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-white/40 block mb-1 tracking-wider">Guild Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., BUET Titan Squad, Medico Elite"
                    value={newGuildName}
                    onChange={(e) => setNewGuildName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-[#39FF14]/50 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-white/40 block mb-1 tracking-wider">Guild Tag (Max 5 chars)</label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    placeholder="e.g. BUET, TITAN"
                    value={newGuildTag}
                    onChange={(e) => setNewGuildTag(e.target.value.toUpperCase())}
                    className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs placeholder:text-white/30 font-mono uppercase focus:outline-none focus:border-[#39FF14]/50 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-white/60 block mb-1.5 tracking-wider">Target Domain</label>
                    <div className="relative group">
                      <select
                        value={newGuildCategory}
                        onChange={(e) => setNewGuildCategory(e.target.value as Guild["category"])}
                        className="w-full pl-3.5 pr-9 py-2 rounded-xl bg-[#121212] border border-white/20 hover:border-[#39FF14]/50 focus:border-[#39FF14] text-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#39FF14]/30 transition-all appearance-none cursor-pointer shadow-sm shadow-black/50"
                      >
                        <option value="Engineering" className="bg-[#141414] text-white py-1">Engineering</option>
                        <option value="Medical" className="bg-[#141414] text-white py-1">Medical</option>
                        <option value="Varsity" className="bg-[#141414] text-white py-1">Varsity</option>
                        <option value="HSC" className="bg-[#141414] text-white py-1">HSC</option>
                        <option value="General" className="bg-[#141414] text-white py-1">General</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-white/50 group-hover:text-[#39FF14] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 transition-colors" />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-white/60 block mb-1.5 tracking-wider">Minimum Level Required</label>
                    <div className="relative group">
                      <select
                        value={newGuildMinLevel}
                        onChange={(e) => setNewGuildMinLevel(Number(e.target.value))}
                        className="w-full pl-3.5 pr-9 py-2 rounded-xl bg-[#121212] border border-white/20 hover:border-[#39FF14]/50 focus:border-[#39FF14] text-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#39FF14]/30 transition-all appearance-none cursor-pointer shadow-sm shadow-black/50"
                      >
                        <option value={1} className="bg-[#141414] text-white py-1">Level 1+ (Open for All)</option>
                        <option value={2} className="bg-[#141414] text-white py-1">Level 2+ (Apprentice Rank)</option>
                        <option value={3} className="bg-[#141414] text-white py-1">Level 3+ (Disciplined)</option>
                        <option value={5} className="bg-[#141414] text-white py-1">Level 5+ (Detox Elite)</option>
                        <option value={10} className="bg-[#141414] text-white py-1">Level 10+ (Monk Grandmaster)</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-white/50 group-hover:text-[#39FF14] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 transition-colors" />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-white/40 block mb-1 tracking-wider">Guild Mission / Description</label>
                  <textarea
                    rows={3}
                    placeholder="Describe your guild's focus, daily goals, and target exam..."
                    value={newGuildDesc}
                    onChange={(e) => setNewGuildDesc(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-[#39FF14]/50 transition-colors resize-none"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[#39FF14]/5 border border-[#39FF14]/20 flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-[#39FF14] shrink-0" />
                  <p className="text-[11px] text-white/60 leading-relaxed">
                    Founding members receive an immediate <span className="text-[#39FF14] font-bold">+5% Synergy Focus Boost</span> and exclusive guild leader emblem.
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateGuildOpen(false)}
                    className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-colors border border-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#39FF14] hover:bg-[#32e012] text-black text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(57,255,20,0.25)]"
                  >
                    Found Guild
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Member Profile Modal */}
      <AnimatePresence>
        {selectedMember && (() => {
          const activeMember = liveSelectedMember || selectedMember;
          const isMe = activeMember?.username === currentUsername || activeMember?.id === user?.id;

          return (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-[#0d0d0d] border border-white/10 rounded-3xl p-6 space-y-6 shadow-2xl relative"
            >
              <button
                onClick={() => setSelectedMember(null)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                  {activeMember?.avatarUrl ? (
                    <img src={activeMember.avatarUrl} alt={activeMember?.fullName || "Warrior"} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-2xl font-bold text-white/70">{(activeMember?.fullName || activeMember?.username || "W").charAt(0)}</span>
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{activeMember?.fullName || activeMember?.username || "Warrior"}</h3>
                  {(activeMember?.uniqueId || activeMember?.id) && (
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] font-mono font-bold text-[#39FF14] bg-[#39FF14]/10 px-2 py-0.5 rounded border border-[#39FF14]/25 select-all">
                        UID: {activeMember.uniqueId || activeMember.id}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Minimal Academic Credentials Card */}
              {(() => {
                const institution = activeMember?.institution || (isMe ? profile?.institution : "") || "Not Specified";
                const classVal = activeMember?.class || activeMember?.classGroup || (isMe ? (profile?.class || (profile as any)?.classGroup) : "") || "";
                const yearVal = activeMember?.year || (isMe ? profile?.year : "") || "";
                const classYearFormatted = classVal && yearVal 
                  ? `${classVal}-${yearVal}`
                  : (classVal || yearVal || "HSC-2025");
                const subjectVal = activeMember?.subject || activeMember?.subjectGroup || activeMember?.group || (isMe ? (profile?.subjectGroup || (profile as any)?.subject) : "") || "Science";

                return (
                  <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] relative overflow-hidden group">
                    <div className="flex items-center gap-2 mb-2.5">
                      <GraduationCap className="w-3.5 h-3.5 text-[#39FF14]" />
                      <span className="text-[10px] uppercase font-bold tracking-wider text-white/40">Academic Profile</span>
                    </div>

                    <div className="space-y-1 pl-1">
                      <div className="text-sm font-semibold text-white leading-snug">
                        {institution}
                      </div>
                      <div className="text-xs font-mono font-medium text-[#39FF14]/90">
                        {classYearFormatted}
                      </div>
                      <div className="text-xs font-medium text-white/60">
                        {subjectVal}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Guild Management Authority Segment */}
              {(() => {
                const memberGuildId = activeMember?.guildId || (isMe ? (profile as any)?.guildId : undefined);
                const assignedGuild = guilds.find(g => g.id === memberGuildId || (userJoinedGuild && userJoinedGuild.id === memberGuildId)) || userJoinedGuild;
                const isLeaderOfGuild = Boolean(assignedGuild && (
                  (activeMember?.username && assignedGuild.leader?.toLowerCase() === activeMember.username.toLowerCase()) ||
                  (isMe && assignedGuild.leader?.toLowerCase() === currentUsername?.toLowerCase())
                ));

                const rawRole = activeMember?.guildRole || activeMember?.role || (isMe ? (profile as any)?.guildRole : undefined);
                const memberRank = normalizeGuildRole(rawRole, isLeaderOfGuild);
                const hasManagementRole = memberRank === 'commander' || memberRank === 'general' || memberRank === 'major' || memberRank === 'lieutenant';

                if (!hasManagementRole) return null;

                const rankCfg = GUILD_RANKS[memberRank];
                const gName = activeMember?.guildName || assignedGuild?.name || "Study Syndicate";
                const gTag = activeMember?.guildTag || assignedGuild?.tag || "BYD";

                return (
                  <div className="p-4 rounded-2xl bg-[#FFD700]/[0.03] border border-[#FFD700]/25 relative overflow-hidden space-y-3 shadow-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Crown className="w-4 h-4 text-[#FFD700]" />
                        <span className="text-[11px] uppercase font-bold tracking-wider text-[#FFD700]">Guild Management</span>
                      </div>
                      <span className={cn("px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase font-mono border flex items-center gap-1", rankCfg.badgeClass)}>
                        <span>{renderRankIcon(rankCfg.icon, "w-3 h-3 object-contain inline-block")}</span>
                        <span>{rankCfg.label}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <div>
                        <span className="text-[10px] text-white/40 block font-mono">Guild</span>
                        <span className="text-white font-bold tracking-tight">[{gTag}] {gName}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-white/40 block font-mono">Command Status</span>
                        <span className="text-[#FFD700] font-bold font-mono text-[11px]">{rankCfg.desc}</span>
                      </div>
                    </div>

                    {isMe && assignedGuild && (
                      <button
                        onClick={() => {
                          setSelectedMember(null);
                          setSelectedGuildRoomId(assignedGuild.id);
                          setSelectedGuildRoomTab("Management");
                          setActiveTab("Guild");
                        }}
                        className="w-full py-2 rounded-xl bg-[#FFD700] hover:bg-[#ffe033] text-black text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(255,215,0,0.25)]"
                      >
                        <Shield className="w-3.5 h-3.5 fill-black" />
                        <span>Enter Guild Management HQ</span>
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Minimal Stats Row */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                  <span className="text-[9px] uppercase font-bold text-white/35 block tracking-wider">Level</span>
                  <span className="text-base font-bold text-white font-mono">{activeMember?.level ?? 1}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                  <span className="text-[9px] uppercase font-bold text-white/35 block tracking-wider">Streak</span>
                  <span className="text-base font-bold text-orange-400 font-mono">{activeMember?.streak ?? 0}d</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                  <span className="text-[9px] uppercase font-bold text-white/35 block tracking-wider">Detox Score</span>
                  <span className="text-base font-bold text-[#39FF14] font-mono">{activeMember?.detoxScore ?? 100}%</span>
                </div>
              </div>

              {/* Earned Badges */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-white/40 block">Equipped Badges</span>
                </div>

                {(() => {
                  // Only show actual equipped badges synced from Firebase - NEVER fallback to dummy badges
                  const rawList: string[] = isMe 
                    ? (equippedBadges ? (equippedBadges.filter(Boolean) as string[]) : [])
                    : Array.isArray(activeMember?.equipped_badges)
                    ? (activeMember.equipped_badges.filter(Boolean) as string[])
                    : Array.isArray(activeMember?.equippedBadges)
                    ? (activeMember.equippedBadges.filter(Boolean) as string[])
                    : Array.isArray(activeMember?.badges)
                    ? (activeMember.badges.filter(Boolean) as string[])
                    : [];

                  const validBadgeIds = (rawList || []).filter(Boolean);

                  if (validBadgeIds.length === 0) {
                    return (
                      <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 text-center text-xs text-white/30 font-mono">
                        No badges equipped currently
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {validBadgeIds.map((badgeId, idx) => {
                        const badge = BADGES.find(b => b.id === badgeId);
                        const badgeColor = badge?.color || "#39FF14";
                        const BadgeIconComponent = badge?.icon;

                        return (
                          <div
                            key={`equipped-badge-${badgeId}-${idx}`}
                            className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center gap-3 transition-all hover:border-white/20 group relative overflow-hidden shadow-sm"
                          >
                            {/* Ambient Subtle Glow */}
                            <div 
                              className="absolute -right-2 -bottom-2 w-12 h-12 rounded-full blur-xl opacity-20 pointer-events-none" 
                              style={{ backgroundColor: badgeColor }} 
                            />

                            {/* Badge Icon Slot */}
                            <div 
                              className={cn(
                                "w-9 h-9 flex items-center justify-center relative shrink-0 transition-transform group-hover:scale-105",
                                typeof BadgeIconComponent === 'string'
                                  ? "border-none bg-transparent shadow-none"
                                  : "rounded-xl border"
                              )}
                              style={typeof BadgeIconComponent === 'string' ? {} : {
                                backgroundColor: `${badgeColor}18`,
                                borderColor: `${badgeColor}45`,
                                boxShadow: `0 0 14px ${badgeColor}35`
                              }}
                            >
                              {badgeId === 'f1' ? (
                                <TheSparkIcon className="w-5 h-5 relative z-10 drop-shadow-[0_0_8px_rgba(255,255,255,0.5)] text-emerald-400" />
                              ) : typeof BadgeIconComponent === 'string' ? (
                                <img 
                                  src={BadgeIconComponent} 
                                  alt={badge?.title || "Badge"}
                                  className="w-full h-full relative z-10 object-contain drop-shadow-[0_0_10px_rgba(255,215,0,0.5)]" 
                                  referrerPolicy="no-referrer"
                                />
                              ) : BadgeIconComponent ? (
                                <BadgeIconComponent className="w-5 h-5 relative z-10 drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]" style={{ color: badgeColor }} />
                              ) : (
                                <Award className="w-5 h-5 relative z-10" style={{ color: badgeColor }} />
                              )}
                            </div>

                            {/* Badge Info */}
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-bold text-white group-hover:text-[#39FF14] transition-colors leading-snug truncate">
                                {badge?.title || badgeId}
                              </span>
                              <span 
                                className="text-[9px] font-mono font-bold uppercase tracking-wider mt-0.5 inline-block w-fit px-1.5 py-0.5 rounded"
                                style={{ 
                                  color: badgeColor, 
                                  backgroundColor: `${badgeColor}18`,
                                  borderColor: `${badgeColor}30` 
                                }}
                              >
                                {badge?.rarity || badge?.category || "Special"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              <div className="pt-2">
                <button
                  onClick={() => setSelectedMember(null)}
                  className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-colors border border-white/10"
                >
                  Close Profile
                </button>
              </div>
            </motion.div>
          </div>
          );
        })()}
      </AnimatePresence>

      {/* Minimum Level Requirement Modal */}
      <AnimatePresence>
        {levelRestrictionModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-md bg-[#0d0d0d] border border-amber-500/30 rounded-3xl p-6 space-y-5 shadow-[0_0_50px_rgba(245,158,11,0.15)] relative overflow-hidden"
            >
              <button
                onClick={() => setLevelRestrictionModal(null)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.2)] shrink-0">
                  <Lock className="w-6 h-6 text-amber-400 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white tracking-tight">Level Requirement Not Met</h3>
                  <span className="text-[11px] text-amber-400/80 font-mono uppercase tracking-wider font-semibold">
                    Guild Leader Qualification Gate
                  </span>
                </div>
              </div>

              <p className="text-xs text-white/70 leading-relaxed font-sans">
                The leader of <span className="text-white font-bold">[{levelRestrictionModal.guildTag}] {levelRestrictionModal.guildName}</span> requires all members to be at least <span className="text-amber-400 font-bold font-mono">Level {levelRestrictionModal.requiredLevel}</span>.
              </p>

              {/* Level Comparison Metric Box */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.06] text-center">
                  <span className="text-[10px] uppercase font-bold text-white/40 block">Required Level</span>
                  <span className="text-xl font-bold font-mono text-amber-400 block mt-0.5">
                    Lv. {levelRestrictionModal.requiredLevel}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.06] text-center">
                  <span className="text-[10px] uppercase font-bold text-white/40 block">Your Current Level</span>
                  <span className="text-xl font-bold font-mono text-white/80 block mt-0.5">
                    Lv. {levelRestrictionModal.currentLevel}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center gap-2.5 text-xs text-white/50">
                <Flame className="w-4 h-4 text-[#39FF14] shrink-0" />
                <span>Complete focus sprints and earn XP to level up your warrior rank!</span>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setLevelRestrictionModal(null)}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2"
                >
                  <span>Understood</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
