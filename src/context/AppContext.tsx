import React, { createContext, useContext, useState, useEffect, useRef, ReactNode, useCallback, useMemo } from "react";
import { BADGES, HSC_SYLLABUS, HSC_SUBJECT_NAMES, SAMPLE_GUEST_STATE } from "../constants";
import { supabase, localUser } from "../lib/supabase";
import { 
  auth as firebaseAuth, 
  onAuthStateChanged as onFirebaseAuthStateChanged, 
  onIdTokenChanged as onFirebaseIdTokenChanged,
  backupFirebaseAuthSession,
  clearPersistedAuthBackup,
  BYD_EXPLICIT_LOGOUT_KEY,
  BYD_PERSISTED_USER_KEY,
  BYD_PERSISTED_PROFILE_KEY,
  syncItemToFirestore, 
  syncDepexStateInFirestore,
  subscribeToFirestoreUserData,
  signOutFirebase,
  fetchFirestoreCollection,
  fetchFirestoreDoc,
  updateUserGuildAssociation 
} from "../lib/firebase";
import { safeStringify, isUUID, generateId, stringToUUID } from "../lib/utils";
import { logger } from "../lib/logger";
import { queryClient } from "../lib/queryClient";
import { syncAggregatedReportsToFirestore } from "../lib/sessionReports";
import { syncUserFocusToAllGuildsAndCommunityInFirebase } from "../services/communityService";
export interface User {
  id: string;
  email: string;
  uniqueId: string;
  daysActive: number;
  lastActiveDate: string;
  user_metadata: {
    full_name: string;
    username?: string;
    avatar_url?: string;
  };
}

export type ResourceType = "YOUTUBE" | "PDF" | "IMAGE" | "OTHERS";

export interface Resource {
  id: string;
  type: ResourceType;
  title: string;
  url: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
}

export type Priority = "Low" | "Medium" | "High";
export type Status = "To Do" | "In Progress" | "Done";

export interface Task {
  id: string;
  title: string;
  category: string;
  date: string;
  time: string;
  priority: Priority | null;
  reminders: string[];
  status: Status;
}

export interface AcademicSubject {
  id: string;
  name: string;
  progress: number;
}

export interface AcademicSettings {
  examDate: string | null;
  focusSubjectId: string | null;
  prepStartDate: string | null;
}

export interface AcademicRoutine {
  id: string;
  user_id?: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  title: string;
  subject_id: string | null;
  color_type: string;
  is_done: boolean;
}

export interface ChapterResource {
  id: string;
  title: string;
  url: string;
}

export interface AcademicChapter {
  id: string;
  subject_id: string;
  chapter_name: string;
  is_weak: boolean;
  is_important: boolean;
  is_active: boolean;
  read_textbook: boolean;
  watch_class: boolean;
  practice_problems: boolean;
  make_notes: boolean;
  resources: ChapterResource[];
  _timestamp?: number;
}

export interface HealthTargets {
  hydration: string;
  sleep: string;
  footsteps: string;
  calories: string;
  screenTime: string;
}

export interface GuardedWebsite {
  id: string;
  name: string;
  url: string;
  duration: number; // in minutes
  start_time: string | null; // ISO string
  is_active: boolean;
}

interface AppState {
  xp: number;
  level: number;
  totalXP: number;
  streak: number;
  lastStreakDate: string | null;
  consecutiveMissedDays: number;
  streakSeasonStartDate: string | null;
  focusTime: number; // in seconds
  isFocusing: boolean;
  tasksCompleted: number;
  detoxPercent: number;
  physicalFitness: number;
  weeklyRank: string;
  globalRank: string;
  topSkill: string;
  resources: Resource[];
  sessionScores: number[]; // Array of all session detox scores
  focusHistory: any[]; // Last 7 days of focus logs
  healthHistory: any[]; // All health logs for trends
  
  // Health Metrics
  hydrationIntake: number;
  sleepHours: number;
  sleepSessions: number;
  steps: number;
  consumedCalories: number;
  screenTimeHours: number;
  screenTimeMinutes: number;
  healthTargets: HealthTargets;
  
  // Tasks
  tasks: Task[];
  
  // Daily Stats
  totalNetFocusTime: number; // in seconds
  dailyTotalFocusTime: number; // in seconds
  dailyGoalHours: number;
  dailySessions: number;
  lastResetDate: string; // YYYY-MM-DD
  
  // Current Session
  currentSessionDuration: number; // in minutes
  currentSessionId: string | null;
  currentSubjectId: string | null;
  currentSessionResources: ChapterResource[];
  isManualExit: boolean;
  sessionTimeLeft: number;
  sessionDistractionTime: number;
  isSessionDistracted: boolean;
  
  // User Profile
  gender: string;
  
  // Notifications
  notificationsEnabled: boolean;
  notifications: NotificationItem[];

  // Auth
  user: User | null;
  profile: {
    username?: string;
    fullName: string;
    avatarUrl?: string;
    institution?: string;
    class?: string;
    subjectGroup?: string;
    year?: string;
    gender?: string;
  } | null;
  
  // Time Engine
  currentTime: string; // HH:MM
  currentDate: string; // YYYY-MM-DD
  daysActive: number;
  lastSyncTime: string;
  
  // Equipped Badges
  equippedBadges: (string | null)[]; // Array of 3 badge IDs
  unlockedBadgeIds: string[];
  badgeHealth: Record<string, number>;
  lastActivityTimestamp: string;
  
  // Weekly Stats for Badges
  weeklyHistory: {
    netFocusTime: number;
    tasksCompleted: number;
    totalTasks: number;
  }[];
  isSyncing: boolean;
  hasFetchedFocusData: boolean;
  latestMood: { text: string; emoji: string } | null;
  macros: { protein: number; carbs: number; fats: number };
  syncQueue: any[];
  currentSessionStartTime: string | null;
  offlineSyncQueue: any[];
  
  // Academic Hub
  academicSubjects: AcademicSubject[];
  academicSettings: AcademicSettings;
  academicChapters: AcademicChapter[];
  academicRoutines: AcademicRoutine[];
  recalculateAllProgress: () => void;
  
  // Guarded Websites
  guardedWebsites: GuardedWebsite[];
  depexMode: boolean;
  depexLockedUntil?: string | null;
}

interface AppContextType extends Omit<AppState, 'currentTime' | 'currentDate' | 'lastSyncTime'> {
  currentTime: string;
  currentDate: string;
  lastSyncTime: string;
  isSyncing: boolean;
  addXP: (amount: number) => void;
  getRequiredXP: (level: number) => number;
  incrementTasks: () => void;
  addFitness: (amount: number) => void;
  toggleFocus: () => void;
  startFocusSession: (durationMinutes: number, subjectId?: string) => void;
  endFocusSession: (netFocusTime: number, totalAttemptedTime: number, resourceUsed?: string) => void;
  saveSessionFragment: (netFocusTime: number, totalAttemptedTime: number) => void;
  cancelFocusSession: () => void;
  setIsManualExit: (val: boolean) => void;
  setSessionTimeLeft: (time: number) => void;
  setSessionDistractionTime: (time: number) => void;
  setIsSessionDistracted: (isDistracted: boolean) => void;
  updateDetox: (amount: number) => void;
  setDailyGoalHours: (hours: number) => void;
  dailySessions: number;
  totalNetFocusTime: number;
  addResource: (resource: Resource) => void;
  updateResource: (id: string, updates: Partial<Resource>) => void;
  removeResource: (id: string) => void;
  updateGender: (gender: string) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  deleteNotification: (id: string) => void;
  clearAllNotifications: () => void;
  // Health Actions
  updateHydration: (amount: number) => void;
  updateSleep: (hours: number, sessionDelta?: number) => void;
  updateSteps: (steps: number) => void;
  updateCalories: (calories: number, bypass?: boolean) => void;
  updateScreenTime: (hours: number, minutes: number) => void;
  updateHealthTargets: (targets: HealthTargets) => void;
  updateProfile: (profileData: Partial<NonNullable<AppState['profile']>>) => Promise<void>;
  updateMood: (text: string, emoji: string) => Promise<void>;
  updateMacros: (protein: number, carbs: number, fats: number, calories?: number) => Promise<void>;
  // Task Actions
  addTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  updateTaskStatus: (id: string, status: Status) => void;
  // Badge Actions
  equipBadge: (badgeId: string) => void;
  badgeHealth: Record<string, number>;
  unlockedBadgeIds: string[];
  // Auth Actions
  login: (fullName: string, email: string) => void;
  logout: () => void;
  handleDailyReset: () => void;
  syncData: (view?: string) => Promise<void>;
  // Utility Actions
  modifyFocusTime: (netDelta: number, totalDelta: number) => void;
  addNotification: (title: string, message: string) => void;
  syncOfflineQueue: () => Promise<void>;
  updateAcademicProgress: (subjectId: string, progress: number) => Promise<void>;
  updateAcademicSettings: (settings: Partial<AcademicSettings>) => Promise<void>;
  updateChapterProgress: (chapterId: string, updates: Partial<AcademicChapter>) => Promise<void>;
  resetSyllabus: () => void;
  addChapterResource: (chapterId: string, resource: ChapterResource) => Promise<void>;
  deleteChapterResource: (chapterId: string, resourceId: string) => Promise<void>;
  addAcademicRoutine: (routine: Omit<AcademicRoutine, 'id' | 'user_id'>) => Promise<void>;
  updateAcademicRoutine: (id: string, updates: Partial<AcademicRoutine>) => Promise<void>;
  deleteAcademicRoutine: (id: string) => Promise<void>;
  
  // Guarded Website Actions
  addGuardedWebsite: (site: Omit<GuardedWebsite, 'id' | 'start_time' | 'is_active'>) => Promise<void>;
  removeGuardedWebsite: (id: string) => Promise<void>;
  toggleDepexMode: () => Promise<boolean>;
  lockDepexTimer: (lockedUntilIso: string) => Promise<void>;
  updateGuardedWebsite: (id: string, updates: Partial<GuardedWebsite>) => Promise<void>;
  
  isSupabaseConnected: boolean | null;
  connectionError: string | null;
  isAuthReady: boolean;
  isDataLoading: boolean;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isLoggingOut: boolean;
  setIsLoggingOut: (loggingOut: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const getLocalDateString = (date: Date) => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date); // Returns YYYY-MM-DD
};

const getYesterdayDateString = () => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return getLocalDateString(yesterday);
};

// Helper function to generate default chapters
const generateDefaultChapters = (userId: string | null) => {
  const chapters: AcademicChapter[] = [];
  Object.entries(HSC_SYLLABUS).forEach(([subjectId, syllabusChapters]) => {
    syllabusChapters.forEach(name => {
      const rawId = userId ? `${userId}_${subjectId}_ch_${name.replace(/\s+/g, '_')}` : `anon_${subjectId}_ch_${name.replace(/\s+/g, '_')}`;
      const id = stringToUUID(rawId);
      chapters.push({
        id,
        subject_id: subjectId,
        chapter_name: name,
        is_weak: false,
        is_important: false,
        is_active: true,
        read_textbook: false,
        watch_class: false,
        practice_problems: false,
        make_notes: false,
        resources: []
      });
    });
  });
  return chapters;
};

// Helper function to calculate progress for all subjects
const calculateAllSubjectsProgress = (chapters: AcademicChapter[], userId: string | null) => {
  const subjects = [
    { id: 'p1', name: 'Physics 1st Paper' },
    { id: 'p2', name: 'Physics 2nd Paper' },
    { id: 'm1', name: 'Math 1st Paper' },
    { id: 'm2', name: 'Math 2nd Paper' },
    { id: 'c1', name: 'Chemistry 1st Paper' },
    { id: 'c2', name: 'Chemistry 2nd Paper' },
    { id: 'b1', name: 'Biology 1st Paper' },
    { id: 'b2', name: 'Biology 2nd Paper' },
    { id: 'ict', name: 'ICT' },
  ];

  // Optimization: Use a Map for O(1) lookups and implicit deduplication
  const chaptersMap = new Map(chapters.map(c => [c.id, c]));

  const updatedSubjects = subjects.map(s => {
    const subjectId = s.id;
    const officialNames = HSC_SYLLABUS[subjectId] || [];
    
    let totalActiveCount = 0;
    let completedTasks = 0;

    // THE MASTER CALCULATION LOOP:
    // We iterate over the official syllabus to ensure the denominator is structural, 
    // but we check the state for each chapter to see if it's been deactivated or completed.
    officialNames.forEach(name => {
      const rawId = `${userId || 'anon'}_${subjectId}_ch_${name.replace(/\s+/g, '_')}`;
      const chapterId = stringToUUID(rawId);
      
      const chapter = chaptersMap.get(chapterId);
      
      // HYDRATION PRIORITY: Check state
      let isActive = true;
      try {
        if (chapter && chapter.is_active !== undefined) {
          isActive = chapter.is_active;
        }
      } catch (e) {
        if (chapter) isActive = chapter.is_active;
      }

      if (isActive) {
        totalActiveCount++;
        if (chapter) {
          if (chapter.read_textbook) completedTasks++;
          if (chapter.watch_class) completedTasks++;
          if (chapter.practice_problems) completedTasks++;
          if (chapter.make_notes) completedTasks++;
        }
      }
    });

    const totalPossibleTasks = totalActiveCount * 4;
    const progressValue = totalPossibleTasks > 0 
      ? Math.round((completedTasks / totalPossibleTasks) * 100) 
      : 0;

    // logger.log(`[BYD LOG] Subject: ${s.name}, Active Chapters: ${totalActiveCount}, Tasks: ${completedTasks}/${totalPossibleTasks}, Progress: ${progressValue}%`);
      
    return { id: subjectId, name: s.name, progress: progressValue };
  });

  return updatedSubjects;
};

const getDayDifference = (date1: string, date2: string) => {
  try {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    // Set to midnight to count full days
    d1.setHours(0, 0, 0, 0);
    d2.setHours(0, 0, 0, 0);
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  } catch (e) {
    return 0;
  }
};

export const sanitizeEquippedBadges = (raw: any): (string | null)[] => {
  if (!raw) return [null, null, null];
  
  // If it's a JSON string, parse it
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      if (raw.includes(',')) {
        raw = raw.split(',').map(s => s.trim());
      } else {
        raw = [raw.trim()];
      }
    }
  }

  const sanitized: (string | null)[] = [null, null, null];

  if (Array.isArray(raw)) {
    for (let i = 0; i < 3; i++) {
      const val = raw[i];
      if (typeof val === 'string' && val.trim().length > 0 && val !== 'null' && val !== 'undefined') {
        sanitized[i] = val.trim();
      } else if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'string' && val[0].trim().length > 0) {
        sanitized[i] = val[0].trim();
      } else if (val && typeof val === 'object' && typeof val[0] === 'string' && val[0].trim().length > 0) {
        sanitized[i] = val[0].trim();
      } else {
        sanitized[i] = null;
      }
    }
  } else if (typeof raw === 'object' && raw !== null) {
    for (let i = 0; i < 3; i++) {
      const val = raw[i] ?? raw[String(i)] ?? raw[`slot_${i}`] ?? raw[`slot${i}`];
      if (typeof val === 'string' && val.trim().length > 0 && val !== 'null' && val !== 'undefined') {
        sanitized[i] = val.trim();
      } else {
        sanitized[i] = null;
      }
    }
  }

  return sanitized;
};

export const sanitizeUnlockedBadges = (raw: any): string[] => {
  if (!raw) return [];
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      if (raw.includes(',')) {
        raw = raw.split(',').map(s => s.trim());
      } else {
        raw = [raw.trim()];
      }
    }
  }
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  raw.forEach(item => {
    if (typeof item === 'string' && item.trim().length > 0 && item !== 'null' && item !== 'undefined') {
      result.push(item.trim());
    } else if (Array.isArray(item)) {
      item.forEach(sub => {
        if (typeof sub === 'string' && sub.trim().length > 0 && sub !== 'null' && sub !== 'undefined') result.push(sub.trim());
      });
    } else if (item && typeof item === 'object') {
      Object.values(item).forEach(sub => {
        if (typeof sub === 'string' && sub.trim().length > 0 && sub !== 'null' && sub !== 'undefined') result.push(sub.trim());
      });
    }
  });
  return Array.from(new Set(result));
};


