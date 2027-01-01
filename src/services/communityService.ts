import { 
  db, 
  standardDb,
  collection, 
  doc, 
  getDoc,
  getDocs, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  deleteField,
  query, 
  orderBy, 
  onSnapshot,
  handleFirestoreError,
  OperationType,
  Unsubscribe
} from '../firebase';

export interface CommunityMember {
  id: string;
  uniqueId?: string;
  username: string;
  fullName: string;
  avatarUrl?: string;
  level: number;
  xp: number;
  streak: number;
  netFocusMinutes: number;
  detoxScore: number;
  status: "focusing" | "idle" | "break";
  currentTask?: string;
  focusStartedAt?: string;
  badges: string[];
  institution?: string;
  class?: string;
  classGroup?: string;
  subject?: string;
  subjectGroup?: string;
  group?: string;
  year?: string;
  rank?: number;
  updatedAt?: string;
}

export interface CommunityPost {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  avatarUrl?: string;
  timestamp: string;
  type: "milestone" | "reflection" | "challenge_complete" | "general";
  content: string;
  statsHighlight?: {
    label: string;
    value: string;
  };
  reactions: {
    fire: number;
    boost: number;
    shield: number;
    diamond: number;
  };
  userReactions?: string[];
  createdAt?: string;
}

export interface DetoxChallenge {
  id: string;
  title: string;
  description: string;
  category: "Detox" | "Focus" | "Monk Mode" | "Academic";
  daysDuration: number;
  participantsCount: number;
  joined: boolean;
  rewardXp: number;
  badgeRewardId?: string;
  endsInDays: number;
  goal: string;
}

export interface GuildMemberDesk {
  id: string;
  userId?: string;
  username: string;
  fullName: string;
  avatarUrl?: string;
  role?: 'commander' | 'general' | 'major' | 'lieutenant' | 'member' | 'leader' | 'officer';
  isFocusing: boolean;
  focusSecondsToday: number;
  currentSessionSeconds: number;
  currentSubject?: string;
  streak: number;
  level: number;
  cheersCount: number;
  isCurrentUser?: boolean;
  joinedAt?: string;
  updatedAt?: string;
}

export type GuildEmblemShape = "rounded" | "hexagon" | "circle" | "shield";

export interface GuildEmblem {
  icon: "swords" | "dragon" | "shield" | "crown" | "phoenix" | "flame" | "atom" | "caduceus" | "cross" | "skull" | "wolf" | "lion" | "lightning" | "zap" | "titan" | "panther";
  bgGradient: string;
  glowColor: string;
  borderColor: string;
  shape: GuildEmblemShape;
}

export interface GuildStudySchedule {
  label: string;
  startTime: string;
  endTime: string;
}

export const GUILD_EMBLEM_ICONS: { id: GuildEmblem["icon"]; label: string }[] = [
  { id: "phoenix", label: "Phoenix" },
  { id: "dragon", label: "Dragon" },
  { id: "wolf", label: "Wolf" },
  { id: "lion", label: "Lion" },
  { id: "titan", label: "Titan" },
  { id: "panther", label: "Panther" },
  { id: "shield", label: "Spartan" },
  { id: "swords", label: "Blades" },
  { id: "crown", label: "Monarch" },
  { id: "atom", label: "Atom" },
  { id: "caduceus", label: "Medic" },
  { id: "lightning", label: "Bolt" },
];

export const GUILD_EMBLEM_SHAPES: { id: GuildEmblemShape; label: string }[] = [
  { id: "rounded", label: "Rounded" },
  { id: "hexagon", label: "Hexagon" },
  { id: "circle", label: "Circle" },
  { id: "shield", label: "Shield" },
];

export interface Guild {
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
  createdAt?: string;
  updatedAt?: string;
}

export const EMBLEM_PALETTES = [
  {
    theme: "cmyk-cyan",
    bgGradient: "from-[#00F0FF]/20 via-[#0a0a0a] to-[#041d24]",
    glowColor: "#00F0FF",
    borderColor: "rgba(0, 240, 255, 0.4)",
  },
  {
    theme: "cmyk-magenta",
    bgGradient: "from-[#FF007F]/20 via-[#0a0a0a] to-[#240414]",
    glowColor: "#FF007F",
    borderColor: "rgba(255, 0, 127, 0.4)",
  },
  {
    theme: "cmyk-yellow",
    bgGradient: "from-[#FFE600]/20 via-[#0a0a0a] to-[#241e04]",
    glowColor: "#FFE600",
    borderColor: "rgba(255, 230, 0, 0.4)",
  },
  {
    theme: "cmyk-cyan-yellow",
    bgGradient: "from-[#00FF66]/20 via-[#0a0a0a] to-[#042413]",
    glowColor: "#00FF66",
    borderColor: "rgba(0, 255, 102, 0.4)",
  },
  {
    theme: "cmyk-cyan-magenta",
    bgGradient: "from-[#8A2BE2]/20 via-[#0a0a0a] to-[#170424]",
    glowColor: "#8A2BE2",
    borderColor: "rgba(138, 43, 226, 0.4)",
  },
  {
    theme: "cmyk-magenta-yellow",
    bgGradient: "from-[#FF5500]/20 via-[#0a0a0a] to-[#240c04]",
    glowColor: "#FF5500",
    borderColor: "rgba(255, 85, 0, 0.4)",
  },
  {
    theme: "cmyk-key-carbon",
    bgGradient: "from-slate-800/40 via-[#0a0a0a] to-zinc-950",
    glowColor: "#E2E8F0",
    borderColor: "rgba(226, 232, 240, 0.3)",
  }
];

export function generateGuildEmblem(name: string, category: string = "General", tag: string = ""): GuildEmblem {
  const seedStr = `${name || 'Guild'}_${category}_${tag}`.toLowerCase();
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = ((hash << 5) - hash) + seedStr.charCodeAt(i);
    hash |= 0;
  }
  const positiveHash = Math.abs(hash);

  // Category-specific iconic bias favoring bold esports mascot crests
  let icon: GuildEmblem["icon"] = "titan";
  if (category === "Engineering") {
    const engIcons: GuildEmblem["icon"][] = ["titan", "wolf", "dragon", "phoenix"];
    icon = engIcons[positiveHash % engIcons.length];
  } else if (category === "Medical") {
    const medIcons: GuildEmblem["icon"][] = ["phoenix", "lion", "caduceus", "wolf"];
    icon = medIcons[positiveHash % medIcons.length];
  } else if (category === "HSC") {
    const hscIcons: GuildEmblem["icon"][] = ["dragon", "panther", "phoenix", "wolf"];
    icon = hscIcons[positiveHash % hscIcons.length];
  } else if (category === "Varsity") {
    const varIcons: GuildEmblem["icon"][] = ["lion", "titan", "panther", "dragon"];
    icon = varIcons[positiveHash % varIcons.length];
  } else {
    const allIcons: GuildEmblem["icon"][] = ["phoenix", "dragon", "wolf", "lion", "titan", "panther"];
    icon = allIcons[positiveHash % allIcons.length];
  }

  const palette = EMBLEM_PALETTES[positiveHash % EMBLEM_PALETTES.length];

  return {
    icon,
    bgGradient: palette.bgGradient,
    glowColor: palette.glowColor,
    borderColor: palette.borderColor,
    shape: "rounded"
  };
}