export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => {
    const now = new Date();
    const today = getLocalDateString(now);
    
    let initialXP = 0;
    let initialLevel = 1;
    let initialTotalXP = 0;
    let initialEquipped: (string | null)[] = [null, null, null];
    let initialUnlocked: string[] = [];
    let initialUser: User | null = null;
    let initialProfile: any = null;
    try {
      const savedXP = localStorage.getItem('byd_user_xp');
      const savedLevel = localStorage.getItem('byd_user_level');
      const savedTotalXP = localStorage.getItem('byd_user_total_xp');
      if (savedXP !== null) initialXP = Number(savedXP) || 0;
      if (savedLevel !== null) initialLevel = Math.max(1, Number(savedLevel) || 1);
      if (savedTotalXP !== null) initialTotalXP = Number(savedTotalXP) || 0;

      const savedEquipped = localStorage.getItem('byd_equipped_badges');
      if (savedEquipped) {
        initialEquipped = sanitizeEquippedBadges(savedEquipped);
      }
      const savedUnlocked = localStorage.getItem('byd_unlocked_badges');
      if (savedUnlocked) {
        initialUnlocked = sanitizeUnlockedBadges(savedUnlocked);
      }

      if (localStorage.getItem(BYD_EXPLICIT_LOGOUT_KEY) !== 'true') {
        const rawPersistedUser = localStorage.getItem(BYD_PERSISTED_USER_KEY);
        if (rawPersistedUser) {
          const parsedUser = JSON.parse(rawPersistedUser);
          if (parsedUser && parsedUser.id && parsedUser.id !== 'local-user-001') {
            initialUser = parsedUser;
          }
        }
        const rawPersistedProfile = localStorage.getItem(BYD_PERSISTED_PROFILE_KEY);
        if (rawPersistedProfile) {
          initialProfile = JSON.parse(rawPersistedProfile);
        }
      }
    } catch {}

    let initialDailyGoalHours = 2.0;
    try {
      const savedGoal = localStorage.getItem('byd_daily_goal_hours');
      if (savedGoal) {
        const parsed = parseFloat(savedGoal);
        if (!isNaN(parsed) && parsed > 0) {
          initialDailyGoalHours = parsed;
        }
      } else {
        const rawTable = localStorage.getItem('byd_table_user_preferences');
        if (rawTable) {
          const list = JSON.parse(rawTable);
          if (Array.isArray(list) && list[0]?.daily_focus_goal_minutes) {
            const h = list[0].daily_focus_goal_minutes / 60;
            if (h > 0) initialDailyGoalHours = h;
          }
        }
      }
    } catch {}

    return {
      xp: initialXP,
      level: initialLevel,
      totalXP: initialTotalXP,
      streak: 0,
      lastStreakDate: null,
      consecutiveMissedDays: 0,
      streakSeasonStartDate: today,
      focusTime: 0,
      isFocusing: false,
      tasksCompleted: 0,
      detoxPercent: 100,
      physicalFitness: 0,
      weeklyRank: "---",
      globalRank: "---",
      topSkill: "TBD",
      resources: [],
      totalNetFocusTime: 0,
      dailyTotalFocusTime: 0,
      dailyGoalHours: initialDailyGoalHours,
      dailySessions: 0,
      lastResetDate: today,
      currentSessionDuration: 0,
      currentSessionId: null,
      currentSubjectId: null,
      currentSessionResources: [],
      isManualExit: false,
      sessionTimeLeft: 0,
      sessionDistractionTime: 0,
      isSessionDistracted: false,
      hydrationIntake: 0,
      sleepHours: 0,
      sleepSessions: 0,
      steps: 0,
      consumedCalories: 0,
      screenTimeHours: 0,
      screenTimeMinutes: 0,
      healthTargets: {
        hydration: '8',
        sleep: '8',
        footsteps: '10000',
        calories: '2000'
      },
      tasks: [],
      notificationsEnabled: true,
      notifications: [],
      user: initialUser,
      profile: initialProfile,
      daysActive: 1,
      equippedBadges: initialEquipped,
      unlockedBadgeIds: initialUnlocked,
      badgeHealth: {},
      lastActivityTimestamp: now.toISOString(),
      weeklyHistory: [],
      sessionScores: [],
      focusHistory: [],
      healthHistory: [],
      isSyncing: false,
      hasFetchedFocusData: false,
      latestMood: null,
      macros: { protein: 0, carbs: 0, fats: 0 },
      syncQueue: [],
      offlineSyncQueue: [],
      currentSessionStartTime: null,
      academicSettings: { examDate: null, focusSubjectId: null, prepStartDate: null },
      academicChapters: generateDefaultChapters(null),
      academicSubjects: calculateAllSubjectsProgress(generateDefaultChapters(null), null),
      academicRoutines: [],
      guardedWebsites: [],
      depexLockedUntil: (() => {
        try {
          const raw = localStorage.getItem('byd_depex_locked_until');
          if (raw && new Date(raw).getTime() > Date.now()) return raw;
          return null;
        } catch {
          return null;
        }
      })(),
      depexMode: (() => {
        try {
          const rawLock = localStorage.getItem('byd_depex_locked_until');
          if (rawLock && new Date(rawLock).getTime() > Date.now()) return true;
          return localStorage.getItem('byd_depex_mode') === 'true';
        } catch {
          return false;
        }
      })()
    };
  });

  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const addNotification = useCallback((title: string, message: string) => {
    setState(prev => ({
      ...prev,
      notifications: [
        {
          id: generateId(),
          title,
          message,
          time: "Just now"
        },
        ...prev.notifications
      ]
    }));
  }, []);

  const modifyFocusTime = useCallback((netDelta: number, totalDelta: number) => {
    setState(prev => ({
      ...prev,
      totalNetFocusTime: Math.max(0, prev.totalNetFocusTime + netDelta),
      dailyTotalFocusTime: Math.max(0, prev.dailyTotalFocusTime + totalDelta)
    }));
  }, []);

  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSyncingRef = useRef(false);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Universal Live Focus Sync to Firebase (All Guilds & Community Presence)
  const lastFocusSyncedState = useRef<{ isFocusing: boolean; time: number } | null>(null);
  useEffect(() => {
    const currentUsername = state.profile?.username || state.user?.user_metadata?.username || state.user?.email?.split('@')[0] || '';
    const currentFullName = state.profile?.fullName || state.user?.user_metadata?.full_name || currentUsername || 'Warrior';
    const userId = state.user?.id || '';

    if (!currentUsername || currentUsername === 'you') return;

    if (
      !lastFocusSyncedState.current ||
      lastFocusSyncedState.current.isFocusing !== state.isFocusing ||
      Math.abs(lastFocusSyncedState.current.time - state.totalNetFocusTime) >= 60
    ) {
      lastFocusSyncedState.current = { isFocusing: state.isFocusing, time: state.totalNetFocusTime };
      syncUserFocusToAllGuildsAndCommunityInFirebase(
        userId,
        currentUsername,
        currentFullName,
        state.isFocusing,
        state.totalNetFocusTime
      ).catch(() => {});
    }
  }, [state.isFocusing, state.totalNetFocusTime, state.user?.id, state.profile?.username, state.profile?.fullName]);

  // Sync Queue Processor with Debounce & Error Recovery
  const processSyncQueue = useCallback(async () => {
    const currentState = stateRef.current;
    if (!currentState.user || !currentState.syncQueue || currentState.syncQueue.length === 0) return;
    if (isSyncingRef.current) {
      logger.log("Sync already in progress, skipping...");
      return;
    }

    isSyncingRef.current = true;
    const queue = [...currentState.syncQueue].filter(item => item && item.table);
    // Clear queue locally first (Optimistic)
    setState(prev => ({ ...prev, syncQueue: [] }));

    try {
      logger.log(`Processing sync queue with ${queue.length} items...`);
      
      // Group updates by table to minimize requests
      const updatesByTable: Record<string, any[]> = {};
      queue.forEach(item => {
        if (!updatesByTable[item.table]) updatesByTable[item.table] = [];
        updatesByTable[item.table].push(item);
      });

      const syncPromises = Object.entries(updatesByTable).map(async ([table, items]) => {
        // For upserts, we often only care about the latest state for a specific key (e.g., user_id + entry_date)
        // This is a simple optimization: only send the last update for each unique key in the batch
        const uniqueItems = items.reduce((acc, item) => {
          // Use item.key, or item.id, or a random UUID for inserts, or 'default'
          const key = item.key || item.id || (item.type === 'insert' ? `insert_${generateId()}` : 'default');
          acc[key] = item;
          return acc;
        }, {} as Record<string, any>);

        return Promise.all(Object.values(uniqueItems).map(async (item: any) => {
          const { table, data, type, id, key } = item;
          
          try {
            let sanitizedData = { ...data };
            if (table === 'sessions') {
              delete sanitizedData.duration;
              delete sanitizedData.status;
            }
            if (type === 'upsert') {
              // BYD Sanitization: Remove internal fields before database sync
              if (table === 'academic_chapters' && sanitizedData._timestamp) {
                // DO NOT DELETE _timestamp here - we need it in the DB for latest-wins logic
              }
              const res = await supabase.from(table).upsert(sanitizedData, { onConflict: item.onConflict || 'id' });
              if (currentState.user?.id) {
                syncItemToFirestore(currentState.user.id, table, sanitizedData, 'upsert');
              }
              return res;
            } else if (type === 'insert') {
              const res = await supabase.from(table).insert(sanitizedData);
              if (currentState.user?.id) {
                syncItemToFirestore(currentState.user.id, table, sanitizedData, 'upsert');
              }
              return res;
            } else if (type === 'update') {
              const res = await supabase.from(table).update(sanitizedData).eq('id', id);
              if (currentState.user?.id) {
                syncItemToFirestore(currentState.user.id, table, sanitizedData, 'upsert');
              }
              return res;
            } else if (type === 'delete') {
              const res = await supabase.from(table).delete().eq('id', id);
              if (currentState.user?.id) {
                syncItemToFirestore(currentState.user.id, table, { id }, 'delete');
              }
              return res;
            }
          } catch (err: any) {
            // Catch individual request errors to prevent Promise.all from failing entirely
            return { error: err };
          }
        }));
      });

      const results = await Promise.all(syncPromises);
      const flattenedResults = results.flat();
      const errors = flattenedResults.filter(r => r && (r as any).error);

      if (errors.length > 0) {
        const errorMsgs = errors.map(e => {
          const err = (e as any).error;
          return typeof err === 'object' ? (err.message || JSON.stringify(err)) : String(err);
        });

        const isNetworkOrTimeout = errorMsgs.every(m => 
          m.toLowerCase().includes("fetch") || 
          m.toLowerCase().includes("network") || 
          m.toLowerCase().includes("timeout") ||
          m.toLowerCase().includes("signal timed out")
        );

        if (!isNetworkOrTimeout) {
          logger.error("Sync errors detected:", errorMsgs);
        } else {
          logger.warn("Network issue during sync:", errorMsgs);
        }
        
        const containsFatal = errorMsgs.some(m => m.toLowerCase().includes("relation") || m.toLowerCase().includes("column") || m.toLowerCase().includes("not found") || m.toLowerCase().includes("constraint"));
        
        const combinedError = new Error(`Sync failed for ${errors.length} items. ${errorMsgs.join('; ')}`);
        (combinedError as any).isFatal = containsFatal;
        (combinedError as any).isNetworkOrTimeout = isNetworkOrTimeout;
        throw combinedError;
      }

      logger.log("Sync queue completed successfully!");
      setState(prev => ({ 
        ...prev, 
        lastSyncTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) 
      }));
    } catch (error: any) {
      if (!error.isNetworkOrTimeout && !error.message?.toLowerCase().includes("fetch")) {
        console.error("Sync queue processing failed. Saving to queue for retry...", error);
      } else {
        console.warn("Sync queue blocked by network. Retrying later...");
      }
      
      const isFatalError = error.isFatal || error.message?.toLowerCase().includes("relation") || error.message?.toLowerCase().includes("not found");
      const isLockError = error.message?.includes("Lock broken") || error.message?.includes("AbortError") || error.message?.includes("timeout");
      
      if (!isFatalError) {
        // Save failed items back to queue for retry
        setState(prev => ({ ...prev, syncQueue: [...queue, ...prev.syncQueue] }));
        
        // Retry after 30 seconds (or shorter if it was just a lock error)
        setTimeout(() => {
          processSyncQueue();
        }, isLockError ? 5000 : 30000);
      } else {
        console.warn("Fatal sync error (missing table/bucket). Retries disabled until next refresh.");
      }
    } finally {
      isSyncingRef.current = false;
    }
  }, []);

  // Debounced Sync Trigger
  const triggerSync = useCallback(() => {
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    syncTimeoutRef.current = setTimeout(() => {
      processSyncQueue();
    }, 400); // 400ms debounce for near-instant multi-browser sync
  }, [processSyncQueue]);

  const updateAcademicProgress = useCallback(async (subjectId: string, progress: number) => {
    setState(prev => {
      const updatedSubjects = prev.academicSubjects.map(s => 
        s.id === subjectId ? { ...s, progress } : s
      );
      
      const newSyncQueue = [...(prev.syncQueue || [])];
      const userId = prev.user?.id;
      const rawProgressId = userId ? `${userId}_${subjectId}` : `anon_${subjectId}`;
      const progressId = stringToUUID(rawProgressId);

      newSyncQueue.push({
        table: 'academic_progress',
        type: 'upsert',
        data: { id: progressId, user_id: userId, progress },
        onConflict: 'id'
      });

      const nextState = { ...prev, academicSubjects: updatedSubjects, syncQueue: newSyncQueue };

      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        logger.error("Progress persistence failed", e);
      }

      return nextState;
    });
    triggerSync();
  }, [triggerSync]);

  const updateAcademicSettings = useCallback(async (settings: Partial<AcademicSettings>) => {
    setState(prev => {
      const updatedSettings = { ...prev.academicSettings, ...settings };
      
      const newSyncQueue = [...(prev.syncQueue || [])];
      newSyncQueue.push({
        table: 'academic_settings',
        type: 'upsert',
        data: { 
          user_id: state.user?.id, 
          exam_date: updatedSettings.examDate,
          focus_subject_id: updatedSettings.focusSubjectId,
          prep_start_date: updatedSettings.prepStartDate
        },
        onConflict: 'user_id'
      });

      const nextState = { ...prev, academicSettings: updatedSettings, syncQueue: newSyncQueue };

      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        logger.error("Settings persistence failed", e);
      }

      return nextState;
    });
    triggerSync();
  }, [state.user?.id, triggerSync]);

  const updateChapterProgress = useCallback(async (chapter_id: string, updates: Partial<AcademicChapter>) => {
    let finalChapter: AcademicChapter | null = null;
    let finalUpdatedChapters: AcademicChapter[] = [];
    let finalUpdatedSubjects: AcademicSubject[] = [];
    const timestamp = Date.now();

    setState(prev => {
      // 1. Find existing or generate from defaults if missing
      const existing = prev.academicChapters.find(c => c.id === chapter_id);
      
      const newChapter = existing ? { ...existing, ...updates, _timestamp: timestamp } : {
        id: chapter_id,
        subject_id: updates.subject_id || '',
        chapter_name: updates.chapter_name || '',
        is_weak: updates.is_weak ?? false,
        is_important: updates.is_important ?? false,
        is_active: updates.is_active ?? true,
        read_textbook: updates.read_textbook ?? false,
        watch_class: updates.watch_class ?? false,
        practice_problems: updates.practice_problems ?? false,
        make_notes: updates.make_notes ?? false,
        resources: updates.resources ?? [],
        ...updates,
        _timestamp: timestamp
      } as AcademicChapter;

      finalChapter = newChapter;

      const updatedChapters = prev.academicChapters.map(c => 
        c.id === chapter_id ? newChapter : c
      );
      
      if (!prev.academicChapters.some(c => c.id === chapter_id)) {
        updatedChapters.push(newChapter);
      }

      // Deduplicate
      const uniqueChapters = Array.from(new Map(updatedChapters.map(c => [c.id, c])).values()) as AcademicChapter[];
      finalUpdatedChapters = uniqueChapters;

      const updatedSubjects = calculateAllSubjectsProgress(uniqueChapters, prev.user?.id);
      finalUpdatedSubjects = updatedSubjects;

      const subjectId = newChapter.subject_id;
      const updatedSubject = updatedSubjects.find(s => s.id === subjectId);
      const progress = updatedSubject?.progress || 0;
      
      const newSyncQueue = [...(prev.syncQueue || [])];
      const userId = prev.user?.id;
      const rawProgressId = userId ? `${userId}_${subjectId}` : `anon_${subjectId}`;
      const progressId = stringToUUID(rawProgressId);

      newSyncQueue.push({
        table: 'academic_progress',
        type: 'upsert',
        data: { id: progressId, user_id: userId, progress },
        onConflict: 'id'
      });

      newSyncQueue.push({
        table: 'academic_chapters',
        type: 'upsert',
        data: { 
          id: newChapter.id,
          subject_id: newChapter.subject_id,
          chapter_name: newChapter.chapter_name,
          is_weak: newChapter.is_weak,
          is_important: newChapter.is_important,
          is_active: newChapter.is_active,
          read_textbook: newChapter.read_textbook,
          watch_class: newChapter.watch_class,
          practice_problems: newChapter.practice_problems,
          make_notes: newChapter.make_notes,
          resources: newChapter.resources, // Persist resources too
          user_id: userId,
          _timestamp: timestamp
        },
        onConflict: 'id'
      });

      return { 
        ...prev, 
        academicChapters: uniqueChapters, 
        academicSubjects: updatedSubjects,
        syncQueue: newSyncQueue 
      };
    });

    // Award +15 XP if any syllabus task was marked as completed
    const oldChapter = state.academicChapters.find(c => c.id === chapter_id);
    if (
      (updates.read_textbook && !oldChapter?.read_textbook) ||
      (updates.watch_class && !oldChapter?.watch_class) ||
      (updates.practice_problems && !oldChapter?.practice_problems) ||
      (updates.make_notes && !oldChapter?.make_notes)
    ) {
      addXP(15);
    }

    // Side Effects outside of setState are now handled by debounced Supabase sync in useEffect hook
    triggerSync();
  }, [triggerSync]);


  const resetSyllabus = useCallback(() => {
    setState(prev => {
      const defaultChapters = generateDefaultChapters(prev.user?.id);
      const updatedSubjects = calculateAllSubjectsProgress(defaultChapters, prev.user?.id);
      
      // If logged in, queue these for update in cloud
      const newSyncQueue = [...(prev.syncQueue || [])];
      defaultChapters.forEach(chapter => {
        // BYD Sanitization: Never sync _timestamp internal field
        const { ...syncData } = chapter as any;
        delete syncData._timestamp;

        newSyncQueue.push({
          table: 'academic_chapters',
          type: 'upsert',
          data: { ...syncData, user_id: prev.user?.id },
          onConflict: 'id'
        });
      });

      const nextState = {
        ...prev,
        academicChapters: defaultChapters,
        academicSubjects: updatedSubjects,
        syncQueue: newSyncQueue
      };

      // Immediate persistence for critical study data
      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        logger.error("Immediate reset persistence failed", e);
      }

      return nextState;
    });
    triggerSync();
    addNotification("Syllabus Reset", "Every chapter has been set to active.");
  }, [triggerSync, addNotification]);

  const addChapterResource = useCallback(async (chapterId: string, resource: ChapterResource) => {
    setState(prev => {
      const updatedChapters = prev.academicChapters.map(c => {
        if (c.id === chapterId) {
          return { ...c, resources: [...c.resources, resource] };
        }
        return c;
      });
      
      const chapter = updatedChapters.find(c => c.id === chapterId);
      if (!chapter) return prev;

      const newSyncQueue = [...(prev.syncQueue || [])];
      newSyncQueue.push({
        table: 'academic_chapters',
        type: 'upsert',
        data: { 
          id: chapter.id, 
          user_id: state.user?.id, 
          resources: chapter.resources
        },
        onConflict: 'id'
      });

      const nextState = { ...prev, academicChapters: updatedChapters, syncQueue: newSyncQueue };

      // Immediate persistence
      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        logger.error("Resource add persistence failed", e);
      }

      return nextState;
    });
    triggerSync();
  }, [state.user?.id, triggerSync]);

  const deleteChapterResource = useCallback(async (chapterId: string, resourceId: string) => {
    setState(prev => {
      const updatedChapters = prev.academicChapters.map(c => {
        if (c.id === chapterId) {
          return { ...c, resources: c.resources.filter(r => r.id !== resourceId) };
        }
        return c;
      });
      
      const chapter = updatedChapters.find(c => c.id === chapterId);
      if (!chapter) return prev;

      const newSyncQueue = [...(prev.syncQueue || [])];
      newSyncQueue.push({
        table: 'academic_chapters',
        type: 'upsert',
        data: { 
          id: chapter.id, 
          user_id: state.user?.id, 
          resources: chapter.resources
        },
        onConflict: 'id'
      });

      const nextState = { ...prev, academicChapters: updatedChapters, syncQueue: newSyncQueue };

      // Immediate persistence
      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        logger.error("Resource delete persistence failed", e);
      }

      return nextState;
    });
    triggerSync();
  }, [state.user?.id, triggerSync]);

  const addAcademicRoutine = useCallback(async (routine: Omit<AcademicRoutine, 'id' | 'user_id'>) => {
    const id = stringToUUID(Date.now().toString() + Math.random().toString());
    const newRoutine: AcademicRoutine = { ...routine, id };

    setState(prev => {
      const updatedRoutines = [...prev.academicRoutines, newRoutine];
      const newSyncQueue = [...(prev.syncQueue || [])];
      
      newSyncQueue.push({
        table: 'academic_routines',
        type: 'upsert',
        data: { ...newRoutine, user_id: prev.user?.id },
        onConflict: 'id'
      });

      const nextState = { ...prev, academicRoutines: updatedRoutines, syncQueue: newSyncQueue };
      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        logger.error("Routine add persistence failed", e);
      }
      return nextState;
    });
    triggerSync();
  }, [triggerSync]);

  const updateAcademicRoutine = useCallback(async (id: string, updates: Partial<AcademicRoutine>) => {
    setState(prev => {
      const updatedRoutines = prev.academicRoutines.map(r => 
        r.id === id ? { ...r, ...updates } : r
      );
      
      const updatedRoutine = updatedRoutines.find(r => r.id === id);
      if (!updatedRoutine) return prev;

      const newSyncQueue = [...(prev.syncQueue || [])];
      newSyncQueue.push({
        table: 'academic_routines',
        type: 'upsert',
        data: { ...updatedRoutine, user_id: prev.user?.id },
        onConflict: 'id'
      });

      const nextState = { ...prev, academicRoutines: updatedRoutines, syncQueue: newSyncQueue };
      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        logger.error("Routine update persistence failed", e);
      }
      return nextState;
    });
    triggerSync();
  }, [triggerSync]);

  const deleteAcademicRoutine = useCallback(async (id: string) => {
    setState(prev => {
      const updatedRoutines = prev.academicRoutines.filter(r => r.id !== id);
      
      const newSyncQueue = [...(prev.syncQueue || [])];
      newSyncQueue.push({
        table: 'academic_routines',
        type: 'delete',
        data: { id },
      });

      const nextState = { ...prev, academicRoutines: updatedRoutines, syncQueue: newSyncQueue };
      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        logger.error("Routine delete persistence failed", e);
      }
      return nextState;
    });
    triggerSync();
  }, [triggerSync]);

  // Offline sync queue management
  const getOfflineQueue = useCallback((): any[] => {
    return state.offlineSyncQueue || [];
  }, [state.offlineSyncQueue]);

  const saveOfflineQueue = useCallback((queue: any[]) => {
     setState(prev => ({ ...prev, offlineSyncQueue: queue }));
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (!navigator.onLine || !state.user) return;
    
    const queue = getOfflineQueue();
    if (queue.length === 0) return;

    console.log(`BYD Offline Protocol: Syncing ${queue.length} pending items...`);
    
    const remainingQueue: any[] = [];
    let successCount = 0;

    for (const item of queue) {
      try {
        let error;
        // Protocol: Ensure data has the current user's ID to prevent RLS violations
        const dataWithUser = { ...item.data, user_id: state.user.id };
        if (item.table === 'academic_chapters' && (dataWithUser as any)._timestamp) {
          // Keep _timestamp for latest-wins logic
        }
        
        if (item.table === 'sessions') {
          delete dataWithUser.duration;
          delete dataWithUser.status;
          const { error: err } = await supabase.from('sessions').upsert(dataWithUser, { onConflict: 'session_id' });
          error = err;
        } else if (item.table === 'focus_logs') {
          const { error: err } = await supabase.from('focus_logs').upsert(dataWithUser, { onConflict: 'session_id' });
          error = err;
        } else if (item.table === 'profiles') {
          const { error: err } = await supabase.from('profiles').upsert(dataWithUser, { onConflict: 'id' });
          error = err;
        } else if (item.table === 'academic_settings') {
          const { error: err } = await supabase.from('academic_settings').upsert(dataWithUser, { onConflict: 'user_id' });
          error = err;
        } else if (item.table === 'academic_progress') {
          const { error: err } = await supabase.from('academic_progress').upsert(dataWithUser, { onConflict: 'id' });
          error = err;
        } else if (item.table === 'academic_chapters') {
          const { error: err } = await supabase.from('academic_chapters').upsert(dataWithUser, { onConflict: 'id' });
          error = err;
        } else if (item.table === 'user_streaks') {
          const { error: err } = await supabase.from('user_streaks').upsert(dataWithUser, { onConflict: 'user_id' });
          error = err;
        } else {
          // General sync for other tables
          const { error: err } = await supabase.from(item.table).upsert(dataWithUser);
          error = err;
        }

        if (error) {
          logger.error(`Offline catch sync failed for ${item.table}:`, error);
          remainingQueue.push(item);
        } else {
          successCount++;
          if (state.user?.id) {
            syncItemToFirestore(state.user.id, item.table, dataWithUser, 'upsert');
          }
        }
      } catch (e) {
        logger.error(`Offline sync exception for ${item.table}:`, e);
        remainingQueue.push(item);
      }
    }

    saveOfflineQueue(remainingQueue);
    if (successCount > 0) {
      addNotification("Sync Complete", `${successCount} items have been synced to the cloud.`);
    }
  }, [state.user, getOfflineQueue, saveOfflineQueue, addNotification]);

  // Persist state to localStorage whenever it changes (debounced)
  useEffect(() => {
    const timeout = setTimeout(() => {
      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = state;
        const stateToSave = { ...persistentState, _timestamp: Date.now() };
      } catch (e) {
        logger.error("Failed to persist state to localStorage:", e);
      }
    }, 1000);
    return () => clearTimeout(timeout);
  }, [state]);

  // Cross-tab sync: Listen for storage changes from other tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'blockYourDopamineState' && e.newValue) {
        try {
          const newState = JSON.parse(e.newValue);
          // Only update if the new state is actually newer in case of race conditions
          setState(prev => {
            const currentTimestamp = (prev as any)._timestamp || 0;
            const newTimestamp = newState._timestamp || 0;
            
            if (newTimestamp > currentTimestamp) {
              logger.log("Syncing state from other tab...");
              return { 
                ...prev, 
                ...newState,
                // Preserve non-persistent UI state
                isFocusing: prev.isFocusing,
                currentSessionStartTime: prev.currentSessionStartTime,
                isSyncing: prev.isSyncing
              };
            }
            return prev;
          });
        } catch (err) {
          logger.error("Failed to parse storage sync data", err);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const addToSyncQueue = useCallback((item: any) => {
    if (item && item.table) {
      // logger.log("Adding to sync queue:", item.table);
    } else {
      logger.warn("Attempted to add invalid item to sync queue:", item);
      return;
    }
    setState(prev => ({ ...prev, syncQueue: [...(prev.syncQueue || []), item] }));
    triggerSync();
  }, [triggerSync]);

  const addGuardedWebsite = useCallback(async (site: Omit<GuardedWebsite, 'id' | 'start_time' | 'is_active'>) => {
    const newSite: GuardedWebsite = {
      ...site,
      id: generateId(),
      start_time: null,
      is_active: false
    };
    
    setState(prev => {
      const next = {
        ...prev,
        guardedWebsites: [...prev.guardedWebsites, newSite]
      };
      
      if (prev.user) {
        addToSyncQueue({
          table: 'guarded_websites',
          type: 'upsert',
          data: { ...newSite, user_id: prev.user.id },
          onConflict: 'id'
        });
        // Realtime Firestore Direct Sync
        syncItemToFirestore(prev.user.id, 'guarded_websites', { ...newSite, user_id: prev.user.id }, 'upsert');
      }
      return next;
    });
  }, [addToSyncQueue]);

  const removeGuardedWebsite = useCallback(async (id: string) => {
    setState(prev => {
      const next = {
        ...prev,
        guardedWebsites: prev.guardedWebsites.filter(s => s.id !== id)
      };
      
      if (prev.user) {
        addToSyncQueue({
          table: 'guarded_websites',
          type: 'delete',
          id: id
        });
        // Realtime Firestore Direct Delete
        syncItemToFirestore(prev.user.id, 'guarded_websites', { id, user_id: prev.user.id }, 'delete');
      }
      return next;
    });
  }, [addToSyncQueue]);

  const toggleDepexMode = useCallback(async (): Promise<boolean> => {
    const current = stateRef.current;
    const activeLockMs = current.depexLockedUntil ? new Date(current.depexLockedUntil).getTime() : 0;

    // Unbreakable DEPEX Lock: cannot disable while active Engage Guard timer is running
    if (current.depexMode && activeLockMs > Date.now()) {
      return false;
    }

    const nextDepex = !current.depexMode;
    const activeUserId: string | null = current.user?.id || null;

    try {
      localStorage.setItem('byd_depex_mode', String(nextDepex));
      if (!nextDepex) {
        localStorage.removeItem('byd_depex_locked_until');
      }
    } catch {}

    setState(prev => ({
      ...prev,
      depexMode: nextDepex,
      depexLockedUntil: nextDepex ? prev.depexLockedUntil : null
    }));

    if (activeUserId) {
      try {
        await syncDepexStateInFirestore(activeUserId, {
          isActive: nextDepex,
          isTimerLocked: false,
          lockedUntil: '',
          lockedUntilMs: null
        });
      } catch (err) {
        console.warn('[AppContext] toggleDepexMode Firestore sync error:', err);
      }
    }

    return true;
  }, []);

  const lockDepexTimer = useCallback(async (lockedUntilIso: string): Promise<void> => {
    const incomingMs = lockedUntilIso ? new Date(lockedUntilIso).getTime() : 0;
    if (!incomingMs || incomingMs <= Date.now()) return;

    let effectiveIso = lockedUntilIso;
    let effectiveMs = incomingMs;
    let activeUserId: string | null = stateRef.current.user?.id || null;

    setState(prev => {
      const existingMs = prev.depexLockedUntil ? new Date(prev.depexLockedUntil).getTime() : 0;
      effectiveMs = Math.max(existingMs, incomingMs);
      effectiveIso = new Date(effectiveMs).toISOString();
      activeUserId = prev.user?.id || null;

      try {
        localStorage.setItem('byd_depex_mode', 'true');
        localStorage.setItem('byd_depex_locked_until', effectiveIso);
      } catch {}

      return {
        ...prev,
        depexMode: true,
        depexLockedUntil: effectiveIso
      };
    });

    if (activeUserId) {
      try {
        await syncDepexStateInFirestore(activeUserId, {
          isActive: true,
          isTimerLocked: true,
          lockedUntil: effectiveIso,
          lockedUntilMs: effectiveMs
        });
      } catch (err) {
        console.warn('[AppContext] lockDepexTimer Firestore sync error:', err);
      }
    }
  }, []);

  const updateGuardedWebsite = useCallback(async (id: string, updates: Partial<GuardedWebsite>) => {
    setState(prev => {
      const updatedWebsites = prev.guardedWebsites.map(s => 
        s.id === id ? { ...s, ...updates } : s
      );
      
      const next = {
        ...prev,
        guardedWebsites: updatedWebsites
      };
      
      const updatedSite = updatedWebsites.find(s => s.id === id);
      if (updatedSite && prev.user) {
        addToSyncQueue({
          table: 'guarded_websites',
          type: 'upsert',
          data: { ...updatedSite, user_id: prev.user.id },
          onConflict: 'id'
        });
        // Realtime Firestore Direct Update
        syncItemToFirestore(prev.user.id, 'guarded_websites', { ...updatedSite, user_id: prev.user.id }, 'upsert');
      }
      return next;
    });
  }, [addToSyncQueue]);

  // Retry Pending Sessions on Mount
  useEffect(() => {
    if (state.user) {
      syncOfflineQueue();
    }
  }, [state.user, syncOfflineQueue]);

  const clearState = useCallback(() => {
    stateRef.current.user = null;
    stateRef.current.profile = null;
    queryClient.clear();
    const today = getLocalDateString(new Date());
    const now = new Date();
    setState({
      xp: 0,
      level: 1,
      streak: 0,
      lastStreakDate: null,
      consecutiveMissedDays: 0,
      streakSeasonStartDate: today,
      focusTime: 0,
      isFocusing: false,
      tasksCompleted: 0,
      detoxPercent: 100,
      physicalFitness: 0,
      weeklyRank: "---",
      globalRank: "---",
      topSkill: "TBD",
      resources: [],
      totalNetFocusTime: 0,
      dailyTotalFocusTime: 0,
      dailyGoalHours: 2.0,
      dailySessions: 0,
      lastResetDate: today,
      currentSessionDuration: 0,
      currentSessionId: null,
      currentSubjectId: null,
      currentSessionResources: [],
      isManualExit: false,
      sessionTimeLeft: 0,
      sessionDistractionTime: 0,
      isSessionDistracted: false,
      hydrationIntake: 0,
      sleepHours: 0,
      sleepSessions: 0,
      steps: 0,
      consumedCalories: 0,
      screenTimeHours: 0,
      screenTimeMinutes: 0,
      healthTargets: {
        hydration: '8',
        sleep: '8',
        footsteps: '10000',
        calories: '2000'
      },
      tasks: [],
      notificationsEnabled: true,
      notifications: [],
      user: null,
      profile: null,
      daysActive: 1,
      equippedBadges: [null, null, null],
      unlockedBadgeIds: [],
      badgeHealth: {},
      lastActivityTimestamp: now.toISOString(),
      weeklyHistory: [],
      sessionScores: [],
      focusHistory: [],
      healthHistory: [],
      isSyncing: false,
      hasFetchedFocusData: false,
      latestMood: null,
      macros: { protein: 0, carbs: 0, fats: 0 },
      syncQueue: [],
      offlineSyncQueue: [],
      currentSessionStartTime: null,
      academicSettings: { examDate: null, focusSubjectId: null, prepStartDate: null },
      academicChapters: generateDefaultChapters(null),
      academicSubjects: calculateAllSubjectsProgress(generateDefaultChapters(null), null),
      academicRoutines: [],
      guardedWebsites: [],
      depexMode: false,
      depexLockedUntil: null
    });
  }, []);

  const masterSync = useCallback(async (view?: string, explicitUser?: User | null) => {
    const currentUser = explicitUser || stateRef.current.user;
    if (!currentUser) {
      setIsDataLoading(false);
      return;
    }
    if (explicitUser) {
      stateRef.current.user = explicitUser;
    }
    if (isSyncingRef.current) return;
    const userId = currentUser.id;
    const today = getLocalDateString(new Date());

    try {
      isSyncingRef.current = true;
      if (stateRef.current.syncQueue && stateRef.current.syncQueue.length > 0) {
        await processSyncQueue();
      }

      const isAcademicTabTrigger = view === 'Academic';
      if (isAcademicTabTrigger) {
        setState(prev => ({ ...prev, isSyncing: false }));
        isSyncingRef.current = false;
        return;
      }

      setState(prev => ({ ...prev, isSyncing: true }));

      const fetchFocusData = async () => {
        const [logsRes, sessionsRes, guardedRes, fsSessions, fsFocusLogs, fsGuarded] = await Promise.all([
          supabase.from('focus_logs').select('*').eq('user_id', userId).order('start_time', { ascending: false }).limit(300),
          supabase.from('sessions').select('*').eq('user_id', userId).order('start_time', { ascending: false }).limit(300),
          supabase.from('guarded_websites').select('*').eq('user_id', userId),
          fetchFirestoreCollection(userId, 'sessions').catch(() => []),
          fetchFirestoreCollection(userId, 'focus_logs').catch(() => []),
          fetchFirestoreCollection(userId, 'guarded_websites').catch(() => [])
        ]);
        
        // Merge Supabase + Firestore guarded websites
        const siteMap = new Map<string, GuardedWebsite>();
        (guardedRes.data || []).forEach((w: any) => {
          if (w.id) {
            siteMap.set(w.id, {
              id: w.id,
              name: w.name || '',
              url: w.url || '',
              duration: Number(w.duration) || 30,
              start_time: w.start_time || null,
              is_active: Boolean(w.is_active)
            });
          }
        });
        (fsGuarded || []).forEach((w: any) => {
          const id = w.id || w.website_id || w.websiteId;
          if (id) {
            siteMap.set(id, {
              id,
              name: w.name || '',
              url: w.url || '',
              duration: Number(w.duration) || 30,
              start_time: w.start_time || w.startTime || null,
              is_active: Boolean(w.is_active || w.isActive)
            });
          }
        });
        
        if (siteMap.size > 0) {
          setState(prev => ({ ...prev, guardedWebsites: Array.from(siteMap.values()) }));
        }

        const combined = new Map<string, any>();
        // 1. Local logs
        (logsRes.data || []).forEach(log => { if (log.session_id) combined.set(log.session_id, log); });
        // 2. Cloud Firestore focus logs
        (fsFocusLogs || []).forEach(log => {
          const key = log.session_id || log.id || log.log_id;
          if (key) {
            combined.set(key, { ...(combined.get(key) || {}), ...log });
            try { supabase.from('focus_logs').upsert({ ...log, user_id: userId }); } catch {}
          }
        });
        // 3. Local sessions
        (sessionsRes.data || []).forEach(s => {
          const mapped = { ...s, session_duration: s.total_duration || s.session_duration, growth_percentage: s.detox_score ?? s.growth_percentage };
          if (s.session_id) {
            const existing = combined.get(s.session_id);
            if (!existing || mapped.session_duration >= existing.session_duration) combined.set(s.session_id, mapped);
          } else {
            combined.set(`legacy_${s.id}`, mapped);
          }
        });
        // 4. Cloud Firestore sessions
        (fsSessions || []).forEach(s => {
          const mapped = { ...s, session_duration: s.total_duration || s.session_duration, growth_percentage: s.detox_score ?? s.growth_percentage };
          const key = s.session_id || s.id || `legacy_${s.id}`;
          const existing = combined.get(key);
          if (!existing || mapped.session_duration >= (existing.session_duration || 0)) {
            combined.set(key, { ...(existing || {}), ...mapped });
          }
          try { supabase.from('sessions').upsert({ ...s, user_id: userId }); } catch {}
        });

        return Array.from(combined.values());
      };

      const fetchStreak = async () => {
        const local = await supabase.from('user_streaks').select('*').eq('user_id', userId).single();
        if (local.data) return local;
        const fsStreak = await fetchFirestoreDoc(userId, 'streaks', 'default') 
          || await fetchFirestoreDoc(userId, 'streaks', userId);
        if (fsStreak) return { data: fsStreak, error: null };
        return local;
      };

      const fetchProfile = async () => {
        const [localRes, fsProfile] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', userId).single().catch(() => ({ data: null })),
          fetchFirestoreDoc(userId).catch(() => null)
        ]);
        const local = localRes?.data || {};
        const fs = fsProfile || {};
        
        let localSavedEquipped: (string | null)[] = [null, null, null];
        try {
          const rawLocalEquipped = localStorage.getItem('byd_equipped_badges');
          if (rawLocalEquipped) localSavedEquipped = sanitizeEquippedBadges(rawLocalEquipped);
        } catch {}

        const fsEquipped = fs.equipped_badges || fs.equippedBadges;
        const localEquipped = local.equipped_badges || local.equippedBadges;

        // Smart merge: Firestore + LocalStorage + Supabase (prefer whichever has non-empty equipped badges)
        let resolvedEquipped: (string | null)[] = [null, null, null];
        if (fsEquipped && sanitizeEquippedBadges(fsEquipped).some(Boolean)) {
          resolvedEquipped = sanitizeEquippedBadges(fsEquipped);
        } else if (localSavedEquipped.some(Boolean)) {
          resolvedEquipped = localSavedEquipped;
        } else if (localEquipped && sanitizeEquippedBadges(localEquipped).some(Boolean)) {
          resolvedEquipped = sanitizeEquippedBadges(localEquipped);
        }

        const merged = {
          ...fs,
          ...local,
          guildId: fs.guildId || fs.guild_id || local.guildId || local.guild_id || null,
          guildRole: fs.guildRole || fs.guild_role || local.guildRole || local.guild_role || null,
          guildName: fs.guildName || fs.guild_name || local.guildName || local.guild_name || null,
          guildTag: fs.guildTag || fs.guild_tag || local.guildTag || local.guild_tag || null,
          // Explicitly merge badge & stats fields so neither source accidentally blanks out the other
          equipped_badges: resolvedEquipped,
          badges: fs.badges || fs.unlocked_badges || fs.unlockedBadgeIds || local.badges || local.unlocked_badges || null,
          xp: Math.max(Number(local.xp || 0), Number(fs.xp || 0)),
          level: Math.max(Number(local.level || 1), Number(fs.level || 1)),
          total_xp: Math.max(Number(local.total_xp || 0), Number(fs.total_xp || 0)),
          depex_mode: fs.depex_mode !== undefined ? Boolean(fs.depex_mode) : (local.depex_mode !== undefined ? Boolean(local.depex_mode) : false),
          depex_locked_until: fs.depex_mode === false ? '' : (fs.depex_locked_until !== undefined ? fs.depex_locked_until : (local.depex_locked_until || ''))
        };
        
        return { data: (Object.keys(local).length > 0 || Object.keys(fs).length > 0) ? merged : null, error: null };
      };

      const fetchTasks = async () => {
        const [localRes, fsTasks] = await Promise.all([
          supabase.from('planner_tasks').select('*').eq('user_id', userId),
          fetchFirestoreCollection(userId, 'planner_tasks').catch(() => [])
        ]);
        const taskMap = new Map<string, any>();
        (localRes.data || []).forEach(t => taskMap.set(t.id || t.task_id, t));
        (fsTasks || []).forEach(t => {
          const id = t.id || t.task_id;
          if (id) {
            taskMap.set(id, { ...(taskMap.get(id) || {}), ...t });
            try { supabase.from('planner_tasks').upsert({ ...t, user_id: userId }); } catch {}
          }
        });
        return { data: Array.from(taskMap.values()) };
      };

      const fetchHealth = async () => {
        const [localRes, fsHealth] = await Promise.all([
          supabase.from('health_logs').select('*').eq('user_id', userId),
          fetchFirestoreCollection(userId, 'health_logs').catch(() => [])
        ]);
        const healthMap = new Map<string, any>();
        (localRes.data || []).forEach(h => healthMap.set(h.id || h.entry_date || JSON.stringify(h), h));
        (fsHealth || []).forEach(h => {
          const key = h.id || h.entry_date || JSON.stringify(h);
          healthMap.set(key, { ...(healthMap.get(key) || {}), ...h });
          try { supabase.from('health_logs').upsert({ ...h, user_id: userId }); } catch {}
        });
        return { data: Array.from(healthMap.values()) };
      };

      const jobs: Record<string, any> = {
        profile: fetchProfile(),
        streak: fetchStreak(),
      };

      if (!view || view === 'Dashboard' || view === 'Reports' || view === 'Detox') {
        jobs.focus = fetchFocusData();
        jobs.prefs = (async () => {
          const res = await supabase.from('user_preferences').select('*').eq('user_id', userId).single();
          if (res.data) return res;
          const fsData = await fetchFirestoreDoc(userId, 'preferences', 'default').catch(() => null)
            || await fetchFirestoreDoc(userId, 'preferences', userId).catch(() => null);
          return { data: fsData };
        })();
      }

      if (!view || view === 'Planner') jobs.tasks = fetchTasks();

      if (!view || view === 'Health') {
        jobs.healthLogs = fetchHealth();
        jobs.macroData = supabase.from('macro_data').select('*').eq('user_id', userId).eq('entry_date', today).single();
      }

      if (!view || view === 'Dashboard' || view === 'Personal') {
        jobs.mood = (async () => {
          const res = await supabase.from('mood_entries').select('*').eq('user_id', userId).order('timestamp', { ascending: false }).limit(1);
          if (res.data && res.data.length > 0) return res;
          const fsData = await fetchFirestoreCollection(userId, 'mood_entries').catch(() => []);
          return { data: fsData.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 1) };
        })();
        jobs.resources = (async () => {
          const res = await supabase.from('resources').select('*').eq('user_id', userId);
          if (res.data && res.data.length > 0) return res;
          const fsData = await fetchFirestoreCollection(userId, 'resources').catch(() => []);
          return { data: fsData };
        })();
      }

      if (!view || view === 'Academic') {
        jobs.academicProgress = (async () => {
          const res = await supabase.from('academic_progress').select('*').eq('user_id', userId);
          if (res.data && res.data.length > 0) return res;
          const fsData = await fetchFirestoreCollection(userId, 'academic_progress').catch(() => []);
          return { data: fsData };
        })();
        jobs.academicSettings = (async () => {
          const res = await supabase.from('academic_settings').select('*').eq('user_id', userId).single();
          if (res.data) return res;
          const fsData = await fetchFirestoreDoc(userId, 'academic_settings', 'default').catch(() => null)
            || await fetchFirestoreDoc(userId, 'academic_settings', userId).catch(() => null);
          return { data: fsData };
        })();
        jobs.academicChapters = (async () => {
          const res = await supabase.from('academic_chapters').select('*').eq('user_id', userId);
          if (res.data && res.data.length > 0) return res;
          const fsData = await fetchFirestoreCollection(userId, 'academic_chapters').catch(() => []);
          return { data: fsData };
        })();
        jobs.academicRoutines = (async () => {
          const res = await supabase.from('academic_routines').select('*').eq('user_id', userId);
          if (res.data && res.data.length > 0) return res;
          const fsData = await fetchFirestoreCollection(userId, 'academic_routines').catch(() => []);
          return { data: fsData };
        })();
      }

      const keys = Object.keys(jobs);
      const resultsArray = await Promise.all(Object.values(jobs));
      const results: Record<string, any> = {};
      keys.forEach((key, i) => { results[key] = resultsArray[i]; });

      // Build New State Object
      setState(prev => {
        let next = { ...prev };

        if (results.profile?.data) {
          const pd = results.profile.data;
          next.profile = {
            username: pd.username || prev.profile?.username || '',
            fullName: pd.full_name || pd.fullName || prev.profile?.fullName || '',
            avatarUrl: pd.avatar_url || pd.avatarUrl || prev.profile?.avatarUrl,
            institution: pd.institution || prev.profile?.institution || '',
            class: pd.class || prev.profile?.class || '',
            subjectGroup: pd.subject_group || pd.subjectGroup || prev.profile?.subjectGroup || '',
            year: pd.year || prev.profile?.year || '',
            gender: pd.gender || prev.profile?.gender || 'Male',
            guildRole: pd.guildRole || pd.guild_role || (prev.profile as any)?.guildRole || null,
            guildId: pd.guildId || pd.guild_id || (prev.profile as any)?.guildId || null,
            guildName: pd.guildName || pd.guild_name || (prev.profile as any)?.guildName || null,
            guildTag: pd.guildTag || pd.guild_tag || (prev.profile as any)?.guildTag || null
          } as any;
          next.gender = pd.gender || prev.gender;
          try {
            localStorage.setItem(BYD_PERSISTED_PROFILE_KEY, JSON.stringify(next.profile));
          } catch {}

          // Sync & sanitize unlocked & equipped badges from Firestore / Supabase database
          const rawEquipped = pd.equipped_badges ?? pd.equippedBadges;
          let sanitizedEquipped = rawEquipped !== undefined ? sanitizeEquippedBadges(rawEquipped) : prev.equippedBadges;
          
          let localCachedEquipped: (string | null)[] = [null, null, null];
          try {
            const rawCache = localStorage.getItem('byd_equipped_badges');
            if (rawCache) localCachedEquipped = sanitizeEquippedBadges(rawCache);
          } catch {}

          // If remote had no equipped badges but local state or localStorage has them, preserve local
          if (!sanitizedEquipped.some(Boolean)) {
            if (prev.equippedBadges.some(Boolean)) {
              sanitizedEquipped = prev.equippedBadges;
            } else if (localCachedEquipped.some(Boolean)) {
              sanitizedEquipped = localCachedEquipped;
            }
          }

          let localCachedUnlocked: string[] = [];
          try {
            const rawUnl = localStorage.getItem('byd_unlocked_badges');
            if (rawUnl) localCachedUnlocked = sanitizeUnlockedBadges(rawUnl);
          } catch {}

          const rawBadges = pd.badges || pd.unlocked_badges || pd.unlockedBadgeIds || pd.badges_unlocked;
          const sanitizedBadges = sanitizeUnlockedBadges(rawBadges);
          const combinedBadges = Array.from(new Set([
            ...sanitizedBadges,
            ...(prev.unlockedBadgeIds || []),
            ...localCachedUnlocked,
            ...sanitizedEquipped.filter(Boolean) as string[]
          ]));

          next.unlockedBadgeIds = combinedBadges;
          next.equippedBadges = sanitizedEquipped;

          try {
            localStorage.setItem('byd_equipped_badges', JSON.stringify(sanitizedEquipped));
            localStorage.setItem('byd_unlocked_badges', JSON.stringify(combinedBadges));
          } catch {}

          // XP, Level & Total XP Persistence from Firestore/Supabase
          const remoteXP = Number(pd.xp ?? pd.xp_points ?? 0);
          const remoteLevel = Math.max(1, Number(pd.level ?? 1));
          const remoteTotalXP = Number(pd.total_xp ?? 0);

          let localSavedXP = 0;
          let localSavedLevel = 1;
          let localSavedTotal = 0;
          try {
            localSavedXP = Number(localStorage.getItem('byd_user_xp') || 0);
            localSavedLevel = Math.max(1, Number(localStorage.getItem('byd_user_level') || 1));
            localSavedTotal = Number(localStorage.getItem('byd_user_total_xp') || 0);
          } catch {}

          const resolvedLevel = Math.max(prev.level, localSavedLevel, remoteLevel);
          let resolvedXP = Math.max(prev.xp, localSavedXP, remoteXP);
          if (remoteLevel > prev.level && remoteLevel > localSavedLevel) {
            resolvedXP = remoteXP;
          }
          const resolvedTotalXP = Math.max(prev.totalXP || 0, localSavedTotal, remoteTotalXP);

          next.xp = resolvedXP;
          next.level = resolvedLevel;
          next.totalXP = resolvedTotalXP;
          next.weeklyRank = resolvedLevel > 1 ? `#${Math.max(1, 20 - resolvedLevel)}` : "Top 25%";
          next.globalRank = resolvedLevel > 1 ? `#${Math.max(1, 200 - resolvedLevel * 5)}` : "Top 30%";
          next.topSkill = prev.focusTime > 300 ? "Deep Focus" : "Focus Initiate";

          try {
            localStorage.setItem('byd_user_xp', String(resolvedXP));
            localStorage.setItem('byd_user_level', String(resolvedLevel));
            localStorage.setItem('byd_user_total_xp', String(resolvedTotalXP));
          } catch {}

          // Auto-repair / normalize Firestore fields if any broken/nested structure exists or missing
          const needsRepair = !Array.isArray(pd.equipped_badges) ||
            pd.badges === undefined ||
            pd.equipped_badges === undefined ||
            pd.xp === undefined ||
            pd.level === undefined ||
            remoteXP < resolvedXP ||
            remoteLevel < resolvedLevel ||
            JSON.stringify(pd.equipped_badges) !== JSON.stringify(sanitizedEquipped) ||
            JSON.stringify(pd.badges) !== JSON.stringify(combinedBadges);

          if (needsRepair) {
            syncItemToFirestore(userId, 'profiles', {
              badges: combinedBadges,
              equipped_badges: sanitizedEquipped,
              xp: resolvedXP,
              level: resolvedLevel,
              total_xp: resolvedTotalXP
            }, 'upsert');
          }

          const isDepexCloudDeclared = pd.depex_mode !== undefined && pd.depex_mode !== null;
          if (isDepexCloudDeclared && !pd.depex_mode) {
            next.depexMode = false;
            next.depexLockedUntil = null;
            try {
              localStorage.setItem('byd_depex_mode', 'false');
              localStorage.removeItem('byd_depex_locked_until');
            } catch {}
          } else {
            const cloudDepexLock = pd.depex_locked_until && new Date(pd.depex_locked_until).getTime() > Date.now()
              ? pd.depex_locked_until
              : null;

            if (cloudDepexLock) {
              next.depexLockedUntil = cloudDepexLock;
              next.depexMode = true;
              try {
                localStorage.setItem('byd_depex_mode', 'true');
                localStorage.setItem('byd_depex_locked_until', cloudDepexLock);
              } catch {}
            } else if (isDepexCloudDeclared) {
              next.depexMode = Boolean(pd.depex_mode);
              next.depexLockedUntil = null;
              try {
                localStorage.setItem('byd_depex_mode', String(next.depexMode));
                if (!next.depexMode) localStorage.removeItem('byd_depex_locked_until');
              } catch {}
            } else {
              try {
                const cached = localStorage.getItem('byd_depex_mode');
                next.depexMode = cached !== null ? cached === 'true' : prev.depexMode;
              } catch {
                next.depexMode = prev.depexMode;
              }
            }
          }
        }

        if (results.tasks?.data) next.tasks = results.tasks.data;
        if (results.streak?.data) {
          const sd = results.streak.data;
          let fs = sd.streak_count || 0;
          let flsd = sd.last_streak_date || null;
          let fcmd = sd.consecutive_missed_days || 0;
          let fsssd = sd.season_start_date || today;

          if (flsd) {
             const daysSince = getDayDifference(flsd, today);
             fcmd = (daysSince > 0 && flsd !== today) ? daysSince : 0;
          }

          const isRemoteNewer = !prev.lastStreakDate || (flsd && flsd > prev.lastStreakDate);
          const isRemoteHigher = fs > prev.streak;

          if (isRemoteNewer || (flsd === prev.lastStreakDate && isRemoteHigher)) {
            next.streak = fs; 
            next.lastStreakDate = flsd;
            next.consecutiveMissedDays = fcmd; 
            next.streakSeasonStartDate = fsssd;
          }
        }

        if (results.healthLogs?.data) {
          next.healthHistory = results.healthLogs.data;
          const health = results.healthLogs.data.find((h: any) => h.entry_date === today);
          if (health) {
            next.hydrationIntake = Math.max(prev.hydrationIntake || 0, health.hydration || 0);
            next.steps = Math.max(prev.steps || 0, health.steps || 0);
            next.sleepHours = Math.max(prev.sleepHours || 0, health.sleep_hours || 0);
            next.sleepSessions = Math.max(prev.sleepSessions || 0, health.sleep_sessions || 0);
            next.consumedCalories = Math.max(prev.consumedCalories || 0, health.calories || 0);
            
            const totalScreenMins = health.screen_time_minutes || 0;
            const currentScreenMins = (prev.screenTimeHours || 0) * 60 + (prev.screenTimeMinutes || 0);
            const finalScreenMins = Math.max(currentScreenMins, totalScreenMins);
            
            next.screenTimeHours = Math.floor(finalScreenMins / 60);
            next.screenTimeMinutes = finalScreenMins % 60;
          }
        }

        const dsSetting = results.prefs?.data;
        if (dsSetting) {
          const mins = dsSetting.daily_focus_goal_minutes;
          if (typeof mins === 'number' && mins > 0) {
            const h = mins / 60;
            next.dailyGoalHours = h;
            try {
              localStorage.setItem('byd_daily_goal_hours', String(h));
            } catch {}
          }
          next.healthTargets = {
            calories: String(dsSetting.daily_calorie_goal || 2000),
            footsteps: String(dsSetting.daily_step_goal || 10000),
            sleep: String(dsSetting.daily_sleep_goal || 8),
            hydration: String(dsSetting.daily_hydration_goal || 8),
            screenTime: String(dsSetting.daily_screen_time_goal || 4)
          };
        }

        if (results.focus) {
          next.focusHistory = results.focus;
          const todayStr = getLocalDateString(new Date());
          const todaySessions = results.focus.filter((s: any) => {
            const dateStr = getLocalDateString(new Date(s.start_time || s.timestamp));
            return dateStr === todayStr;
          });

          let tNet = 0, tAtt = 0, scs: number[] = [];
          todaySessions.forEach((s: any) => {
            const dur = s.session_duration || 0;
            const sc = s.growth_percentage || 0;
            tAtt += dur; tNet += Math.trunc((sc / 100) * dur);
            scs.push(sc);
          });
          
          next.totalNetFocusTime = Math.max(prev.totalNetFocusTime || 0, tNet);
          next.dailyTotalFocusTime = Math.max(prev.dailyTotalFocusTime || 0, tAtt);
          next.dailySessions = Math.max(prev.dailySessions || 0, results.focus.length);
          
          next.detoxPercent = next.dailyTotalFocusTime > 0 
            ? Math.round((next.totalNetFocusTime / next.dailyTotalFocusTime) * 10000) / 100 
            : 100;
            
          next.sessionScores = scs.length >= (prev.sessionScores?.length || 0) ? scs : prev.sessionScores;
          next.hasFetchedFocusData = true;
        }

        if (results.mood?.data?.length > 0) next.latestMood = { text: results.mood.data[0].note, emoji: results.mood.data[0].mood_type };

        if (results.resources?.data) {
          if (!prev.syncQueue?.some(item => item && item.table === 'resources')) {
            next.resources = results.resources.data.map((r: any) => ({ 
              id: r.id, title: r.title, url: r.url, type: r.type, 
              subject_id: r.subject_id, is_completed: r.is_completed 
            }));
          }
        }

        if (results.academicProgress?.data) next.academicSubjects = results.academicProgress.data;
        if (results.academicSettings?.data) {
          const aS = results.academicSettings.data;
          next.academicSettings = { examDate: aS.exam_date || null, focusSubjectId: aS.focus_subject_id || null, prepStartDate: aS.prep_start_date || null };
        }
        if (results.academicChapters?.data) {
          const cloudChapters = (results.academicChapters.data as any[]).map(c => ({
            id: c.id,
            subject_id: c.subject_id,
            chapter_name: c.chapter_name,
            is_weak: c.is_weak,
            is_important: c.is_important,
            is_active: c.is_active,
            read_textbook: c.read_textbook,
            watch_class: c.watch_class,
            practice_problems: c.practice_problems,
            make_notes: c.make_notes,
            resources: c.resources,
            _timestamp: c._timestamp
          })) as AcademicChapter[];
          const defaultChapters = generateDefaultChapters(userId);

          // Optimization: Pre-index cloud and local chapters for O(1) access
          const cloudChaptersMap = new Map<string, AcademicChapter>(cloudChapters.map(c => [c.id, c]));
          const localChaptersMap = new Map<string, AcademicChapter>(prev.academicChapters.map(c => [c.id, c]));

          const mergedChapters: AcademicChapter[] = defaultChapters.map(defaultCh => {
            const cloudCh = cloudChaptersMap.get(defaultCh.id);
            const localCh = localChaptersMap.get(defaultCh.id);
            let localTimestamp = localCh?._timestamp || 0;
            const cloudTimestamp = cloudCh?._timestamp || 0;
            if (localTimestamp > cloudTimestamp) return localCh || defaultCh;
            if (cloudCh) return {
              id: cloudCh.id, subject_id: cloudCh.subject_id, chapter_name: cloudCh.chapter_name,
              is_weak: cloudCh.is_weak ?? (localCh?.is_weak ?? false), is_important: cloudCh.is_important ?? (localCh?.is_important ?? false),
              is_active: cloudCh.is_active ?? (localCh?.is_active ?? true), read_textbook: cloudCh.read_textbook ?? (localCh?.read_textbook ?? false),
              watch_class: cloudCh.watch_class ?? (localCh?.watch_class ?? false), practice_problems: cloudCh.practice_problems ?? (localCh?.practice_problems ?? false),
              make_notes: cloudCh.make_notes ?? (localCh?.make_notes ?? false), resources: Array.isArray(cloudCh.resources) ? cloudCh.resources : (localCh?.resources ?? []),
              _timestamp: cloudCh._timestamp || 0
            };
            return localCh || defaultCh;
          });
          next.academicChapters = mergedChapters;
          next.academicSubjects = calculateAllSubjectsProgress(mergedChapters, userId);
        }
        if (results.academicRoutines?.data) {
          next.academicRoutines = results.academicRoutines.data;
        }

        next.isSyncing = false;
        next.lastResetDate = today;
        next.lastSyncTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

        return next;
      });

      // Invalidate queries so TanStack Query hooks re-fetch fresh data
      queryClient.invalidateQueries();
    } catch (error) {
      logger.error("Master Sync failed:", error);
      setState(prev => ({ 
        ...prev, 
        isSyncing: false,
        lastSyncTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
      }));
    } finally {
      isSyncingRef.current = false;
      setIsDataLoading(false);
    }
  }, []);

  const syncData = masterSync;
  const fetchUserData = masterSync;

  // Auth & Sync
  useEffect(() => {
    let isMounted = true;
    let lastSyncedUid: string | null = null;

    // Clean up any stale legacy mock sessions from localStorage
    try {
      const raw = localStorage.getItem('byd_auth_session');
      if (raw && (raw.includes('local-user-001') || raw.includes('@byd.local') || raw.includes('tasnem@byd.local'))) {
        localStorage.removeItem('byd_auth_session');
      }
    } catch {}

    const applyAuthenticatedFirebaseUser = (fbUser: any) => {
      if (!isMounted || !fbUser) return;
      const existingProfile = stateRef.current.profile;
      const fallbackUsername = fbUser.displayName?.toLowerCase().replace(/\s+/g, '_') || fbUser.email?.split('@')[0] || 'user';
      const username = existingProfile?.username || fallbackUsername;
      const user: User = {
        id: fbUser.uid,
        email: fbUser.email || '',
        uniqueId: fbUser.uid,
        daysActive: stateRef.current.daysActive || 1,
        lastActiveDate: new Date().toISOString(),
        user_metadata: {
          full_name: fbUser.displayName || existingProfile?.fullName || fbUser.email?.split('@')[0] || 'User',
          username,
          avatar_url: fbUser.photoURL || existingProfile?.avatarUrl || undefined,
        },
      };
      const profile = {
        ...existingProfile,
        fullName: existingProfile?.fullName || fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
        username,
        avatarUrl: existingProfile?.avatarUrl || fbUser.photoURL || undefined,
      };

      try {
        localStorage.removeItem(BYD_EXPLICIT_LOGOUT_KEY);
        localStorage.setItem(BYD_PERSISTED_USER_KEY, JSON.stringify(user));
        localStorage.setItem(BYD_PERSISTED_PROFILE_KEY, JSON.stringify(profile));
      } catch {}
      backupFirebaseAuthSession(fbUser);

      stateRef.current.user = user;
      stateRef.current.profile = profile;
      setState(prev => ({ ...prev, user, profile }));

      if (lastSyncedUid !== fbUser.uid) {
        lastSyncedUid = fbUser.uid;
        masterSync(undefined, user);
      }
      setIsAuthReady(true);
    };

    // Listen for Firebase auth & token refresh changes as primary source of truth
    const unregisterFirebase = onFirebaseIdTokenChanged(firebaseAuth, async (fbUser) => {
      if (fbUser) {
        applyAuthenticatedFirebaseUser(fbUser);
        return;
      }

      // Wait for Firebase Auth persistence initialization to finish completely before deciding user is logged out
      try {
        if (typeof (firebaseAuth as any).authStateReady === 'function') {
          await (firebaseAuth as any).authStateReady();
        }
      } catch {}

      if (!isMounted) return;

      // Re-check currentUser after authStateReady resolves
      if (firebaseAuth.currentUser) {
        applyAuthenticatedFirebaseUser(firebaseAuth.currentUser);
        return;
      }

      const explicitLogout = (() => {
        try {
          return localStorage.getItem(BYD_EXPLICIT_LOGOUT_KEY) === 'true';
        } catch {
          return false;
        }
      })();

      // If offline and user never explicitly logged out, preserve cached session so offline wakeup never logs user out
      if (!explicitLogout && typeof navigator !== 'undefined' && !navigator.onLine && stateRef.current.user) {
        setIsDataLoading(false);
        setIsAuthReady(true);
        return;
      }

      // Genuine unauthenticated state
      lastSyncedUid = null;
      clearPersistedAuthBackup();
      stateRef.current.user = null;
      stateRef.current.profile = null;
      setState(prev => ({ ...prev, user: null, profile: null }));
      setIsDataLoading(false);
      setIsAuthReady(true);
    });

    // Silently refresh token when user returns to app after days/hours or regains internet
    const refreshSessionOnResume = () => {
      const current = firebaseAuth.currentUser;
      if (current && (typeof document === 'undefined' || document.visibilityState === 'visible')) {
        current.getIdToken(false)
          .then(() => backupFirebaseAuthSession(current))
          .catch(() => {});
      }
    };

    window.addEventListener('online', refreshSessionOnResume);
    document.addEventListener('visibilitychange', refreshSessionOnResume);

    // Listen for fallback local auth changes without wiping active Firebase sessions
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        const user = session.user as unknown as User;
        const profile = { 
          fullName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
          avatarUrl: user.user_metadata?.avatar_url 
        };
        stateRef.current.user = user;
        stateRef.current.profile = profile;
        setState(prev => ({ ...prev, user, profile }));
        masterSync(undefined, user);
        setIsAuthReady(true);
      } else {
        try {
          if (typeof (firebaseAuth as any).authStateReady === 'function') {
            await (firebaseAuth as any).authStateReady();
          }
        } catch {}
        if (!isMounted) return;
        const explicitLogout = (() => {
          try {
            return localStorage.getItem(BYD_EXPLICIT_LOGOUT_KEY) === 'true';
          } catch {
            return false;
          }
        })();
        if (!firebaseAuth.currentUser && (explicitLogout || !stateRef.current.user)) {
          setIsDataLoading(false);
          stateRef.current.user = null;
          stateRef.current.profile = null;
          if (explicitLogout) {
            clearState();
          }
          setIsAuthReady(true);
        }
      }
    });

    return () => {
      isMounted = false;
      window.removeEventListener('online', refreshSessionOnResume);
      document.removeEventListener('visibilitychange', refreshSessionOnResume);
      subscription.unsubscribe();
      unregisterFirebase();
    };
  }, [masterSync, clearState]);

  // BYD Offline Protocol: Automatic Background Sync Listener
  useEffect(() => {
    const handleOnline = () => {
      logger.log("BYD Offline Protocol: Internet connection established. Starting background sync...");
      syncOfflineQueue();
      processSyncQueue();
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncOfflineQueue, processSyncQueue]);

  // Background Sync: Every 5 minutes
  useEffect(() => {
    if (!state.user) return;
    
    const uId = state.user.id;
    // Debounce masterSync to prevent multiple quick events from triggering redundant fetches
    let syncTimeout: NodeJS.Timeout;
    const triggerDebouncedSync = (reason: string) => {
        logger.log(`Real-time change detected (${reason}), scheduling sync...`);
        clearTimeout(syncTimeout);
        syncTimeout = setTimeout(() => {
            masterSync();
        }, 1000);
    };

    // Generic channel for all relevant tables
    const realtimeChannel = supabase
      .channel('master_sync_channel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${uId}` }, 
        (payload) => {
            // Check payload fields. We could directly update State here or just trigger masterSync
            logger.log('Profile change:', payload);
            triggerDebouncedSync('profiles');
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_preferences', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('user_preferences')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'focus_logs', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('focus_logs')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('sessions')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_streaks', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('user_streaks')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'academic_progress', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('academic_progress')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'academic_settings', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('academic_settings')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'academic_chapters', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('academic_chapters')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'academic_routines', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('academic_routines')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planner_tasks', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('planner_tasks')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'health_logs', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('health_logs')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mood_entries', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('mood_entries')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'resources', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('resources')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'guarded_websites', filter: `user_id=eq.${uId}` }, 
        () => triggerDebouncedSync('guarded_websites')
      )
      .subscribe();

    // Firestore Realtime Listener for cross-browser / multi-device synchronization
    const unsubscribeFirestore = subscribeToFirestoreUserData(uId, {
      onProfile: (pd) => {
        if (!pd) return;
        setState(prev => {
          let localCachedEquipped: (string | null)[] = [null, null, null];
          try {
            const rawCache = localStorage.getItem('byd_equipped_badges');
            if (rawCache) localCachedEquipped = sanitizeEquippedBadges(rawCache);
          } catch {}

          const rawEquipped = pd.equipped_badges ?? pd.equippedBadges;
          let sanitizedEquipped = rawEquipped !== undefined ? sanitizeEquippedBadges(rawEquipped) : prev.equippedBadges;
          
          // If remote had no equipped badges but local state or localStorage has them, preserve local
          if (!sanitizedEquipped.some(Boolean)) {
            if (prev.equippedBadges.some(Boolean)) {
              sanitizedEquipped = prev.equippedBadges;
            } else if (localCachedEquipped.some(Boolean)) {
              sanitizedEquipped = localCachedEquipped;
            }
            if (sanitizedEquipped.some(Boolean) && uId) {
              syncItemToFirestore(uId, 'profiles', { equipped_badges: sanitizedEquipped }, 'upsert');
            }
          }

          let localCachedUnlocked: string[] = [];
          try {
            const rawUnl = localStorage.getItem('byd_unlocked_badges');
            if (rawUnl) localCachedUnlocked = sanitizeUnlockedBadges(rawUnl);
          } catch {}

          const rawBadges = pd.badges || pd.unlocked_badges || pd.unlockedBadgeIds || pd.badges_unlocked;
          const sanitizedBadges = sanitizeUnlockedBadges(rawBadges);
          const combinedBadges = Array.from(new Set([
            ...sanitizedBadges,
            ...(prev.unlockedBadgeIds || []),
            ...localCachedUnlocked,
            ...sanitizedEquipped.filter(Boolean) as string[]
          ]));

          try {
            localStorage.setItem('byd_equipped_badges', JSON.stringify(sanitizedEquipped));
            localStorage.setItem('byd_unlocked_badges', JSON.stringify(combinedBadges));
          } catch {}

          return {
            ...prev,
            profile: {
              username: pd.username || prev.profile?.username || '',
              fullName: pd.full_name || pd.fullName || prev.profile?.fullName || '',
              avatarUrl: pd.avatar_url || pd.avatarUrl || prev.profile?.avatarUrl,
              institution: pd.institution || prev.profile?.institution || '',
              class: pd.class || prev.profile?.class || '',
              subjectGroup: pd.subject_group || prev.profile?.subjectGroup || '',
              year: pd.year || prev.profile?.year || '',
              gender: pd.gender || prev.profile?.gender || 'Male'
            },
            unlockedBadgeIds: combinedBadges,
            equippedBadges: sanitizedEquipped,
            xp: pd.xp !== undefined ? Number(pd.xp) : prev.xp,
            level: pd.level !== undefined ? Math.max(1, Number(pd.level)) : prev.level,
            totalXP: pd.total_xp !== undefined ? Number(pd.total_xp) : (prev.totalXP || 0),
            weeklyRank: (pd.level !== undefined ? Number(pd.level) : prev.level) > 1 ? `#${Math.max(1, 20 - (pd.level !== undefined ? Number(pd.level) : prev.level))}` : "Top 25%",
            globalRank: (pd.level !== undefined ? Number(pd.level) : prev.level) > 1 ? `#${Math.max(1, 200 - (pd.level !== undefined ? Number(pd.level) : prev.level) * 5)}` : "Top 30%",
            gender: pd.gender || prev.gender,
            depexLockedUntil: (() => {
              if (pd.depex_mode === false || !pd.depex_locked_until) {
                try { localStorage.removeItem('byd_depex_locked_until'); } catch {}
                return null;
              }
              const cloudLock = new Date(pd.depex_locked_until).getTime() > Date.now() ? pd.depex_locked_until : null;
              if (cloudLock) {
                try { localStorage.setItem('byd_depex_locked_until', cloudLock); } catch {}
                return cloudLock;
              }
              try { localStorage.removeItem('byd_depex_locked_until'); } catch {}
              return null;
            })(),
            depexMode: (() => {
              if (pd.depex_mode !== undefined && pd.depex_mode !== null) {
                const isDepexOn = Boolean(pd.depex_mode);
                try {
                  localStorage.setItem('byd_depex_mode', String(isDepexOn));
                  if (!isDepexOn) localStorage.removeItem('byd_depex_locked_until');
                } catch {}
                return isDepexOn;
              }
              const cloudLock = pd.depex_locked_until && new Date(pd.depex_locked_until).getTime() > Date.now() ? pd.depex_locked_until : null;
              if (cloudLock) {
                try { localStorage.setItem('byd_depex_mode', 'true'); } catch {}
                return true;
              }
              try {
                const cached = localStorage.getItem('byd_depex_mode');
                return cached !== null ? cached === 'true' : prev.depexMode;
              } catch {
                return prev.depexMode;
              }
            })()
          };
        });
      },
      onAcademicChapters: (cloudChapters) => {
        if (!cloudChapters || cloudChapters.length === 0) return;
        setState(prev => {
          const defaultChapters = generateDefaultChapters(uId);
          const mergedChapters = defaultChapters.map(defaultCh => {
            const cloudCh = cloudChapters.find((c: any) => c.id === defaultCh.id);
            const localCh = prev.academicChapters.find(c => c.id === defaultCh.id);
            let localTimestamp = localCh?._timestamp || 0;
            const cloudTimestamp = cloudCh?._timestamp || 0;
            if (localTimestamp > cloudTimestamp) return localCh || defaultCh;
            if (cloudCh) {
              return {
                id: cloudCh.id,
                subject_id: cloudCh.subject_id || defaultCh.subject_id,
                chapter_name: cloudCh.chapter_name || defaultCh.chapter_name,
                is_weak: cloudCh.is_weak ?? false,
                is_important: cloudCh.is_important ?? false,
                is_active: cloudCh.is_active ?? true,
                read_textbook: cloudCh.read_textbook ?? false,
                watch_class: cloudCh.watch_class ?? false,
                practice_problems: cloudCh.practice_problems ?? false,
                make_notes: cloudCh.make_notes ?? false,
                resources: Array.isArray(cloudCh.resources) ? cloudCh.resources : (localCh?.resources ?? []),
                _timestamp: cloudCh._timestamp || 0
              };
            }
            return localCh || defaultCh;
          });
          const updatedSubjects = calculateAllSubjectsProgress(mergedChapters, uId);
          return {
            ...prev,
            academicChapters: mergedChapters,
            academicSubjects: updatedSubjects
          };
        });
      },
      onAcademicSettings: (aS) => {
        if (!aS) return;
        setState(prev => ({
          ...prev,
          academicSettings: {
            examDate: aS.exam_date || aS.examDate || prev.academicSettings.examDate,
            focusSubjectId: aS.focus_subject_id || aS.focusSubjectId || prev.academicSettings.focusSubjectId,
            prepStartDate: aS.prep_start_date || aS.prepStartDate || prev.academicSettings.prepStartDate
          }
        }));
      },
      onPlannerTasks: (tasks) => {
        if (!tasks) return;
        setState(prev => ({ ...prev, tasks }));
      },
      onHealthLogs: (logs) => {
        if (!logs) return;
        setState(prev => {
          const today = getLocalDateString(new Date());
          const health = logs.find((h: any) => h.entry_date === today || h.logDate === today);
          let next = { ...prev, healthHistory: logs };
          if (health) {
            next.hydrationIntake = Math.max(prev.hydrationIntake || 0, health.hydration || health.waterMl || 0);
            next.steps = Math.max(prev.steps || 0, health.steps || 0);
            next.sleepHours = Math.max(prev.sleepHours || 0, health.sleep_hours || health.sleepHours || 0);
            next.consumedCalories = Math.max(prev.consumedCalories || 0, health.calories || 0);
          }
          return next;
        });
      },
      onGuardedWebsites: (websites) => {
        if (!websites) return;
        const mapped = websites.map((w: any) => ({
          id: w.id || w.website_id || w.websiteId,
          name: w.name || '',
          url: w.url || '',
          duration: Number(w.duration) || 30,
          start_time: w.start_time || w.startTime || null,
          is_active: Boolean(w.is_active !== undefined ? w.is_active : w.isActive)
        })).filter(w => w.id && w.name && w.url);
        setState(prev => ({ ...prev, guardedWebsites: mapped }));
      },
      onAcademicRoutines: (routines) => {
        if (!routines) return;
        setState(prev => ({ ...prev, academicRoutines: routines }));
      },
      onStreaks: (sd) => {
        if (!sd) return;
        setState(prev => ({
          ...prev,
          streak: sd.streak_count ?? sd.currentStreak ?? prev.streak,
          lastStreakDate: sd.last_streak_date ?? sd.lastActivityDate ?? prev.lastStreakDate
        }));
      },
      onPreferences: (prefs) => {
        if (!prefs) return;
        const mins = prefs.daily_focus_goal_minutes;
        if (typeof mins === 'number' && mins > 0) {
          const h = mins / 60;
          try {
            localStorage.setItem('byd_daily_goal_hours', String(h));
          } catch {}
          setState(prev => ({
            ...prev,
            dailyGoalHours: h
          }));
        }
      },
      onFocusLogs: (logs) => {
        if (!logs || logs.length === 0) return;
        setState(prev => {
          const map = new Map<string, any>();
          (prev.focusHistory || []).forEach(item => {
            const key = item.id || item.session_id || JSON.stringify(item);
            map.set(key, item);
          });
          logs.forEach(item => {
            const key = item.id || item.session_id || JSON.stringify(item);
            map.set(key, { ...(map.get(key) || {}), ...item });
          });
          return { ...prev, focusHistory: Array.from(map.values()), hasFetchedFocusData: true };
        });
      },
      onSessions: (sessions) => {
        if (!sessions || sessions.length === 0) return;
        setState(prev => {
          const map = new Map<string, any>();
          (prev.focusHistory || []).forEach(item => {
            const key = item.id || item.session_id || JSON.stringify(item);
            map.set(key, item);
          });
          sessions.forEach(s => {
            const mapped = { ...s, session_duration: s.total_duration || s.session_duration, growth_percentage: s.detox_score ?? s.growth_percentage };
            const key = s.session_id || s.id || `legacy_${s.id}`;
            map.set(key, { ...(map.get(key) || {}), ...mapped });
          });
          return { ...prev, focusHistory: Array.from(map.values()), hasFetchedFocusData: true };
        });
      },
      onDepexState: (ds) => {
        if (!ds) return;
        setState(prev => {
          let resolvedLockUntil: string | null = null;
          if (ds.isActive && ds.isTimerLocked) {
            if (ds.lockedUntilTs && typeof ds.lockedUntilTs.toDate === 'function') {
              const tsDate = ds.lockedUntilTs.toDate();
              if (tsDate.getTime() > Date.now()) {
                resolvedLockUntil = tsDate.toISOString();
              }
            } else if (ds.lockedUntil && new Date(ds.lockedUntil).getTime() > Date.now()) {
              resolvedLockUntil = ds.lockedUntil;
            }
          }

          const nextDepexMode = resolvedLockUntil ? true : Boolean(ds.isActive);
          try {
            localStorage.setItem('byd_depex_mode', String(nextDepexMode));
            if (resolvedLockUntil) {
              localStorage.setItem('byd_depex_locked_until', resolvedLockUntil);
            } else {
              localStorage.removeItem('byd_depex_locked_until');
            }
          } catch {}

          return {
            ...prev,
            depexMode: nextDepexMode,
            depexLockedUntil: resolvedLockUntil
          };
        });
      }
    });

    const syncInterval = setInterval(() => {
      masterSync();
    }, 5 * 60 * 1000); // 5 minutes
    
    return () => {
      clearInterval(syncInterval);
      clearTimeout(syncTimeout);
      unsubscribeFirestore();
      supabase.removeChannel(realtimeChannel);
    };
  }, [state.user?.id, masterSync]);

  // Window Focus & Visibility Revalidation (SWR Pattern)
  useEffect(() => {
    if (!state.user) return;

    let lastRevalidate = 0;
    const REVALIDATE_COOLDOWN = 10000; // 10 seconds cooldown to prevent spam

    const handleRevalidate = () => {
      const now = Date.now();
      if (now - lastRevalidate < REVALIDATE_COOLDOWN) return;

      if (document.visibilityState === 'visible') {
        logger.log("BYD Protocol: Window visibility change - triggering background sync...");
        masterSync();
        lastRevalidate = now;
      }
    };

    const handleFocus = () => {
      const now = Date.now();
      if (now - lastRevalidate < REVALIDATE_COOLDOWN) return;

      logger.log("BYD Protocol: Window focused - triggering background sync...");
      masterSync();
      lastRevalidate = now;
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleRevalidate);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleRevalidate);
    };
  }, [state.user?.id, masterSync]);

  // Isolated Clock State to prevent full-app re-renders on every minute update
  const [clock, setClock] = useState(() => {
    const now = new Date();
    return {
      currentTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
      currentDate: getLocalDateString(now),
      lastSyncTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    };
  });

  const isManualExitRef = useRef(false);
  const isSessionDistractedRef = useRef(false);
  const lastUserActivityTimeRef = useRef<number>(Date.now());
  const isScreenTimeoutOrSleepRef = useRef<boolean>(false);

  // Sync ref with state
  useEffect(() => {
    isSessionDistractedRef.current = state.isSessionDistracted;
  }, [state.isSessionDistracted]);

  // Track user activity to differentiate intentional app-switching from idle screen timeout / sleep
  useEffect(() => {
    const handleUserActivity = () => {
      lastUserActivityTimeRef.current = Date.now();
    };

    window.addEventListener('mousemove', handleUserActivity, { passive: true });
    window.addEventListener('mousedown', handleUserActivity, { passive: true });
    window.addEventListener('keydown', handleUserActivity, { passive: true });
    window.addEventListener('touchstart', handleUserActivity, { passive: true });
    window.addEventListener('wheel', handleUserActivity, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleUserActivity);
      window.removeEventListener('mousedown', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('touchstart', handleUserActivity);
      window.removeEventListener('wheel', handleUserActivity);
    };
  }, []);

  // Distraction Logic - Only trigger on deliberate app switches, NOT on screen timeout or system sleep
  useEffect(() => {
    if (!state.isFocusing) {
      if (isSessionDistractedRef.current) {
        setIsSessionDistracted(false);
      }
      isScreenTimeoutOrSleepRef.current = false;
      return;
    }

    const isUrlSafe = (url: string) => {
      if (!url || typeof url !== 'string') return false;
      const safeDomains = ['notebooklm.google.com', 'youtube.com', 'youtu.be'];
      try {
        const hostname = new URL(url.startsWith('http') ? url : 'https://' + url).hostname;
        // Check hardcoded safe domains
        if (safeDomains.some(domain => hostname === domain || hostname.endsWith('.' + domain))) {
          return true;
        }
        // Check against current session resources
        const savedSession = localStorage.getItem('current_session_tabs');
        if (savedSession) {
          const resources = JSON.parse(savedSession);
          return resources.some((res: any) => {
            try {
              if (!res?.url) return false;
              const resHostname = new URL(res.url.startsWith('http') ? res.url : 'https://' + res.url).hostname;
              return hostname === resHostname || hostname.endsWith('.' + resHostname);
            } catch {
              return false;
            }
          });
        }
      } catch (e) {
        return false;
      }
      return false;
    };

    const handleDistractionStart = (e?: Event) => {
      if (!state.isFocusing) return;
      
      const now = Date.now();
      const timeSinceLastActivity = now - lastUserActivityTimeRef.current;
      const isWindowBlur = e?.type === 'blur';

      // Screen timeout & Sleep detection:
      // If user was idle for > 15 seconds, this blur/visibility loss is an idle screen timeout
      // or laptop going into sleep mode, NOT the user switching to another app.
      if (timeSinceLastActivity > 15000) {
        isScreenTimeoutOrSleepRef.current = true;
        return;
      }
      
      const checkAndTrigger = () => {
        // If window has regained focus and is visible, do not trigger
        if (document.hasFocus() && document.visibilityState === 'visible') {
          return;
        }

        // If it's a window blur, check if we're focused on an iframe (like YouTube)
        if (isWindowBlur && document.activeElement?.tagName === 'IFRAME') {
          const iframe = document.activeElement as HTMLIFrameElement;
          if (isUrlSafe(iframe.src)) {
            return; // Safe resource
          }
        }

        // Check if we just opened a safe window
        if (localStorage.getItem('isInteractingWithSafeResource') === 'true') {
          return;
        }

        isScreenTimeoutOrSleepRef.current = false;
        if (!isSessionDistractedRef.current) {
          setIsSessionDistracted(true);
        }
      };

      if (isWindowBlur) {
        // Small delay needed for activeElement to update when clicking an iframe
        setTimeout(checkAndTrigger, 120);
      } else {
        checkAndTrigger();
      }
    };

    const handleDistractionEnd = () => {
      localStorage.removeItem('isInteractingWithSafeResource');
      isScreenTimeoutOrSleepRef.current = false;
      if (isSessionDistractedRef.current) {
        setIsSessionDistracted(false);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        const timeSinceLastActivity = Date.now() - lastUserActivityTimeRef.current;
        if (timeSinceLastActivity > 15000) {
          // Screen turned off due to timeout or laptop closed/sleeping
          isScreenTimeoutOrSleepRef.current = true;
          return;
        }
        handleDistractionStart();
      } else {
        // Returned to app: if we were paused for screen timeout/sleep or window has focus, end distraction
        if (isScreenTimeoutOrSleepRef.current || document.hasFocus()) {
          handleDistractionEnd();
        }
      }
    };

    // Sleep detection heartbeat (gap of > 2.5s means system suspended/slept)
    let lastHeartbeat = Date.now();
    const sleepDetectorInterval = setInterval(() => {
      const now = Date.now();
      const delta = now - lastHeartbeat;
      if (delta > 2500) {
        // System woke from sleep mode: ensure distraction timer didn't wrongfully trigger
        if (isScreenTimeoutOrSleepRef.current || isSessionDistractedRef.current) {
          if (document.visibilityState === 'visible' || document.hasFocus()) {
            handleDistractionEnd();
          }
        }
      }
      lastHeartbeat = now;
    }, 1000);

    window.addEventListener("blur", handleDistractionStart, { passive: true });
    window.addEventListener("focus", handleDistractionEnd, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange, { passive: true });

    return () => {
      clearInterval(sleepDetectorInterval);
      window.removeEventListener("blur", handleDistractionStart);
      window.removeEventListener("focus", handleDistractionEnd);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [state.isFocusing]);

  // Central Time Engine: Background Monitoring
  const checkResetRef = useRef<() => void>();

  useEffect(() => {
    const checkReset = () => {
      const now = new Date();
      const dateStr = getLocalDateString(now);
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      
      setClock(prev => {
        if (prev.currentTime === timeStr && prev.currentDate === dateStr) {
          return prev;
        }
        return {
          currentTime: timeStr,
          currentDate: dateStr,
          lastSyncTime: timeStr
        };
      });

      setState(prev => {
        // Ghost Clock Sync: Detect Date Transition (Midnight)
        if (prev.currentDate !== dateStr) {
          if (prev.syncQueue && prev.syncQueue.length > 0) {
            logger.log("Central Time Engine: Date transition detected, but sync queue is not empty. Deferring reset...");
            // Trigger sync, will check again next minute
            triggerSync();
            return prev;
          }
          logger.log("Central Time Engine: Date transition detected. Triggering Ghost Clock Reset...");
          return performDailyReset(prev, dateStr, timeStr);
        }
        return prev;
      });
    };

    checkResetRef.current = checkReset;

    // Initial check on mount
    checkReset();

    let timeEngine: NodeJS.Timeout | null = null;
    
    if (!state.isFocusing) {
      timeEngine = setInterval(() => checkResetRef.current?.(), 60000); // Check every minute
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !state.isFocusing) {
        logger.log("App became active. Checking Ghost Clock...");
        checkResetRef.current?.();
      }
    };

    window.addEventListener("visibilitychange", handleVisibilityChange, { passive: true });

    return () => {
      if (timeEngine) clearInterval(timeEngine);
      window.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [state.isFocusing]);

  // Auth Listener (Mock)
  useEffect(() => {
    const savedAuth = localStorage.getItem('blockYourDopamineAuth');
    if (savedAuth) {
      try {
        const authData = JSON.parse(savedAuth);
        setState(prev => ({ 
          ...prev, 
          user: authData.user,
          profile: authData.profile
        }));
      } catch (e) {
        console.error("Failed to parse saved auth", e);
      }
    }
  }, []);

  // Debounced Supabase sync to replace localStorage for user statistics (XP, Level, subject progress, focus time)
  const statsLastSyncTimeRef = useRef<number>(0);
  const statsSyncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const syncStatsToSupabase = async () => {
      if (!state.user) return;
      const uid = state.user.id;
      try {
        statsLastSyncTimeRef.current = Date.now();
        // 1. Sync Profiles (XP, Level, equipped_badges)
        await supabase.from('profiles').upsert({
           id: uid,
           xp: state.xp,
           level: state.level,
           equipped_badges: state.equippedBadges,
           updatedAt: new Date().toISOString()
        });

        // 2. Sync Streaks
        await supabase.from('user_streaks').upsert({
           user_id: uid,
           current_streak: state.streak,
           updatedAt: new Date().toISOString()
        });
        
        // 3. User Preferences (Focus Time Goals)
        await supabase.from('user_preferences').upsert({
           user_id: uid,
           daily_focus_goal_minutes: Math.round(state.dailyGoalHours * 60),
           updatedAt: new Date().toISOString()
        });
        
      } catch (e) {
        console.error("Failed to sync stats to Supabase", e);
      }
    };

    const now = Date.now();
    // Throttle to 500ms
    if (now - statsLastSyncTimeRef.current > 500) {
      syncStatsToSupabase();
    } else {
      if (statsSyncTimeoutRef.current) clearTimeout(statsSyncTimeoutRef.current);
      statsSyncTimeoutRef.current = setTimeout(syncStatsToSupabase, 500);
    }

    return () => {
      if (statsSyncTimeoutRef.current) clearTimeout(statsSyncTimeoutRef.current);
    };
  }, [state.xp, state.level, state.streak, state.dailyGoalHours, state.user]);

  const checkFocusBadges = (history: AppState['weeklyHistory'], currentUnlocked: string[]) => {
    const newUnlocked = new Set(currentUnlocked);
    let changed = false;

    const checkCondition = (weeks: number, minHours: number, minCompletion: number) => {
      if (history.length < weeks) return false;
      const relevantWeeks = history.slice(-weeks);
      return relevantWeeks.every(w => {
        const hours = w.netFocusTime / 3600;
        const completion = w.totalTasks > 0 ? (w.tasksCompleted / w.totalTasks) * 100 : 0;
        return hours >= minHours && completion >= minCompletion;
      });
    };

    // Badge: The Spark (1 week, 5h+)
    if (!newUnlocked.has('f1') && checkCondition(1, 5, 0)) {
      newUnlocked.add('f1');
      changed = true;
    }
    // Badge: Neural Flow (1 week, 5h+, 20%)
    if (!newUnlocked.has('f2') && checkCondition(1, 5, 20)) {
      newUnlocked.add('f2');
      changed = true;
    }
    // Badge: Deep Diver (2 weeks, 6h+, 40%)
    if (!newUnlocked.has('f3') && checkCondition(2, 6, 40)) {
      newUnlocked.add('f3');
      changed = true;
    }
    // Badge: The Architect (2 weeks, 8h+, 60%)
    if (!newUnlocked.has('f4') && checkCondition(2, 8, 60)) {
      newUnlocked.add('f4');
      changed = true;
    }
    // Badge: Unstoppable (3 weeks, 10h+, 80%)
    if (!newUnlocked.has('f5') && checkCondition(3, 10, 80)) {
      newUnlocked.add('f5');
      changed = true;
    }
    // Badge: Apex Focus (3 weeks, 11h+, 90%)
    if (!newUnlocked.has('f6') && checkCondition(3, 11, 90)) {
      newUnlocked.add('f6');
      changed = true;
    }

    if (changed) {
      const finalUnlocked = Array.from(newUnlocked);
      setState(prev => {
        if (prev.user) {
          addToSyncQueue({
            table: 'profiles',
            type: 'update',
            id: prev.user.id,
            data: { badges: finalUnlocked }
          });
          syncItemToFirestore(prev.user.id, 'profiles', { badges: finalUnlocked }, 'update');
        }
        return {
          ...prev,
          unlockedBadgeIds: finalUnlocked,
          notifications: [
            {
              id: generateId(),
              title: "New Badge Unlocked!",
              message: "You've earned a new Focus badge. Check your showroom.",
              time: "Just now"
            },
            ...prev.notifications
          ]
        };
      });
    }
  };

  const logActivity = () => {
    const now = new Date().toISOString();
    setState(prev => {
      const newHealth = { ...prev.badgeHealth };
      
      // Refill health for equipped Health and Focus badges
      prev.equippedBadges.forEach(id => {
        if (!id) return;
        const badge = BADGES.find(b => b.id === id);
        if (badge && (badge.category === 'Health' || badge.category === 'Focus')) {
          newHealth[id] = 100;
        }
      });

      return {
        ...prev,
        lastActivityTimestamp: now,
        badgeHealth: newHealth
      };
    });
  };

  const performDailyReset = (prev: AppState, today: string, timeStr: string): AppState => {
    if (prev.lastResetDate === today) return prev;

    const now = new Date();
    const lastActivity = new Date(prev.lastActivityTimestamp);
    const diffTime = Math.abs(now.getTime() - lastActivity.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    let newUnlockedIds = [...prev.unlockedBadgeIds];
    let newEquipped = [...prev.equippedBadges];
    let newHealth = { ...prev.badgeHealth };

    // Update health metrics without un-equipping the user's loadout
    if (diffDays >= 1) {
      prev.equippedBadges.forEach((id) => {
        if (!id) return;
        const badge = BADGES.find(b => b.id === id);
        if (badge && (badge.category === 'Health' || badge.category === 'Focus')) {
          const currentHealth = prev.badgeHealth[id] ?? 100;
          const healthDecrease = (1 / 7) * 100;
          const updatedHealth = Math.max(10, currentHealth - healthDecrease);
          newHealth[id] = updatedHealth;
        }
      });
    }

    // Weekly History Update (Check if it's Sunday or 7 days passed)
    let newWeeklyHistory = [...prev.weeklyHistory];
    const lastResetDateObj = new Date(prev.lastResetDate);
    const isNewWeek = lastResetDateObj.getDay() === 0 && now.getDay() !== 0; // Simple Sunday check

    if (isNewWeek || prev.weeklyHistory.length === 0) {
      const currentWeekStats = {
        netFocusTime: prev.totalNetFocusTime,
        tasksCompleted: prev.tasksCompleted,
        totalTasks: prev.tasks.length
      };
      newWeeklyHistory.push(currentWeekStats);
      if (newWeeklyHistory.length > 5) newWeeklyHistory.shift();
    } else if (newWeeklyHistory.length > 0) {
      const lastIdx = newWeeklyHistory.length - 1;
      newWeeklyHistory[lastIdx] = {
        netFocusTime: newWeeklyHistory[lastIdx].netFocusTime + prev.totalNetFocusTime,
        tasksCompleted: newWeeklyHistory[lastIdx].tasksCompleted + prev.tasksCompleted,
        totalTasks: newWeeklyHistory[lastIdx].totalTasks + prev.tasks.length
      };
    } else {
      newWeeklyHistory = [{
        netFocusTime: prev.totalNetFocusTime,
        tasksCompleted: prev.tasksCompleted,
        totalTasks: prev.tasks.length
      }];
    }

    // Check badges after updating history
    setTimeout(() => checkFocusBadges(newWeeklyHistory, prev.unlockedBadgeIds), 100);

    // Clear any active session from previous day
    localStorage.removeItem('current_session');
    localStorage.removeItem('distraction_start_time');

    // Streak Reset Logic (Grace Period)
    // Daily Reset Logic: Disabled to prevent streak loss as requested
    /*
    const yesterday = getYesterdayDateString();
    let newStreak = prev.streak;
    if (prev.lastStreakDate && prev.lastStreakDate !== today && prev.lastStreakDate !== yesterday) {
      // Soft reset logic moved or disabled
    }
    */
    const newStreak = prev.streak;

    return {
      ...prev,
      lastResetDate: today,
      currentDate: today,
      lastSyncTime: timeStr,
      streak: newStreak,
      totalNetFocusTime: 0,
      dailyTotalFocusTime: 0,
      dailySessions: 0,
      tasksCompleted: 0,
      physicalFitness: 0,
      detoxPercent: 100,
      sessionScores: [],
      hydrationIntake: 0,
      sleepHours: 0,
      sleepSessions: 0,
      steps: 0,
      consumedCalories: 0,
      screenTimeHours: 0,
      screenTimeMinutes: 0,
      unlockedBadgeIds: newUnlockedIds,
      equippedBadges: newEquipped,
      badgeHealth: newHealth,
      daysActive: prev.daysActive + 1,
      xp: prev.xp,
      level: prev.level,
      totalXP: prev.totalXP || 0,
      tasks: prev.tasks.filter(task => {
        if (!task.date) return true;
        const taskDate = new Date(task.date);
        const currentDate = new Date(today);
        return taskDate >= currentDate;
      })
    };
  };

  const handleDailyReset = () => {
    const now = new Date();
    const today = getLocalDateString(now);
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    setState(prev => performDailyReset(prev, today, timeStr));
  };

  const getRequiredXP = (level: number) => {
    if (level <= 1) return 100;
    return Math.round(100 + (level - 1) * 100);
  };

  const addXP = (amount: number) => {
    if (!amount || amount <= 0) return;
    logActivity();
    setState(prev => {
      let newXP = prev.xp + amount;
      let newLevel = prev.level;
      let newTotalXP = (prev.totalXP || 0) + amount;
      
      let req = getRequiredXP(newLevel);
      while (newXP >= req) {
        newXP -= req;
        newLevel += 1;
        req = getRequiredXP(newLevel);
      }

      try {
        localStorage.setItem('byd_user_xp', String(newXP));
        localStorage.setItem('byd_user_level', String(newLevel));
        localStorage.setItem('byd_user_total_xp', String(newTotalXP));
      } catch {}

      if (prev.user) {
        addToSyncQueue({
          table: 'profiles',
          type: 'update',
          id: prev.user.id,
          data: { xp: newXP, level: newLevel, total_xp: newTotalXP }
        });
        syncItemToFirestore(prev.user.id, 'profiles', {
          xp: newXP,
          level: newLevel,
          total_xp: newTotalXP
        }, 'upsert');
      }

      return { 
        ...prev, 
        xp: newXP, 
        level: newLevel,
        totalXP: newTotalXP,
        weeklyRank: newLevel > 1 ? `#${Math.max(1, 20 - newLevel)}` : "Top 25%",
        globalRank: newLevel > 1 ? `#${Math.max(1, 200 - newLevel * 5)}` : "Top 30%",
        topSkill: prev.focusTime > 300 ? "Deep Focus" : "Focus Initiate"
      };
    });
  };

  const incrementTasks = () => {
    logActivity();
    setState(prev => ({ ...prev, tasksCompleted: prev.tasksCompleted + 1 }));
    addXP(10); // 10 XP per task
  };

  const addFitness = (amount: number) => {
    logActivity();
    setState(prev => ({ ...prev, physicalFitness: Math.min(200, prev.physicalFitness + amount) }));
    addXP(5);
  };

  const toggleFocus = () => {
    setState(prev => ({ ...prev, isFocusing: !prev.isFocusing }));
  };

  const startFocusSession = (durationMinutes: number, subjectId?: string) => {
    if (durationMinutes <= 0) {
      console.warn("Cannot start session: Duration must be greater than 0.");
      return;
    }
    localStorage.removeItem('distraction_start_time');
    localStorage.removeItem('current_session');
    localStorage.removeItem('pending_session'); // Clear any old pending session
    isManualExitRef.current = false;
    const startTime = new Date().toISOString();

    // Aggregating resources if subjectId is provided
    let sessionResources: ChapterResource[] = [];
    if (subjectId) {
      const subjectChapters = state.academicChapters.filter(c => c.subject_id === subjectId);
      sessionResources = subjectChapters.flatMap(c => c.resources || []);
    }

    setState(prev => ({ 
      ...prev, 
      isFocusing: true, 
      currentSessionDuration: durationMinutes,
      currentSessionId: generateId(),
      currentSubjectId: subjectId || null,
      currentSessionResources: sessionResources,
      currentSessionStartTime: startTime,
      isManualExit: false,
      sessionTimeLeft: durationMinutes * 60,
      sessionDistractionTime: 0,
      isSessionDistracted: false
    }));
  };

  const saveSessionFragment = async (netFocusTime: number, totalAttemptedTime: number) => {
    if (!state.user || !state.currentSessionStartTime) return;

    const safeNetFocus = Number.isFinite(netFocusTime) ? netFocusTime : 0;
    const safeTotalAttempted = Number.isFinite(totalAttemptedTime) ? totalAttemptedTime : 0;
    const sessionScore = safeTotalAttempted > 0 
      ? Math.round((safeNetFocus / safeTotalAttempted) * 10000) / 100 
      : 100;

    const fragmentData = {
      user_id: state.user.id,
      session_id: state.currentSessionId,
      session_duration: Math.floor(safeTotalAttempted),
      net_focus_seconds: Math.floor(safeNetFocus),
      total_session_seconds: Math.floor(safeTotalAttempted),
      growth_percentage: Math.round(sessionScore),
      start_time: state.currentSessionStartTime,
      is_draft: true
    };

    // LocalStorage Backup (Primary)

    // Supabase Sync (Background Draft)
    try {
      const { error } = await supabase
        .from('focus_logs')
        .upsert(fragmentData, { onConflict: 'session_id' });
      
      if (!error) {
        console.log("Session fragment (Draft) synced to Supabase.");
      }
    } catch (err) {
      logger.error("Failed to sync draft to Supabase:", err);
    }
  };

  const endFocusSession = async (netFocusTime: number, totalAttemptedTime: number, resourceUsed?: string) => {
    if (!isManualExitRef.current) {
      logger.warn("Attempted to end session without manual exit trigger. Blocked.");
      return;
    }
    // NaN Guards & Absolute Math Support
    let safeNetFocus = Number.isFinite(netFocusTime) ? Math.max(0, netFocusTime) : 0;
    let safeTotalAttempted = Number.isFinite(totalAttemptedTime) ? Math.max(0, totalAttemptedTime) : 0;

    // Validation Guard: Check if we have a better backup in localStorage
    try {
      const pendingSession = localStorage.getItem('pending_session');
      if (pendingSession) {
        const parsed = JSON.parse(pendingSession);
        // If the backup has the same ID but a LONGER duration, use it (prevents truncation)
        if (parsed.session_id === state.currentSessionId && parsed.session_duration > safeTotalAttempted) {
          logger.warn(`Validation Guard: Local storage backup has longer duration (${parsed.session_duration}s) than current session (${safeTotalAttempted}s). Using backup to prevent truncation.`);
          safeTotalAttempted = parsed.session_duration;
          safeNetFocus = parsed.net_focus_seconds || parsed.net_focus_time || safeNetFocus;
        }
      }
    } catch (e) {
      logger.error("Validation Guard Error:", e);
    }

    logActivity();
    
    // The Detox Formula: Hardcoded as requested
    const sessionScore = safeTotalAttempted > 0 
      ? Math.round((safeNetFocus / safeTotalAttempted) * 10000) / 100 
      : 100;

    // 1. OPTIMISTIC UI & State Cleanup
    const today = getLocalDateString(new Date());
    const isNewStreakDay = state.lastStreakDate !== today;
    // IF it's a new day, increment. IF it's today but streak is somehow 0, force to at least 1.
    const finalStreakValue = isNewStreakDay ? state.streak + 1 : Math.max(state.streak, 1);
    
    setState(prev => {
      const newDailyNet = Math.trunc(prev.totalNetFocusTime + safeNetFocus);
      const newDailyTotal = Math.trunc(prev.dailyTotalFocusTime + safeTotalAttempted);
      
      const earnedXP = (Math.floor(safeNetFocus / 60) * 10) + (sessionScore >= 80 ? 20 : 0);
      let newXP = prev.xp + earnedXP;
      let newLevel = prev.level;
      let newTotalXP = (prev.totalXP || 0) + earnedXP;
      
      let req = getRequiredXP(newLevel);
      while (newXP >= req) {
        newXP -= req;
        newLevel += 1;
        req = getRequiredXP(newLevel);
      }

      try {
        localStorage.setItem('byd_user_xp', String(newXP));
        localStorage.setItem('byd_user_level', String(newLevel));
        localStorage.setItem('byd_user_total_xp', String(newTotalXP));
      } catch {}

      // Clear all local states to prevent '0m 00s' freeze
      try {
        localStorage.removeItem('current_session');
        localStorage.removeItem('distraction_start_time');
        localStorage.removeItem('isInteractingWithSafeResource');
        localStorage.removeItem('current_session_tabs');
        localStorage.removeItem('current_session_active_tab');
        localStorage.removeItem('current_session_resource_states');
        localStorage.removeItem('localStorage_isDistracted'); // Corrected key if mismatch
        localStorage.removeItem('isDistracted');
        localStorage.removeItem('startTime');
        localStorage.removeItem('isManualExit');
      } catch (e) {
        logger.error("Failed to clear session from localStorage", e);
      }

      const isNewStreakDayInner = prev.lastStreakDate !== today;
      const newStreakInner = isNewStreakDayInner ? prev.streak + 1 : Math.max(prev.streak, 1);

      const finalSessionId = prev.currentSessionId || `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const startIso = prev.currentSessionStartTime || new Date(Date.now() - (safeTotalAttempted * 1000)).toISOString();
      const durationMins = Math.max(1, Math.round(safeTotalAttempted / 60));
      const isProductive = sessionScore >= 60;
      const finalTaskName = resourceUsed || "Focus Session";

      const newHistoryItem = {
        id: finalSessionId,
        session_id: finalSessionId,
        created_at: startIso,
        start_time: startIso,
        duration_minutes: durationMins,
        net_focus_time: safeNetFocus,
        net_focus_seconds: safeNetFocus,
        total_duration: safeTotalAttempted,
        detox_score: parseFloat(sessionScore.toFixed(2)),
        is_productive: isProductive,
        task_name: finalTaskName,
      };

      const updatedHistory = [newHistoryItem, ...(prev.focusHistory || []).filter(h => (h.id || h.session_id) !== finalSessionId)];

      const newState = {
        ...prev,
        isFocusing: false,
        currentSessionDuration: 0,
        currentSessionId: null,
        currentSubjectId: null,
        currentSessionResources: [],
        totalNetFocusTime: newDailyNet,
        dailyTotalFocusTime: newDailyTotal,
        dailySessions: prev.dailySessions + 1,
        detoxPercent: newDailyTotal > 0 ? Math.round((newDailyNet / newDailyTotal) * 10000) / 100 : 100,
        sessionScores: [...prev.sessionScores, sessionScore],
        focusTime: prev.focusTime + safeTotalAttempted,
        focusHistory: updatedHistory,
        xp: newXP,
        level: newLevel,
        totalXP: newTotalXP,
        weeklyRank: newLevel > 1 ? `#${Math.max(1, 20 - newLevel)}` : "Top 25%",
        globalRank: newLevel > 1 ? `#${Math.max(1, 200 - newLevel * 5)}` : "Top 30%",
        topSkill: (prev.focusTime + safeTotalAttempted) > 300 ? "Deep Focus" : "Focus Initiate",
        streak: newStreakInner,
        lastStreakDate: today,
        consecutiveMissedDays: 0
      };

      logger.log(`[BYD STREAK DEBUG] Session End. Today: ${today}, PrevStreakDate: ${prev.lastStreakDate}, NewStreak: ${newStreakInner}`);

      // Persistent save BEFORE background sync
      try {
        const { currentTime, currentDate, lastSyncTime, ...persistentState } = newState;
      } catch (e) {}

      return newState;
    });

    // 2. Silent Background Sync Execution
    const startIso = state.currentSessionStartTime || new Date(Date.now() - (safeTotalAttempted * 1000)).toISOString();
    const finalSessionId = state.currentSessionId || `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const durationMins = Math.max(1, Math.round(safeTotalAttempted / 60));
    const isProductive = sessionScore >= 60;
    const finalTaskName = resourceUsed || "Focus Session";

    const earnedXP = (Math.floor(safeNetFocus / 60) * 10) + (sessionScore >= 80 ? 20 : 0);
    let finalNewXP = state.xp + earnedXP;
    let finalNewLevel = state.level;
    let finalNewTotalXP = (state.totalXP || 0) + earnedXP;
    let reqXP = getRequiredXP(finalNewLevel);
    while (finalNewXP >= reqXP) {
      finalNewXP -= reqXP;
      finalNewLevel += 1;
      reqXP = getRequiredXP(finalNewLevel);
    }

    const finalSessionData = {
      id: finalSessionId,
      session_id: finalSessionId,
      user_id: state.user?.id,
      total_duration: Math.floor(safeTotalAttempted),
      duration_minutes: durationMins,
      net_focus_time: Math.floor(safeNetFocus),
      net_focus_seconds: Math.floor(safeNetFocus),
      distraction_time: Math.floor(safeTotalAttempted - safeNetFocus),
      detox_score: parseFloat(sessionScore.toFixed(2)),
      is_productive: isProductive,
      task_name: finalTaskName,
      start_time: startIso,
      created_at: startIso,
      mode: "focus",
      status: "completed"
    };

    const finalStreakData = {
      user_id: state.user?.id,
      streak_count: finalStreakValue,
      last_streak_date: today,
      consecutive_missed_days: 0,
      season_start_date: state.streakSeasonStartDate
    };

    if (state.user) {
      // Trigger inserts immediately in background
      const sessionsItem = {
        table: 'sessions',
        data: finalSessionData,
        session_id: finalSessionId
      };
      
      const streaksItem = {
        table: 'user_streaks',
        data: finalStreakData,
        onConflict: 'user_id'
      };
      
      // Add to offline queue
      const currentOfflineQueue = getOfflineQueue();
      saveOfflineQueue([...currentOfflineQueue, sessionsItem, streaksItem]);

      if (navigator.onLine) {
        // Await sync sessions to ensure dashboard triggers after DB updates
        try {
          const { error } = await supabase.from('sessions').upsert(finalSessionData, { onConflict: 'session_id' });
          if (!error) localStorage.removeItem('pending_session');
          await supabase.from('user_streaks').upsert(finalStreakData, { onConflict: 'user_id' });
          if (state.user?.id) {
            // 1. Sync session to Firestore sessions collection
            await syncItemToFirestore(state.user.id, 'sessions', finalSessionData, 'upsert');
            // 2. Sync to focus_logs
            await syncItemToFirestore(state.user.id, 'focus_logs', finalSessionData, 'upsert');
            // 3. Sync user streaks
            await syncItemToFirestore(state.user.id, 'user_streaks', finalStreakData, 'upsert');
            // 4. Calculate and save Daily, Weekly, and Monthly reports to Firestore!
            await syncAggregatedReportsToFirestore(state.user.id, finalSessionData, state.focusHistory || []);
            // 5. Sync XP, level, total_xp directly to Firestore user profile!
            await syncItemToFirestore(state.user.id, 'profiles', {
              xp: finalNewXP,
              level: finalNewLevel,
              total_xp: finalNewTotalXP
            }, 'upsert');
          }
        } catch(err) {
          logger.error("Error syncing final session", err);
        }
      }
    }
  };

  const cancelFocusSession = () => {
    if (!isManualExitRef.current) {
      logger.warn("Attempted to cancel session without manual exit trigger. Blocked.");
      return;
    }
    localStorage.removeItem('current_session');
    localStorage.removeItem('distraction_start_time');
    localStorage.removeItem('isInteractingWithSafeResource');
    isManualExitRef.current = false;
    setState(prev => ({
      ...prev,
      isFocusing: false,
      currentSessionDuration: 0,
      currentSessionId: null,
      currentSubjectId: null,
      currentSessionResources: [],
      isManualExit: false
    }));
  };

  const setIsManualExit = (val: boolean) => {
    isManualExitRef.current = val;
    setState(prev => ({ ...prev, isManualExit: val }));
  };

  const setSessionTimeLeft = (time: number) => {
    setState(prev => {
      return { ...prev, sessionTimeLeft: time };
    });
  };

  const setSessionDistractionTime = (time: number) => {
    setState(prev => {
      return { ...prev, sessionDistractionTime: time };
    });
  };

  const setIsSessionDistracted = (isDistracted: boolean) => {
    setState(prev => ({ ...prev, isSessionDistracted: isDistracted }));
  };

  const updateDetox = (amount: number) => {
    logActivity();
    const addedSeconds = Math.trunc((amount / 100) * (state.dailyGoalHours * 3600));
    
    setState(prev => {
      const newDailyNet = Math.trunc(prev.totalNetFocusTime + addedSeconds);
      const newDailyTotal = Math.trunc(prev.dailyTotalFocusTime + addedSeconds);
      const newDetoxPercent = newDailyTotal > 0 
        ? Math.round((newDailyNet / newDailyTotal) * 10000) / 100 
        : 100;
      return { ...prev, totalNetFocusTime: newDailyNet, dailyTotalFocusTime: newDailyTotal, detoxPercent: newDetoxPercent, focusTime: prev.focusTime + addedSeconds };
    });

    if (state.user) {
      const logId = generateId();
      addToSyncQueue({
        table: 'focus_logs',
        type: 'upsert',
        key: logId,
        data: {
          id: logId,
          user_id: state.user.id,
          start_time: new Date().toISOString(),
          session_duration: Math.round(addedSeconds / 60),
          growth_percentage: amount
        }
      });
    }
    
    addXP(2);
  };

  const setDailyGoalHours = (hours: number) => {
    try {
      localStorage.setItem('byd_daily_goal_hours', String(hours));
    } catch {}

    setState(prev => ({ ...prev, dailyGoalHours: hours }));
    
    try {
      supabase.from('user_preferences').upsert({
        user_id: state.user?.id || 'local-user-001',
        daily_focus_goal_minutes: Math.round(hours * 60),
        updatedAt: new Date().toISOString()
      });
    } catch {}

    if (state.user) {
      addToSyncQueue({
        table: 'user_preferences',
        type: 'upsert',
        onConflict: 'user_id',
        key: `goal_${state.user.id}`,
        data: {
          user_id: state.user.id,
          daily_focus_goal_minutes: Math.round(hours * 60),
          updatedAt: new Date().toISOString()
        }
      });
    }
  };

  const addResource = (resource: Resource) => {
    setState(prev => {
      const newResources = [...prev.resources, resource];
      return { ...prev, resources: newResources };
    });
    
    if (state.user) {
      addToSyncQueue({
        table: 'resources',
        type: 'upsert',
        key: resource.id,
        data: {
          id: resource.id,
          user_id: state.user.id,
          type: resource.type,
          title: resource.title,
          url: resource.url
        }
      });
    }
  };

  const updateResource = (id: string, updates: Partial<Resource>) => {
    setState(prev => {
      const newResources = prev.resources.map(r => r.id === id ? { ...r, ...updates } : r);
      return { ...prev, resources: newResources };
    });

    if (state.user) {
      addToSyncQueue({
        table: 'resources',
        type: 'update',
        id: id,
        data: updates
      });
    }
  };

  const removeResource = (id: string) => {
    setState(prev => {
      const newResources = prev.resources.filter(r => r.id !== id);
      return { ...prev, resources: newResources };
    });

    if (state.user) {
      addToSyncQueue({
        table: 'resources',
        type: 'delete',
        id: id
      });
    }
  };

  const updateGender = (gender: string) => {
    setState(prev => ({ ...prev, gender }));
  };

  const setNotificationsEnabled = (enabled: boolean) => {
    setState(prev => ({ ...prev, notificationsEnabled: enabled }));
  };

  const deleteNotification = (id: string) => {
    setState(prev => ({ ...prev, notifications: prev.notifications.filter(n => n.id !== id) }));
  };

  const clearAllNotifications = () => {
    setState(prev => ({ ...prev, notifications: [] }));
  };

  const updateHydration = (amount: number) => {
    if (amount > 50) return; // Unrealistic validation
    logActivity();
    setState(prev => ({ ...prev, hydrationIntake: amount }));
    
    if (state.user) {
      const today = getLocalDateString(new Date());
      addToSyncQueue({
        table: 'health_logs',
        type: 'upsert',
        onConflict: 'user_id,entry_date',
        key: `hydration_${state.user.id}_${today}`,
        data: {
          user_id: state.user.id,
          entry_date: today,
          hydration: amount
        }
      });
    }
  };

  const updateSleep = (hours: number, sessionDelta: number = 0) => {
    if (hours > 24) return; // Unrealistic validation
    logActivity();
    setState(prev => {
      const newSessions = Math.max(0, prev.sleepSessions + sessionDelta);
      
      if (state.user) {
        const today = getLocalDateString(new Date());
        addToSyncQueue({
          table: 'health_logs',
          type: 'upsert',
          onConflict: 'user_id,entry_date',
          key: `sleep_${state.user.id}_${today}`,
          data: {
            user_id: state.user.id,
            entry_date: today,
            sleep_hours: hours,
            sleep_sessions: newSessions
          }
        });
      }

      return { 
        ...prev, 
        sleepHours: hours,
        sleepSessions: newSessions
      };
    });
  };

  const updateSteps = (steps: number) => {
    if (steps > 100000) return; // Unrealistic validation
    logActivity();
    setState(prev => ({ ...prev, steps }));
    
    if (state.user) {
      const today = getLocalDateString(new Date());
      addToSyncQueue({
        table: 'health_logs',
        type: 'upsert',
        onConflict: 'user_id,entry_date',
        key: `steps_${state.user.id}_${today}`,
        data: {
          user_id: state.user.id,
          entry_date: today,
          steps: steps
        }
      });
    }
  };

  const updateCalories = (calories: number, bypass: boolean = false) => {
    if (!bypass && calories > 5000) return; // Unrealistic validation
    logActivity();
    setState(prev => ({ ...prev, consumedCalories: calories }));
    
    if (state.user) {
      const today = getLocalDateString(new Date());
      addToSyncQueue({
        table: 'health_logs',
        type: 'upsert',
        onConflict: 'user_id,entry_date',
        key: `calories_${state.user.id}_${today}`,
        data: {
          user_id: state.user.id,
          entry_date: today,
          calories: calories
        }
      });
    }
  };

  const updateScreenTime = (hours: number, minutes: number) => {
    setState(prev => ({ ...prev, screenTimeHours: hours, screenTimeMinutes: minutes }));
    
    if (state.user) {
      const today = getLocalDateString(new Date());
      addToSyncQueue({
        table: 'health_logs',
        type: 'upsert',
        onConflict: 'user_id,entry_date',
        key: `screentime_${state.user.id}_${today}`,
        data: {
          user_id: state.user.id,
          entry_date: today,
          screen_time_minutes: (hours * 60) + minutes
        }
      });
    }
  };

  const updateHealthTargets = (targets: HealthTargets) => {
    setState(prev => ({ ...prev, healthTargets: targets }));
    
    if (state.user) {
      addToSyncQueue({
        table: 'user_preferences',
        type: 'upsert',
        onConflict: 'user_id',
        key: `health_targets_${state.user.id}`,
        data: {
          user_id: state.user.id,
          daily_calorie_goal: Number(targets.calories) || 2000,
          daily_step_goal: Number(targets.footsteps) || 10000
        }
      });
    }
  };

  const updateProfile = (profileData: Partial<NonNullable<AppState['profile']>>) => {
    if (!state.user) return;

    const currentProfile = state.profile || ({} as any);
    const updatedProfile = {
      ...currentProfile,
      ...profileData
    };

    // Update local state immediately
    setState(prev => ({
      ...prev,
      profile: updatedProfile,
      gender: profileData.gender || prev.gender
    }));

    try {
      localStorage.setItem(BYD_PERSISTED_PROFILE_KEY, JSON.stringify(updatedProfile));
    } catch {}

    // Sync guild association to Firestore if present in profileData
    if (
      (profileData as any).guildRole !== undefined || 
      (profileData as any).guildId !== undefined ||
      (profileData as any).guildName !== undefined ||
      (profileData as any).guildTag !== undefined
    ) {
      updateUserGuildAssociation(
        state.user.id,
        (profileData as any).guildId ?? updatedProfile.guildId ?? null,
        (profileData as any).guildName ?? updatedProfile.guildName ?? null,
        (profileData as any).guildTag ?? updatedProfile.guildTag ?? null,
        (profileData as any).guildRole ?? updatedProfile.guildRole ?? null
      ).catch(() => {});
    }

    // Update Supabase via queue
    addToSyncQueue({
      table: 'profiles',
      type: 'upsert',
      onConflict: 'id',
      key: `profile_${state.user.id}`,
      data: {
        id: state.user.id,
        full_name: profileData.fullName ?? updatedProfile.fullName,
        institution: profileData.institution ?? updatedProfile.institution,
        class: profileData.class ?? updatedProfile.class,
        subject_group: profileData.subjectGroup ?? updatedProfile.subjectGroup,
        year: profileData.year ?? updatedProfile.year,
        gender: profileData.gender ?? updatedProfile.gender,
        updatedAt: new Date().toISOString()
      }
    });
  };

  const updateMood = (text: string, emoji: string) => {
    if (!state.user) return;
    
    setState(prev => ({ ...prev, latestMood: { text, emoji } }));
    
    const moodId = generateId();
    addToSyncQueue({
      table: 'mood_entries',
      type: 'upsert',
      key: moodId,
      data: {
        id: moodId,
        user_id: state.user.id,
        note: text,
        mood_type: emoji,
        timestamp: new Date().toISOString()
      }
    });
  };

  const updateMacros = (protein: number, carbs: number, fats: number, calories?: number) => {
    if (!state.user) return;
    const today = getLocalDateString(new Date());
    
    setState(prev => {
      const nextState = { ...prev, macros: { protein, carbs, fats } };

      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        console.error("Macros persistence failed", e);
      }

      return nextState;
    });

    addToSyncQueue({
    table: 'macro_data',
    type: 'upsert',
    onConflict: 'user_id,entry_date',
    key: `macros_${state.user.id}_${today}`,
    data: {
      user_id: state.user.id,
      entry_date: today,
      protein,
      carbs,
      fats,
      ...(calories !== undefined ? { calories } : {})
    }
  });
};

  const addTask = (task: Task) => {
    logActivity();
    
    // Update local state immediately
    setState(prev => {
      const nextState = { ...prev, tasks: [...prev.tasks, task] };

      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        console.error("Task add persistence failed", e);
      }

      return nextState;
    });

    if (state.user) {
      addToSyncQueue({
        table: 'planner_tasks',
        type: 'upsert',
        key: task.id,
        data: {
          id: task.id,
          user_id: state.user.id,
          title: task.title,
          category: task.category,
          date: task.date,
          time: task.time,
          priority: task.priority,
          status: task.status
        }
      });
    }
  };

  const deleteTask = (id: string) => {
    // Update local state immediately
    setState(prev => {
      const nextState = { ...prev, tasks: prev.tasks.filter(t => t.id !== id) };

      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        console.error("Task delete persistence failed", e);
      }

      return nextState;
    });

    if (state.user) {
    addToSyncQueue({
      table: 'planner_tasks',
      type: 'delete',
      id: id
    });
  }
};

  const updateTaskStatus = (id: string, status: Status) => {
    logActivity();
    const prevTask = state.tasks.find(t => t.id === id);
    if (status === 'Done' && prevTask?.status !== 'Done') {
      addXP(15);
    }
    
    // Update local state immediately
    setState(prev => {
      const nextState = {
        ...prev,
        tasks: prev.tasks.map(t => t.id === id ? { ...t, status } : t)
      };

      try {
        const { currentTime, currentDate, lastSyncTime, isSyncing, ...persistentState } = nextState;
      } catch (e) {
        console.error("Task update persistence failed", e);
      }

      return nextState;
    });

    if (state.user) {
    addToSyncQueue({
      table: 'planner_tasks',
      type: 'update',
      id: id,
      data: { status }
    });
  }
};

  const equipBadge = useCallback((badgeId: string) => {
    try {
      const badge = BADGES.find(b => b.id === badgeId);
      if (!badge) return;

      const currentEquipped = stateRef.current.equippedBadges || [null, null, null];
      const newEquipped = [...currentEquipped];
      const currentIndex = newEquipped.indexOf(badgeId);

      // If already equipped, unequip it
      if (currentIndex !== -1) {
        newEquipped[currentIndex] = null;
      } else {
        if (badge.category === 'Health') {
          newEquipped[0] = badgeId;
        } else if (badge.category === 'Focus') {
          newEquipped[1] = badgeId;
        } else {
          // Special or any can go to slot 3
          newEquipped[2] = badgeId;
        }
      }

      // Immediately cache to localStorage
      try {
        localStorage.setItem('byd_equipped_badges', JSON.stringify(newEquipped));
      } catch {}

      // Update state
      setState(prev => ({ ...prev, equippedBadges: newEquipped }));

      // Safe background cloud sync
      const uid = stateRef.current.user?.id;
      if (uid) {
        syncItemToFirestore(uid, 'profiles', { equipped_badges: newEquipped }, 'upsert').catch(() => {});
        supabase.from('profiles').upsert({ id: uid, equipped_badges: newEquipped }).catch(() => {});
      }
    } catch (err) {
      console.error("[equipBadge] Error:", err);
    }
  }, []);

  const login = (fullName: string, email: string) => {
    // This is now handled by Supabase Auth in AuthModal
  };

  const logout = async () => {
    // 1. Set loading state & mark explicit user-initiated logout
    setIsLoggingOut(true);
    try {
      localStorage.setItem(BYD_EXPLICIT_LOGOUT_KEY, 'true');
    } catch {}
    clearPersistedAuthBackup();
    
    // 2. Wipe remote auth session
    await signOutFirebase().catch(() => {});
    await supabase.auth.signOut().catch(() => {});
    
    // 3. Clear session tokens, preserving offline and table cache
    localStorage.removeItem('byd_auth_session');
    localStorage.removeItem('current_session');
    localStorage.removeItem('pending_session');
    localStorage.removeItem('distraction_start_time');
    localStorage.removeItem('startTime');
    localStorage.removeItem('isManualExit');
    localStorage.removeItem('isDistracted');
    sessionStorage.clear();
    
    // Unsubscribe from any realtime connections
    await supabase.removeAllChannels().catch(() => {});

    // 4. Reset state
    clearState();
    
    // 5. Force redirect to public dashboard
    window.location.href = '/public/dashboard';
  };

  // Memoize context value to prevent unnecessary re-renders of all consumers
  const contextValue = React.useMemo(() => ({
    ...state,
    ...clock,
    addXP, 
    incrementTasks, 
    addFitness, 
    toggleFocus,
    startFocusSession,
    endFocusSession,
    cancelFocusSession,
    saveSessionFragment,
    setIsManualExit,
    setSessionTimeLeft,
    setSessionDistractionTime,
    setIsSessionDistracted,
    updateDetox,
    setDailyGoalHours,
    addResource,
    updateResource,
    removeResource,
    updateGender,
    setNotificationsEnabled,
    deleteNotification,
    clearAllNotifications,
    updateHydration,
    updateSleep,
    updateSteps,
    updateCalories,
    updateScreenTime,
    updateHealthTargets,
    updateProfile,
    updateMood,
    updateMacros,
    addTask,
    deleteTask,
    updateTaskStatus,
    equipBadge,
    getRequiredXP,
    login,
    logout,
    handleDailyReset,
    syncData,
    syncOfflineQueue,
    updateAcademicProgress,
    updateAcademicSettings,
    updateChapterProgress,
    resetSyllabus,
    recalculateAllProgress: () => {
      setState(prev => ({
        ...prev,
        academicSubjects: calculateAllSubjectsProgress(prev.academicChapters, prev.user?.id)
      }));
    },
    addChapterResource,
    deleteChapterResource,
    addAcademicRoutine,
    updateAcademicRoutine,
    deleteAcademicRoutine,
    addGuardedWebsite,
    removeGuardedWebsite,
    toggleDepexMode,
    lockDepexTimer,
    updateGuardedWebsite,
    modifyFocusTime,
    addNotification,
    isSupabaseConnected,
    connectionError,
    isAuthReady,
    isDataLoading,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isLoggingOut,
    setIsLoggingOut
  }), [state, clock, isSupabaseConnected, connectionError, isAuthReady, isDataLoading, isAuthModalOpen, isLoggingOut, addGuardedWebsite, removeGuardedWebsite, toggleDepexMode, lockDepexTimer, updateGuardedWebsite, modifyFocusTime, addNotification]);

  // 3. HARD RESET / RECALCULATION ON MOUNT
  // This ensures that any inconsistent state from hydration or legacy versions is immediately corrected
  useEffect(() => {
    // Instant Reset Strategy: Run after next tick to ensure hydration is finished
    const timer = setTimeout(() => {
      if (state.academicChapters.length > 0) {
        // FORCE Deduplication AND ID Normalization
        const sanitizedChapters = Array.from(new Map(state.academicChapters.map(c => {
          // Ensure ID is a valid UUID
          const validId = isUUID(c.id) ? c.id : stringToUUID(String(c.id));
          return [validId, { ...c, id: validId }];
        })).values()) as AcademicChapter[];

        const recalculatedSubjects = calculateAllSubjectsProgress(sanitizedChapters, state.user?.id);
        
        // Strict Comparison: Check if normalized state differs from current state
        const existingIds = state.academicChapters.map(c => c.id).sort();
        const sanitizedIds = sanitizedChapters.map(c => c.id).sort();
        
        const hasStructuralDifference = 
          existingIds.length !== sanitizedIds.length || 
          existingIds.some((id, index) => id !== sanitizedIds[index]);

        const hasProgressDifference = recalculatedSubjects.some((s, i) => 
          s.progress !== (state.academicSubjects.find(sub => sub.id === s.id)?.progress ?? -1)
        );
        
        if (hasStructuralDifference || hasProgressDifference) {
          logger.log("[BYD SYNC] High Precision Hard Reset: Normalizing chapter IDs and progress denominator.");
          setState(prev => ({
            ...prev,
            academicChapters: sanitizedChapters,
            academicSubjects: recalculatedSubjects
          }));
        }
      }
    }, 0);
    
    return () => clearTimeout(timer);
  }, []);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}

export function useGhostClock() {
  const { currentTime, currentDate } = useApp();
  return { currentTime, currentDate };
}