export interface GuildCheer {
  id: string;
  sender: string;
  text: string;
  time: string;
  emoji: string;
  createdAt?: string;
}

/**
 * Recursively strips undefined fields from an object so Firestore doesn't reject it with:
 * "Function setDoc() called with invalid data. Unsupported field value: undefined"
 */
export function cleanFirestoreData<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (
    obj instanceof Date ||
    (typeof obj === 'object' && ('_methodName' in (obj as any) || typeof (obj as any).toMillis === 'function'))
  ) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj
      .filter((item) => item !== undefined)
      .map((item) => (typeof item === 'object' && item !== null ? cleanFirestoreData(item) : item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = (typeof value === 'object' && value !== null) ? cleanFirestoreData(value) : value;
      }
    }
    return cleaned as T;
  }
  return obj;
}

// Helper to choose active firestore instance
const getFirestoreInstance = () => db || standardDb;

export const INITIAL_GUILDS: Guild[] = [
  {
    id: "g1",
    name: "BUET Pioneers",
    tag: "BUET",
    emblem: {
      icon: "atom",
      bgGradient: "from-[#00F0FF]/20 via-[#0a0a0a] to-[#041d24]",
      glowColor: "#00F0FF",
      borderColor: "rgba(0, 240, 255, 0.4)",
      shape: "rounded"
    },
    description: "Dedicated to intense problem solving, higher mathematics, and hardcore engineering entrance prep.",
    leader: "Tanvir Hasan",
    membersCount: 48,
    maxMembers: 50,
    level: 12,
    rank: 1,
    totalXp: 184500,
    weeklyGoalHours: 350,
    joined: false,
    memberUserIds: ["Tanvir Hasan"],
    category: "Engineering",
    perks: "+10% Focus XP Buff & BUET Question Bank"
  },
  {
    id: "g2",
    name: "DMC Medicos Syndicate",
    tag: "DMC",
    emblem: {
      icon: "caduceus",
      bgGradient: "from-[#FF007F]/20 via-[#0a0a0a] to-[#240414]",
      glowColor: "#FF007F",
      borderColor: "rgba(255, 0, 127, 0.4)",
      shape: "rounded"
    },
    description: "Daily biology memorization, medical question bank mastery, and zero-distraction grinds.",
    leader: "Nabila Tabassum",
    membersCount: 42,
    maxMembers: 50,
    level: 10,
    rank: 2,
    totalXp: 162000,
    weeklyGoalHours: 320,
    joined: false,
    memberUserIds: ["Nabila Tabassum"],
    category: "Medical",
    perks: "+8% Bio Mastery Buff & Med Flashcards"
  },
  {
    id: "g3",
    name: "Apex Scholars (DU Ka)",
    tag: "APEX",
    emblem: {
      icon: "crown",
      bgGradient: "from-[#FFE600]/20 via-[#0a0a0a] to-[#241e04]",
      glowColor: "#FFE600",
      borderColor: "rgba(255, 230, 0, 0.4)",
      shape: "rounded"
    },
    description: "Pure science champions competing for top national varsity ranks with disciplined routines.",
    leader: "Farhan Ahmed",
    membersCount: 36,
    maxMembers: 50,
    level: 8,
    rank: 3,
    totalXp: 139200,
    weeklyGoalHours: 280,
    joined: false,
    memberUserIds: ["Farhan Ahmed"],
    category: "Varsity",
    perks: "+5% Daily Streak Protection"
  },
  {
    id: "g4",
    name: "Monk Mode Elite",
    tag: "MONK",
    emblem: {
      icon: "dragon",
      bgGradient: "from-[#FF5500]/20 via-[#0a0a0a] to-[#240c04]",
      glowColor: "#FF5500",
      borderColor: "rgba(255, 85, 0, 0.4)",
      shape: "rounded"
    },
    description: "Strict dopamine detox, 6+ hours daily net focus, and extreme discipline for HSC 2026.",
    leader: "Sabbir Hossain",
    membersCount: 29,
    maxMembers: 30,
    level: 7,
    rank: 4,
    totalXp: 118400,
    weeklyGoalHours: 250,
    joined: false,
    memberUserIds: ["Sabbir Hossain"],
    category: "HSC",
    perks: "Exclusive Monk Mode Audio & Emblems"
  }
];

export const INITIAL_MEMBERS: CommunityMember[] = [
  {
    id: "user_top_1",
    username: "arif_focus",
    fullName: "Arif Rahman",
    level: 19,
    xp: 9450,
    streak: 42,
    netFocusMinutes: 2840,
    detoxScore: 98,
    status: "focusing",
    currentTask: "Advanced Physics Chapter 4 - Thermodynamics",
    badges: ["f1", "f2", "f3", "f4", "h1", "h3"],
    institution: "BUET",
    class: "Undergraduate (1st Year)",
    subject: "Computer Science & Engineering",
    year: "Batch 2024"
  },
  {
    id: "user_top_2",
    username: "nabil_detox",
    fullName: "Nabil Khan",
    level: 16,
    xp: 7820,
    streak: 31,
    netFocusMinutes: 2310,
    detoxScore: 94,
    status: "focusing",
    currentTask: "Monk Mode 4h Sprint - Organic Chemistry",
    badges: ["f1", "f2", "f5", "h2"],
    institution: "Notre Dame College",
    class: "Class 12 / HSC",
    subject: "Science (Engineering Prep)",
    year: "HSC 2026"
  },
  {
    id: "user_top_3",
    username: "sadia_study",
    fullName: "Sadia Islam",
    level: 15,
    xp: 7100,
    streak: 28,
    netFocusMinutes: 2150,
    detoxScore: 96,
    status: "idle",
    badges: ["f1", "f3", "h1", "h4"],
    institution: "Viqarunnisa Noon School & College",
    class: "Class 12 / HSC",
    subject: "Science (Pre-Medical)",
    year: "HSC 2025"
  },
  {
    id: "user_top_4",
    username: "tanvir_code",
    fullName: "Tanvir Ahmed",
    level: 13,
    xp: 6200,
    streak: 19,
    netFocusMinutes: 1890,
    detoxScore: 91,
    status: "focusing",
    currentTask: "Calculus Deep Flow Session",
    badges: ["f1", "f2", "h2"],
    institution: "Dhaka College",
    class: "Class 12 / HSC",
    subject: "Science (Higher Math)",
    year: "HSC 2026"
  },
  {
    id: "user_top_5",
    username: "fariha_monk",
    fullName: "Fariha Noor",
    level: 12,
    xp: 5800,
    streak: 15,
    netFocusMinutes: 1640,
    detoxScore: 89,
    status: "break",
    badges: ["f1", "h1"],
    institution: "Holy Cross College",
    class: "Class 11",
    subject: "Science",
    year: "HSC 2025"
  }
];

export const INITIAL_CHALLENGES: DetoxChallenge[] = [
  {
    id: "c1",
    title: "7-Day Social Media Blackout",
    description: "Zero minutes on blocked dopamine-trap domains. Complete 5 daily focus logs without distraction strikes.",
    category: "Monk Mode",
    daysDuration: 7,
    participantsCount: 428,
    joined: true,
    rewardXp: 1200,
    badgeRewardId: "f3",
    endsInDays: 3,
    goal: "0 Distraction Strikes"
  },
  {
    id: "c2",
    title: "50-Hour Weekly Focus Marathon",
    description: "Accumulate at least 50 hours of verified Net Focus Time across 7 days.",
    category: "Focus",
    daysDuration: 7,
    participantsCount: 312,
    joined: false,
    rewardXp: 2000,
    badgeRewardId: "f4",
    endsInDays: 5,
    goal: "50h Verified Focus"
  },
  {
    id: "c3",
    title: "Syllabus Mastery Sprint",
    description: "Complete 10 subtopics in your Academic Hub with 100% confidence rating.",
    category: "Academic",
    daysDuration: 14,
    participantsCount: 567,
    joined: false,
    rewardXp: 1500,
    badgeRewardId: "f2",
    endsInDays: 11,
    goal: "10 Topics Mastered"
  }
];

export const INITIAL_POSTS: CommunityPost[] = [
  {
    id: "p1",
    userId: "user_top_1",
    username: "arif_focus",
    fullName: "Arif Rahman",
    timestamp: "12m ago",
    type: "milestone",
    content: "Just crossed 40 consecutive days of Monk Mode! Unlocked 'The Architect' badge. The hardest part was the first 4 days of social media withdrawal — after that, neural clarity took over.",
    statsHighlight: {
      label: "Detox Streak",
      value: "42 Days"
    },
    reactions: { fire: 34, boost: 18, shield: 12, diamond: 9 }
  },
  {
    id: "p2",
    userId: "user_top_2",
    username: "nabil_detox",
    fullName: "Nabil Khan",
    timestamp: "1h ago",
    type: "reflection",
    content: "Entered a 4-hour uninterrupted study block for HSC Organic Chemistry. Depex Mode and Ambient Rain sound kept my focus score locked at 98%. Let's push today!",
    statsHighlight: {
      label: "Net Focus",
      value: "4h 15m"
    },
    reactions: { fire: 22, boost: 15, shield: 8, diamond: 5 }
  }
];

/* =========================================================================
   1. Community Posts (Feed)
   ========================================================================= */

export async function fetchPostsFromFirebase(): Promise<CommunityPost[]> {
  const firestore = getFirestoreInstance();
  const path = "community_posts";
  try {
    const q = query(collection(firestore, path));
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      // Seed initial posts to Firebase
      for (const p of INITIAL_POSTS) {
        await setDoc(doc(firestore, path, p.id), cleanFirestoreData({
          ...p,
          createdAt: new Date().toISOString()
        }));
      }
      return INITIAL_POSTS;
    }

    const posts: CommunityPost[] = [];
    snapshot.forEach(docSnap => {
      posts.push({ id: docSnap.id, ...(docSnap.data() as Omit<CommunityPost, "id">) });
    });

    // Sort by createdAt / timestamp descending
    posts.sort((a, b) => {
      const timeA = new Date(a.createdAt || a.timestamp).getTime() || 0;
      const timeB = new Date(b.createdAt || b.timestamp).getTime() || 0;
      return timeB - timeA;
    });

    return posts;
  } catch (error) {
    console.error("[Community] fetchPosts error:", error);
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToCommunityPosts(
  onUpdate: (posts: CommunityPost[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const firestore = getFirestoreInstance();
  const path = "community_posts";
  
  return onSnapshot(
    collection(firestore, path),
    (snapshot) => {
      if (snapshot.empty) {
        // Provide initial posts if not seeded yet
        onUpdate(INITIAL_POSTS);
        return;
      }
      const posts: CommunityPost[] = [];
      snapshot.forEach(docSnap => {
        posts.push({ id: docSnap.id, ...(docSnap.data() as Omit<CommunityPost, "id">) });
      });

      posts.sort((a, b) => {
        const timeA = new Date(a.createdAt || a.timestamp).getTime() || 0;
        const timeB = new Date(b.createdAt || b.timestamp).getTime() || 0;
        return timeB - timeA;
      });

      onUpdate(posts);
    },
    (error) => {
      console.error("[Community] onSnapshot posts error:", error);
      onError?.(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function createPostInFirebase(newPost: Omit<CommunityPost, "id"> & { id?: string }): Promise<CommunityPost> {
  const firestore = getFirestoreInstance();
  const path = "community_posts";
  try {
    const postId = newPost.id || `post_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const postPayload = cleanFirestoreData({
      ...newPost,
      id: postId,
      createdAt: new Date().toISOString()
    });
    await setDoc(doc(firestore, path, postId), postPayload);
    return postPayload;
  } catch (error) {
    console.error("[Community] createPost error:", error);
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePostReactionsInFirebase(
  postId: string, 
  reactions: CommunityPost["reactions"], 
  userReactions: string[],
  fallbackPost?: Partial<CommunityPost>
): Promise<void> {
  const firestore = getFirestoreInstance();
  const path = `community_posts/${postId}`;
  try {
    const existing = INITIAL_POSTS.find(p => p.id === postId) || {};
    await setDoc(doc(firestore, "community_posts", postId), cleanFirestoreData({
      ...existing,
      ...(fallbackPost || {}),
      reactions,
      userReactions,
      updatedAt: new Date().toISOString()
    }), { merge: true });
  } catch (error) {
    console.error("[Community] updatePostReactions error:", error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* =========================================================================
   2. Community Challenges
   ========================================================================= */

export async function fetchChallengesFromFirebase(): Promise<DetoxChallenge[]> {
  const firestore = getFirestoreInstance();
  const path = "community_challenges";
  try {
    const snapshot = await getDocs(collection(firestore, path));
    
    if (snapshot.empty) {
      // Seed initial challenges
      for (const c of INITIAL_CHALLENGES) {
        await setDoc(doc(firestore, path, c.id), cleanFirestoreData(c), { merge: true });
      }
      return INITIAL_CHALLENGES;
    }

    const challenges: DetoxChallenge[] = [];
    snapshot.forEach(docSnap => {
      challenges.push({ id: docSnap.id, ...(docSnap.data() as Omit<DetoxChallenge, "id">) });
    });
    return challenges;
  } catch (error) {
    console.error("[Community] fetchChallenges error:", error);
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToCommunityChallenges(
  onUpdate: (challenges: DetoxChallenge[]) => void
): Unsubscribe {
  const firestore = getFirestoreInstance();
  const path = "community_challenges";

  return onSnapshot(
    collection(firestore, path),
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(INITIAL_CHALLENGES);
        (async () => {
          try {
            for (const c of INITIAL_CHALLENGES) {
              await setDoc(doc(firestore, path, c.id), cleanFirestoreData(c), { merge: true });
            }
          } catch (e) {
            console.warn("[Community] auto-seed challenges error:", e);
          }
        })();
        return;
      }
      const challenges: DetoxChallenge[] = [];
      snapshot.forEach(docSnap => {
        challenges.push({ id: docSnap.id, ...(docSnap.data() as Omit<DetoxChallenge, "id">) });
      });
      onUpdate(challenges);
    },
    (error) => {
      console.error("[Community] onSnapshot challenges error:", error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function updateChallengeParticipationInFirebase(
  challengeId: string, 
  joined: boolean, 
  participantsCount: number,
  fallbackChallenge?: Partial<DetoxChallenge>
): Promise<void> {
  const firestore = getFirestoreInstance();
  const path = `community_challenges/${challengeId}`;
  try {
    const existing = INITIAL_CHALLENGES.find(c => c.id === challengeId) || {};
    await setDoc(doc(firestore, "community_challenges", challengeId), cleanFirestoreData({
      ...existing,
      ...(fallbackChallenge || {}),
      id: challengeId,
      joined,
      participantsCount,
      updatedAt: new Date().toISOString()
    }), { merge: true });
  } catch (error) {
    console.error("[Community] updateChallengeParticipation error:", error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* =========================================================================
   3. Guilds & Guild Study Rooms
   ========================================================================= */

export async function fetchGuildsFromFirebase(): Promise<Guild[]> {
  const firestore = getFirestoreInstance();
  const path = "guilds";
  try {
    const snapshot = await getDocs(collection(firestore, path));
    
    if (snapshot.empty) {
      // Seed initial guilds
      for (const g of INITIAL_GUILDS) {
        await setDoc(doc(firestore, path, g.id), cleanFirestoreData({
          ...g,
          createdAt: new Date().toISOString()
        }), { merge: true });
      }
      return INITIAL_GUILDS;
    }

    const guilds: Guild[] = [];
    snapshot.forEach(docSnap => {
      guilds.push({ id: docSnap.id, ...(docSnap.data() as Omit<Guild, "id">) });
    });

    guilds.sort((a, b) => (a.rank || 99) - (b.rank || 99));
    return guilds;
  } catch (error) {
    console.error("[Community] fetchGuilds error:", error);
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToGuilds(
  onUpdate: (guilds: Guild[]) => void
): Unsubscribe {
  const firestore = getFirestoreInstance();
  const path = "guilds";

  return onSnapshot(
    collection(firestore, path),
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(INITIAL_GUILDS);
        (async () => {
          try {
            for (const g of INITIAL_GUILDS) {
              await setDoc(doc(firestore, path, g.id), cleanFirestoreData({
                ...g,
                createdAt: new Date().toISOString()
              }), { merge: true });
            }
          } catch (e) {
            console.warn("[Community] auto-seed guilds error:", e);
          }
        })();
        return;
      }
      const guilds: Guild[] = [];
      snapshot.forEach(docSnap => {
        guilds.push({ id: docSnap.id, ...(docSnap.data() as Omit<Guild, "id">) });
      });
      guilds.sort((a, b) => (a.rank || 99) - (b.rank || 99));
      onUpdate(guilds);
    },
    (error) => {
      console.error("[Community] onSnapshot guilds error:", error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function createGuildInFirebase(newGuild: Guild): Promise<Guild> {
  const firestore = getFirestoreInstance();
  const path = `guilds/${newGuild.id}`;
  try {
    const leaderKey = (newGuild.leader || "Leader").trim();
    const leaderDeskId = `desk_leader_${leaderKey.replace(/\s+/g, '_').toLowerCase()}`;
    const existingMemberIds = Array.isArray(newGuild.memberUserIds) ? newGuild.memberUserIds : [];
    const mergedMemberIds = Array.from(new Set([leaderKey, ...existingMemberIds].filter(Boolean)));
    const payload = cleanFirestoreData({
      ...newGuild,
      memberUserIds: mergedMemberIds,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    await setDoc(doc(firestore, "guilds", newGuild.id), payload, { merge: true });

    // Seed leader desk in guilds/${newGuild.id}/members
    const leaderDesk: GuildMemberDesk = {
      id: leaderDeskId,
      userId: `user_${leaderKey.replace(/\s+/g, '_').toLowerCase()}`,
      username: leaderKey,
      fullName: leaderKey,
      role: 'leader',
      isFocusing: false,
      focusSecondsToday: 21600,
      currentSessionSeconds: 0,
      currentSubject: "Guild Mission",
      streak: 5,
      level: 1,
      cheersCount: 15,
      joinedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(firestore, "guilds", newGuild.id, "members", leaderDeskId), cleanFirestoreData(leaderDesk), { merge: true });

    return payload;
  } catch (error) {
    console.error("[Community] createGuild error:", error);
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGuildMembershipInFirebase(
  guildId: string, 
  joined: boolean, 
  membersCount: number,
  fallbackGuild?: Partial<Guild>
): Promise<void> {
  const firestore = getFirestoreInstance();
  const path = `guilds/${guildId}`;
  try {
    const existing = INITIAL_GUILDS.find(g => g.id === guildId) || {};
    await setDoc(doc(firestore, "guilds", guildId), cleanFirestoreData({
      ...existing,
      ...(fallbackGuild || {}),
      id: guildId,
      membersCount,
      updatedAt: new Date().toISOString()
    }), { merge: true });
  } catch (error) {
    console.error("[Community] updateGuildMembership error:", error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Subscribe to real-time desks / members of a specific Guild
export function subscribeToGuildMembers(
  guildId: string,
  guildLeaderName: string,
  onUpdate: (desks: GuildMemberDesk[]) => void
): Unsubscribe {
  const firestore = getFirestoreInstance();
  const path = `guilds/${guildId}/members`;

  return onSnapshot(
    collection(firestore, "guilds", guildId, "members"),
    async (snapshot) => {
      const cleanLeader = (guildLeaderName || "").trim();
      const leaderDeskId = cleanLeader ? `desk_leader_${cleanLeader.replace(/\s+/g, '_').toLowerCase()}` : "desk_leader";

      // Read parent guild document to access memberRoles mapping as resilient backup
      let memberRolesMap: Record<string, string> = {};
      try {
        const guildSnap = await getDoc(doc(firestore, "guilds", guildId));
        if (guildSnap.exists()) {
          memberRolesMap = (guildSnap.data()?.memberRoles as Record<string, string>) || {};
        }
      } catch {}

      if (snapshot.empty) {
        if (cleanLeader) {
          // Automatically seed leader desk to Firestore
          const leaderDesk: GuildMemberDesk = {
            id: leaderDeskId,
            userId: `user_${cleanLeader.replace(/\s+/g, '_').toLowerCase()}`,
            username: cleanLeader,
            fullName: cleanLeader,
            role: 'leader',
            isFocusing: false,
            focusSecondsToday: 21600,
            currentSessionSeconds: 0,
            currentSubject: "Guild Mission",
            streak: 5,
            level: 1,
            cheersCount: 15,
            joinedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          try {
            await setDoc(doc(firestore, "guilds", guildId, "members", leaderDeskId), cleanFirestoreData(leaderDesk), { merge: true });
          } catch (e) {
            console.warn("[Community] Could not auto-seed guild leader desk:", e);
          }
          onUpdate([leaderDesk]);
        } else {
          onUpdate([]);
        }
        return;
      }

      const desks: GuildMemberDesk[] = [];
      let foundLeader = false;

      snapshot.forEach(docSnap => {
        const data = docSnap.data() as GuildMemberDesk;
        // Clean up legacy dummy placeholders
        if (docSnap.id === "desk_you" || data.username === "you" || data.username === "Leader") {
          if (cleanLeader && cleanLeader.toLowerCase() !== "leader") {
            deleteDoc(doc(firestore, "guilds", guildId, "members", docSnap.id)).catch(() => {});
            return;
          }
        }

        const isThisLeader = Boolean(
          cleanLeader && (
            data.username?.toLowerCase() === cleanLeader.toLowerCase() ||
            data.fullName?.toLowerCase() === cleanLeader.toLowerCase()
          )
        );

        if (isThisLeader) {
          foundLeader = true;
        }

        // Recover assigned military rank from desk data, parent guild doc, or local cache
        const localRank = 
          localStorage.getItem(`byd_guild_role_${guildId}_${docSnap.id}`) ||
          (data.username ? localStorage.getItem(`byd_guild_role_${guildId}_${data.username.toLowerCase()}`) : null) ||
          (data.userId ? localStorage.getItem(`byd_guild_role_${guildId}_${data.userId}`) : null);

        const parentGuildRank = 
          memberRolesMap[docSnap.id] ||
          (data.username ? memberRolesMap[data.username.toLowerCase()] : null) ||
          (data.userId ? memberRolesMap[data.userId] : null);

        const resolvedRole = isThisLeader 
          ? 'leader' 
          : (data.role && data.role !== 'member' ? data.role : (parentGuildRank || localRank || data.role || 'member'));

        desks.push({ 
          ...data, 
          id: docSnap.id,
          role: resolvedRole as any
        });
      });

      // If leader is specified and was NOT present in the subcollection, seed leader desk!
      if (!foundLeader && cleanLeader && cleanLeader.toLowerCase() !== "leader") {
        const leaderDesk: GuildMemberDesk = {
          id: leaderDeskId,
          userId: `user_${cleanLeader.replace(/\s+/g, '_').toLowerCase()}`,
          username: cleanLeader,
          fullName: cleanLeader,
          role: 'leader',
          isFocusing: false,
          focusSecondsToday: 21600,
          currentSessionSeconds: 0,
          currentSubject: "Guild Mission",
          streak: 5,
          level: 1,
          cheersCount: 15,
          joinedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        desks.unshift(leaderDesk);
        setDoc(doc(firestore, "guilds", guildId, "members", leaderDeskId), cleanFirestoreData(leaderDesk), { merge: true }).catch(() => {});
      }

      // Sort: leader first, then active focusing members, then alphabetically
      desks.sort((a, b) => {
        const isALeader = a.role === 'leader' || (cleanLeader && a.username?.toLowerCase() === cleanLeader.toLowerCase());
        const isBLeader = b.role === 'leader' || (cleanLeader && b.username?.toLowerCase() === cleanLeader.toLowerCase());
        if (isALeader && !isBLeader) return -1;
        if (!isALeader && isBLeader) return 1;
        if (a.isFocusing && !b.isFocusing) return -1;
        if (!a.isFocusing && b.isFocusing) return 1;
        return (a.username || a.fullName || "").localeCompare(b.username || b.fullName || "");
      });

      onUpdate(desks);
    },
    (error) => {
      console.error("[Community] onSnapshot guild members error:", error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// Join a Guild: adds user desk to subcollection and updates memberUserIds
export async function joinGuildInFirebase(
  guildId: string,
  user: {
    id: string;
    username: string;
    fullName: string;
    avatarUrl?: string;
    level?: number;
    streak?: number;
    totalNetFocusTime?: number;
    isFocusing?: boolean;
    role?: 'commander' | 'general' | 'major' | 'lieutenant' | 'member' | 'leader' | 'officer';
  }
): Promise<void> {
  const firestore = getFirestoreInstance();
  const cleanUsername = (user.username || user.fullName || "Warrior").trim();
  const deskId = `desk_${cleanUsername.replace(/\s+/g, '_').toLowerCase()}`;

  // Resilient role preservation: Check Firestore desk & parent guild doc before defaulting to member
  let preservedRole: GuildMemberDesk['role'] = user.role || 'member';
  try {
    const existingDeskSnap = await getDoc(doc(firestore, "guilds", guildId, "members", deskId));
    if (existingDeskSnap.exists()) {
      const existingData = existingDeskSnap.data() as GuildMemberDesk;
      if (existingData?.role && existingData.role !== 'member') {
        preservedRole = existingData.role;
      }
    } else {
      const guildSnap = await getDoc(doc(firestore, "guilds", guildId));
      if (guildSnap.exists()) {
        const roles = (guildSnap.data()?.memberRoles as Record<string, string>) || {};
        const savedRole = roles[deskId] || roles[cleanUsername.toLowerCase()] || roles[user.id];
        if (savedRole && savedRole !== 'member') {
          preservedRole = savedRole as any;
        }
      }
    }
  } catch {}

  // Check local cache if still 'member'
  if (preservedRole === 'member') {
    const localRole = 
      localStorage.getItem(`byd_guild_role_${guildId}_${deskId}`) ||
      localStorage.getItem(`byd_guild_role_${guildId}_${cleanUsername.toLowerCase()}`) ||
      (user.id ? localStorage.getItem(`byd_guild_role_${guildId}_${user.id}`) : null);
    if (localRole && localRole !== 'member') {
      preservedRole = localRole as any;
    }
  }

  const memberDesk: GuildMemberDesk = {
    id: deskId,
    userId: user.id || deskId,
    username: cleanUsername,
    fullName: user.fullName || cleanUsername,
    avatarUrl: user.avatarUrl || "",
    role: preservedRole,
    isFocusing: Boolean(user.isFocusing),
    focusSecondsToday: user.totalNetFocusTime || 0,
    currentSessionSeconds: 0,
    currentSubject: "Deep Focus Session",
    streak: user.streak || 1,
    level: user.level || 1,
    cheersCount: 0,
    joinedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  try {
    // 1. Add desk in guilds/${guildId}/members
    await setDoc(doc(firestore, "guilds", guildId, "members", deskId), cleanFirestoreData(memberDesk), { merge: true });

    // 2. Update guild doc membersCount and memberUserIds
    const guildRef = doc(firestore, "guilds", guildId);
    const snap = await getDoc(guildRef);
    if (snap.exists()) {
      const data = snap.data();
      const currentIds = Array.isArray(data.memberUserIds) ? data.memberUserIds : [];
      const updatedIds = Array.from(new Set([...currentIds, user.id, cleanUsername]));
      await setDoc(guildRef, cleanFirestoreData({
        ...data,
        memberUserIds: updatedIds,
        membersCount: Math.max(updatedIds.length, (data.membersCount || 0) + 1),
        updatedAt: new Date().toISOString()
      }), { merge: true });
    }
  } catch (error) {
    console.error("[Community] joinGuildInFirebase error:", error);
    handleFirestoreError(error, OperationType.WRITE, `guilds/${guildId}`);
  }
}

// Leave a Guild: removes user desk from subcollection and updates memberUserIds
export async function leaveGuildInFirebase(
  guildId: string,
  user: { id?: string; username: string }
): Promise<void> {
  const firestore = getFirestoreInstance();
  const cleanUsername = (user.username || "Warrior").trim();
  const deskId = `desk_${cleanUsername.replace(/\s+/g, '_').toLowerCase()}`;
  try {
    // 1. Remove desk from subcollection
    await deleteDoc(doc(firestore, "guilds", guildId, "members", deskId));

    // 2. Update guild doc
    const guildRef = doc(firestore, "guilds", guildId);
    const snap = await getDoc(guildRef);
    if (snap.exists()) {
      const data = snap.data();
      const currentIds = Array.isArray(data.memberUserIds) ? data.memberUserIds : [];
      const updatedIds = currentIds.filter((id: string) => id !== user.id && id !== cleanUsername);
      await setDoc(guildRef, cleanFirestoreData({
        ...data,
        memberUserIds: updatedIds,
        membersCount: Math.max(1, updatedIds.length),
        updatedAt: new Date().toISOString()
      }), { merge: true });
    }
  } catch (error) {
    console.error("[Community] leaveGuildInFirebase error:", error);
    handleFirestoreError(error, OperationType.WRITE, `guilds/${guildId}`);
  }
}

// Kick a Guild Member (Guild Leader Authority)
export async function kickGuildMemberInFirebase(
  guildId: string,
  memberDeskId: string,
  memberUsername: string,
  memberUserId?: string
): Promise<void> {
  const firestore = getFirestoreInstance();
  try {
    // 1. Remove member desk from subcollection
    await deleteDoc(doc(firestore, "guilds", guildId, "members", memberDeskId));

    // 2. Remove member ID/username from parent guild doc
    const guildRef = doc(firestore, "guilds", guildId);
    const snap = await getDoc(guildRef);
    if (snap.exists()) {
      const data = snap.data();
      const currentIds = Array.isArray(data.memberUserIds) ? data.memberUserIds : [];
      const updatedIds = currentIds.filter((id: string) => 
        id !== memberUserId && 
        id !== memberUsername && 
        id !== memberDeskId &&
        id.toLowerCase() !== memberUsername.toLowerCase()
      );
      await setDoc(guildRef, cleanFirestoreData({
        ...data,
        memberUserIds: updatedIds,
        membersCount: Math.max(1, updatedIds.length),
        updatedAt: new Date().toISOString()
      }), { merge: true });
    }
  } catch (error) {
    console.error("[Community] kickGuildMemberInFirebase error:", error);
    handleFirestoreError(error, OperationType.DELETE, `guilds/${guildId}/members/${memberDeskId}`);
  }
}

// Assign Rank / Role to a Guild Member (Leader Authority)
export async function updateGuildMemberRoleInFirebase(
  guildId: string,
  memberDeskId: string,
  role: 'commander' | 'general' | 'major' | 'lieutenant' | 'member' | 'leader' | 'officer',
  memberUsername?: string,
  memberUserId?: string
): Promise<void> {
  const firestore = getFirestoreInstance();
  const cleanUsername = (memberUsername || "").trim();
  const deskIdsToUpdate = new Set<string>();
  if (memberDeskId) deskIdsToUpdate.add(memberDeskId);
  if (cleanUsername) {
    deskIdsToUpdate.add(`desk_${cleanUsername.replace(/\s+/g, '_').toLowerCase()}`);
  }

  try {
    // 1. Update desk in guilds/${guildId}/members
    for (const dId of deskIdsToUpdate) {
      await setDoc(doc(firestore, "guilds", guildId, "members", dId), cleanFirestoreData({
        role,
        updatedAt: new Date().toISOString()
      }), { merge: true });
    }

    // 2. Persist in parent guild doc's memberRoles mapping for global multi-client lookup
    const guildRef = doc(firestore, "guilds", guildId);
    const guildSnap = await getDoc(guildRef).catch(() => null);
    if (guildSnap && guildSnap.exists()) {
      const gData = guildSnap.data();
      const currentRoles = (typeof gData.memberRoles === 'object' && gData.memberRoles !== null) ? gData.memberRoles : {};
      const updatedRoles = {
        ...currentRoles,
        [memberDeskId]: role,
        ...(cleanUsername ? { [cleanUsername.toLowerCase()]: role } : {}),
        ...(memberUserId ? { [memberUserId]: role } : {})
      };
      await setDoc(guildRef, cleanFirestoreData({
        memberRoles: updatedRoles,
        updatedAt: new Date().toISOString()
      }), { merge: true });
    }

    // 3. Update community_members collection if applicable
    if (memberUserId || cleanUsername) {
      const cMemberId = memberUserId || `user_${cleanUsername.replace(/\s+/g, '_').toLowerCase()}`;
      await setDoc(doc(firestore, "community_members", cMemberId), cleanFirestoreData({
        guildId,
        guildRole: role,
        updatedAt: new Date().toISOString()
      }), { merge: true }).catch(() => {});
    }

    // 4. Update local storage for immediate persistence on current device
    try {
      localStorage.setItem(`byd_guild_role_${guildId}_${memberDeskId}`, role);
      if (cleanUsername) {
        localStorage.setItem(`byd_guild_role_${guildId}_${cleanUsername.toLowerCase()}`, role);
      }
      if (memberUserId) {
        localStorage.setItem(`byd_guild_role_${guildId}_${memberUserId}`, role);
      }
    } catch {}
  } catch (error) {
    console.error("[Community] updateGuildMemberRoleInFirebase error:", error);
    handleFirestoreError(error, OperationType.WRITE, `guilds/${guildId}/members/${memberDeskId}`);
  }
}

// Update Guild Settings & Mission Goals (Leader Authority)
export async function updateGuildSettingsInFirebase(
  guildId: string,
  settings: Partial<Guild>
): Promise<void> {
  const firestore = getFirestoreInstance();
  try {
    const guildRef = doc(firestore, "guilds", guildId);
    await setDoc(guildRef, cleanFirestoreData({
      ...settings,
      updatedAt: new Date().toISOString()
    }), { merge: true });
  } catch (error) {
    console.error("[Community] updateGuildSettingsInFirebase error:", error);
    handleFirestoreError(error, OperationType.WRITE, `guilds/${guildId}`);
  }
}

// Disband / Delete Guild (Guild Leader Authority): Removes all desks, cheers, and deletes guild doc
export async function deleteGuildInFirebase(guildId: string): Promise<void> {
  if (!guildId) return;
  const firestore = getFirestoreInstance();
  const path = `guilds/${guildId}`;

  try {
    // 1. Delete all member desks in subcollection
    const membersSnap = await getDocs(collection(firestore, "guilds", guildId, "members"));
    for (const memberDoc of membersSnap.docs) {
      await deleteDoc(doc(firestore, "guilds", guildId, "members", memberDoc.id)).catch(() => {});
    }

    // 2. Delete all cheers in subcollection
    const cheersSnap = await getDocs(collection(firestore, "guilds", guildId, "cheers"));
    for (const cheerDoc of cheersSnap.docs) {
      await deleteDoc(doc(firestore, "guilds", guildId, "cheers", cheerDoc.id)).catch(() => {});
    }

    // 3. Delete the parent guild document
    await deleteDoc(doc(firestore, path));
  } catch (error) {
    console.error("[Community] deleteGuildInFirebase error:", error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Update focus state of a member in guild desk
export async function updateGuildMemberFocusInFirebase(
  guildId: string,
  username: string,
  isFocusing: boolean,
  focusSecondsToday?: number,
  currentSessionSeconds?: number
): Promise<void> {
  const firestore = getFirestoreInstance();
  const cleanUsername = (username || "").trim();
  if (!cleanUsername || !guildId) return;
  const deskId = `desk_${cleanUsername.replace(/\s+/g, '_').toLowerCase()}`;
  try {
    await setDoc(doc(firestore, "guilds", guildId, "members", deskId), cleanFirestoreData({
      isFocusing,
      ...(focusSecondsToday !== undefined ? { focusSecondsToday } : {}),
      ...(currentSessionSeconds !== undefined ? { currentSessionSeconds } : {}),
      updatedAt: new Date().toISOString()
    }), { merge: true });
  } catch (error) {
    console.warn("[Community] updateGuildMemberFocus error:", error);
  }
}

// Guild Cheers / Study Room Chat
export function subscribeToGuildCheers(
  guildId: string,
  onUpdate: (cheers: GuildCheer[]) => void
): Unsubscribe {
  const firestore = getFirestoreInstance();
  const path = `guilds/${guildId}/cheers`;

  return onSnapshot(
    collection(firestore, "guilds", guildId, "cheers"),
    (snapshot) => {
      const cheers: GuildCheer[] = [];
      snapshot.forEach(docSnap => {
        cheers.push({ id: docSnap.id, ...(docSnap.data() as Omit<GuildCheer, "id">) });
      });
      cheers.sort((a, b) => {
        const timeA = new Date(a.createdAt || 0).getTime();
        const timeB = new Date(b.createdAt || 0).getTime();
        return timeB - timeA;
      });
      onUpdate(cheers);
    },
    (error) => {
      console.error("[Community] onSnapshot guild cheers error:", error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function sendGuildCheerInFirebase(guildId: string, cheer: Omit<GuildCheer, "id">): Promise<void> {
  const firestore = getFirestoreInstance();
  const path = `guilds/${guildId}/cheers`;
  try {
    const cheerId = `cheer_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const payload = cleanFirestoreData({
      ...cheer,
      id: cheerId,
      createdAt: new Date().toISOString()
    });
    await setDoc(doc(firestore, "guilds", guildId, "cheers", cheerId), payload);
  } catch (error) {
    console.error("[Community] sendGuildCheer error:", error);
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/* =========================================================================
   4. Community Members (Leaderboard & Live Pods Presence)
   ========================================================================= */

/**
 * 100% Deterministic multi-tier comparator for leaderboard ranking across all clients
 */
export function compareCommunityMembers(a: CommunityMember, b: CommunityMember): number {
  // 1. Highest XP first
  const xpA = Number(a.xp) || 0;
  const xpB = Number(b.xp) || 0;
  if (xpB !== xpA) return xpB - xpA;

  // 2. Highest Level
  const lvlA = Number(a.level) || 1;
  const lvlB = Number(b.level) || 1;
  if (lvlB !== lvlA) return lvlB - lvlA;

  // 3. More Net Focus Minutes
  const focusA = Number(a.netFocusMinutes) || 0;
  const focusB = Number(b.netFocusMinutes) || 0;
  if (focusB !== focusA) return focusB - focusA;

  // 4. Higher Streak
  const streakA = Number(a.streak) || 0;
  const streakB = Number(b.streak) || 0;
  if (streakB !== streakA) return streakB - streakA;

  // 5. Higher Detox Score
  const scoreA = Number(a.detoxScore) || 0;
  const scoreB = Number(b.detoxScore) || 0;
  if (scoreB !== scoreA) return scoreB - scoreA;

  // 6. 100% Deterministic tie-breaker:
  // Sort alphabetically by clean username / ID so EVERY browser computes the identical rank
  const keyA = (a.username || a.fullName || a.id || "").toLowerCase();
  const keyB = (b.username || b.fullName || b.id || "").toLowerCase();
  return keyA.localeCompare(keyB);
}

export async function fetchMembersFromFirebase(): Promise<CommunityMember[]> {
  const firestore = getFirestoreInstance();
  const path = "community_members";
  try {
    const snapshot = await getDocs(collection(firestore, path));
    
    if (snapshot.empty) {
      // Seed initial members
      for (const m of INITIAL_MEMBERS) {
        await setDoc(doc(firestore, path, m.id), cleanFirestoreData({
          ...m,
          updatedAt: new Date().toISOString()
        }));
      }
      return [...INITIAL_MEMBERS].sort(compareCommunityMembers);
    }

    const members: CommunityMember[] = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data() as any;
      // Filter out and remove legacy dummy "user_you" / "you" placeholder
      if (docSnap.id === "user_you" || data.username === "you") {
        deleteDoc(doc(firestore, path, docSnap.id)).catch(() => {});
        return;
      }
      const actualBadges = Array.isArray(data.equipped_badges)
        ? data.equipped_badges.filter(Boolean)
        : Array.isArray(data.equippedBadges)
        ? data.equippedBadges.filter(Boolean)
        : Array.isArray(data.badges)
        ? data.badges.filter(Boolean)
        : [];

      members.push({
        id: docSnap.id,
        ...(data as Omit<CommunityMember, "id">),
        badges: actualBadges
      });
    });

    members.sort(compareCommunityMembers);
    return members;
  } catch (error) {
    console.error("[Community] fetchMembers error:", error);
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToCommunityMembers(
  onUpdate: (members: CommunityMember[]) => void
): Unsubscribe {
  const firestore = getFirestoreInstance();
  const path = "community_members";

  return onSnapshot(
    collection(firestore, path),
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate([...INITIAL_MEMBERS].sort(compareCommunityMembers));
        return;
      }
      const members: CommunityMember[] = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data() as any;
        // Filter out and clean up legacy dummy "user_you" / "you" placeholder
        if (docSnap.id === "user_you" || data.username === "you") {
          deleteDoc(doc(firestore, path, docSnap.id)).catch(() => {});
          return;
        }
        const actualBadges = Array.isArray(data.equipped_badges)
          ? data.equipped_badges.filter(Boolean)
          : Array.isArray(data.equippedBadges)
          ? data.equippedBadges.filter(Boolean)
          : Array.isArray(data.badges)
          ? data.badges.filter(Boolean)
          : [];

        members.push({
          id: docSnap.id,
          ...(data as Omit<CommunityMember, "id">),
          badges: actualBadges
        });
      });
      members.sort(compareCommunityMembers);
      onUpdate(members);
    },
    (error) => {
      console.error("[Community] onSnapshot members error:", error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function syncMemberPresenceToFirebase(member: CommunityMember): Promise<void> {
  // Never write dummy or unauthenticated mock accounts
  if (!member.id || member.id === "user_you" || member.username === "you") return;
  const firestore = getFirestoreInstance();
  const path = `community_members/${member.id}`;
  try {
    const validBadges = Array.isArray(member.badges) ? member.badges.filter(Boolean) : [];
    const sanitized = cleanFirestoreData({
      ...member,
      badges: validBadges,
      equipped_badges: validBadges,
      updatedAt: new Date().toISOString()
    });
    await setDoc(doc(firestore, "community_members", member.id), sanitized, { merge: true });
  } catch (error) {
    console.error("[Community] syncMemberPresence error:", error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Direct UID lookup in Firestore across community_members and users collections
 */
export async function searchUserByUidInFirebase(searchQuery: string): Promise<CommunityMember | null> {
  const clean = searchQuery.trim();
  if (!clean) return null;
  const firestore = getFirestoreInstance();

  try {
    // 1. Direct match by document ID in community_members
    const directMemberSnap = await getDoc(doc(firestore, "community_members", clean));
    if (directMemberSnap.exists()) {
      const d = directMemberSnap.data() as any;
      return { id: directMemberSnap.id, ...d } as CommunityMember;
    }

    // 2. Direct match by document ID in users collection
    const userDocSnap = await getDoc(doc(firestore, "users", clean));
    if (userDocSnap.exists()) {
      const u = userDocSnap.data() as any;
      return {
        id: userDocSnap.id,
        uniqueId: u.uniqueId || u.unique_id || userDocSnap.id,
        username: u.username || u.profile?.username || clean,
        fullName: u.fullName || u.profile?.fullName || u.name || "Warrior",
        avatarUrl: u.avatarUrl || u.profile?.avatarUrl || "",
        level: u.level || 1,
        xp: u.xp || 0,
        streak: u.streak || 1,
        netFocusMinutes: Math.floor((u.totalNetFocusTime || 0) / 60) || 0,
        detoxScore: u.detoxPercent || 100,
        status: u.isFocusing ? "focusing" : "idle",
        badges: Array.isArray(u.equipped_badges) 
          ? u.equipped_badges.filter(Boolean) 
          : Array.isArray(u.equippedBadges) 
          ? u.equippedBadges.filter(Boolean) 
          : Array.isArray(u.badges) 
          ? u.badges.filter(Boolean) 
          : [],
        institution: u.profile?.institution || u.institution || "BYD Academy",
        year: u.profile?.year || u.year || "HSC"
      };
    }

    // 3. Query users collection by uniqueId or username
    try {
      const usersSnap = await getDocs(collection(firestore, "users"));
      for (const docSnap of usersSnap.docs) {
        const u = docSnap.data() as any;
        const uidVal = (u.uniqueId || u.unique_id || docSnap.id || "").toString().toLowerCase();
        const uname = (u.username || u.profile?.username || "").toString().toLowerCase();
        const qLower = clean.toLowerCase();
        if (uidVal === qLower || uname === qLower || uidVal.includes(qLower) || docSnap.id.toLowerCase() === qLower) {
          return {
            id: docSnap.id,
            uniqueId: u.uniqueId || u.unique_id || docSnap.id,
            username: u.username || u.profile?.username || uname || "warrior",
            fullName: u.fullName || u.profile?.fullName || u.name || "Warrior",
            avatarUrl: u.avatarUrl || u.profile?.avatarUrl || "",
            level: u.level || 1,
            xp: u.xp || 0,
            streak: u.streak || 1,
            netFocusMinutes: Math.floor((u.totalNetFocusTime || 0) / 60) || 0,
            detoxScore: u.detoxPercent || 100,
            status: u.isFocusing ? "focusing" : "idle",
            badges: Array.isArray(u.equipped_badges) 
              ? u.equipped_badges.filter(Boolean) 
              : Array.isArray(u.equippedBadges) 
              ? u.equippedBadges.filter(Boolean) 
              : Array.isArray(u.badges) 
              ? u.badges.filter(Boolean) 
              : [],
            institution: u.profile?.institution || u.institution || "BYD Academy",
            year: u.profile?.year || u.year || "HSC"
          };
        }
      }
    } catch {
      // ignore
    }

    return null;
  } catch (err) {
    console.warn("[Community] searchUserByUid error:", err);
    return null;
  }
}

/**
 * Universal Focus Sync: When any user turns on/off Focus Session anywhere in the app,
 * this function immediately updates Firestore users, community_members, and all joined guilds' member desks!
 */
export async function syncUserFocusToAllGuildsAndCommunityInFirebase(
  userId: string,
  username: string,
  fullName: string,
  isFocusing: boolean,
  totalNetFocusTime: number = 0
): Promise<void> {
  const firestore = getFirestoreInstance();
  const cleanUsername = (username || fullName || "Warrior").trim();
  if (!cleanUsername || cleanUsername === "you") return;
  const deskId = `desk_${cleanUsername.replace(/\s+/g, '_').toLowerCase()}`;

  try {
    const updatedAt = new Date().toISOString();

    // 1. Sync to community_members collection
    const memberDocId = userId || `user_${cleanUsername}`;
    await setDoc(doc(firestore, "community_members", memberDocId), cleanFirestoreData({
      id: memberDocId,
      username: cleanUsername,
      fullName: fullName || cleanUsername,
      status: isFocusing ? "focusing" : "idle",
      isFocusing,
      netFocusMinutes: Math.floor(totalNetFocusTime / 60),
      updatedAt
    }), { merge: true });

    // 2. Sync to users collection
    if (userId) {
      await setDoc(doc(firestore, "users", userId), cleanFirestoreData({
        isFocusing,
        totalNetFocusTime,
        updatedAt,
        updated_at: deleteField()
      }), { merge: true });
    }

    // 3. Find and update all guilds where user is a member
    const guildsSnap = await getDocs(collection(firestore, "guilds"));
    for (const guildDoc of guildsSnap.docs) {
      const gData = guildDoc.data();
      const memberIds = Array.isArray(gData.memberUserIds) ? gData.memberUserIds : [];
      const isMember = memberIds.some((id: string) => 
        id === userId || 
        id?.toLowerCase() === cleanUsername.toLowerCase() ||
        id?.toLowerCase() === fullName.toLowerCase()
      ) || (gData.leader && gData.leader.toLowerCase() === cleanUsername.toLowerCase());

      if (isMember) {
        await setDoc(doc(firestore, "guilds", guildDoc.id, "members", deskId), cleanFirestoreData({
          isFocusing,
          focusSecondsToday: totalNetFocusTime || 0,
          updatedAt
        }), { merge: true });
      }
    }
  } catch (err) {
    console.warn("[Community] syncUserFocusToAllGuildsAndCommunityInFirebase error:", err);
  }
}

