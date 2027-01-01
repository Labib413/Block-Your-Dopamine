import { queryClient, waitForQueryCacheRestore } from '../lib/queryClient';
import {
  fetchChallengesFromFirebase,
  fetchGuildsFromFirebase,
  fetchMembersFromFirebase,
  fetchPostsFromFirebase,
  CommunityMember,
} from './communityService';

import phoenixCrest from '../assets/images/guild_crest_phoenix_1798816431802_transparent.png';
import dragonCrest from '../assets/images/guild_crest_dragon_1798816434146_transparent.png';
import wolfCrest from '../assets/images/guild_crest_wolf_1798816432835_transparent.png';
import lionCrest from '../assets/images/guild_crest_lion_1798816434017_transparent.png';
import titanCrest from '../assets/images/guild_crest_titan_1798816434080_transparent.png';
import pantherCrest from '../assets/images/guild_crest_panther_1798816433698_transparent.png';

const STATIC_ASSET_URLS: string[] = [
  // Transparent esports mascot guild crests
  phoenixCrest,
  dragonCrest,
  wolfCrest,
  lionCrest,
  titanCrest,
  pantherCrest,
  // Rank emblem, study desk SVGs & pioneer badge
  '/assets/aistudio/01-Horned_Skull_Hexagon_Emblem__1_-removebg-preview_2a7a81c1.svg',
  '/assets/aistudio/Monochrome_Study_Desk_Icon__1_-removebg-preview__1__e785f805.svg',
  '/assets/aistudio/01-01-Sleeping_Student_at_Unlit_Desk-removebg-preview_95b34a17.svg',
  '/assets/aistudio/UniversalUpscaler_Pro_Precise_2_1f1d8ffe-de71-6300-ac14-ad881934c8f1-removebg-preview__1___1__53d03ba5.svg',
];

const decodedUrls = new Set<string>();
const inflightUrls = new Map<string, Promise<void>>();

/**
 * Downloads and decodes an image URL once per session so switching tabs renders it immediately.
 * Never throws — broken or blocked images resolve cleanly.
 */
export function preloadImageUrl(url: string | undefined | null): Promise<void> {
  if (!url || typeof window === 'undefined') return Promise.resolve();
  if (decodedUrls.has(url)) return Promise.resolve();

  const existing = inflightUrls.get(url);
  if (existing) return existing;

  const task = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (/^https?:\/\//i.test(url)) {
      img.referrerPolicy = 'no-referrer';
    }

    const done = () => {
      decodedUrls.add(url);
      inflightUrls.delete(url);
      resolve();
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => undefined).finally(done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.src = url;
  });

  inflightUrls.set(url, task);
  return task;
}

export interface PreloadProgressState {
  progress: number; // 0..100
  label: string;
  ready: boolean;
}

let sessionPreloadDone = false;

/**
 * Preloads IndexedDB query cache, static icons/crests, community queries, and avatar URLs.
 * Designed to run while the opening splash plays.
 */
export async function runAppPreload(options: {
  profileAvatarUrl?: string | null;
  onProgress?: (state: PreloadProgressState) => void;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  if (sessionPreloadDone) {
    if (options.profileAvatarUrl) {
      preloadImageUrl(options.profileAvatarUrl);
    }
    options.onProgress?.({ progress: 100, label: 'Ready', ready: true });
    return;
  }

  const report = (progress: number, label: string, ready = false) => {
    options.onProgress?.({ progress: Math.min(100, Math.round(progress)), label, ready });
  };

  const totalUnits = STATIC_ASSET_URLS.length + 5; // 1 cache + static assets + 4 community queries
  let completedUnits = 0;
  const bump = (label: string) => {
    completedUnits += 1;
    report(5 + (completedUnits / totalUnits) * 85, label, false);
  };

  report(5, 'Restoring cached workspace');

  // 1. Restore 24h IndexedDB cache first so prefetch only fetches what is stale/missing
  await waitForQueryCacheRestore();
  bump('Cache restored');

  // 2. Decode all static crests, rank badges, and desk SVGs in parallel
  const assetTasks = STATIC_ASSET_URLS.map((url) =>
    preloadImageUrl(url).finally(() => bump('Preloading crests & icons'))
  );

  // 3. Prefetch Community data (respects 10m staleTime so fresh IndexedDB data isn't re-fetched unnecessarily)
  const communityTasks = [
    queryClient
      .prefetchQuery({
        queryKey: ['community', 'posts'],
        queryFn: fetchPostsFromFirebase,
        staleTime: 1000 * 60 * 10,
      })
      .catch(() => undefined)
      .finally(() => bump('Syncing community feed')),
    queryClient
      .prefetchQuery({
        queryKey: ['community', 'challenges'],
        queryFn: fetchChallengesFromFirebase,
        staleTime: 1000 * 60 * 10,
      })
      .catch(() => undefined)
      .finally(() => bump('Syncing challenges')),
    queryClient
      .prefetchQuery({
        queryKey: ['community', 'guilds'],
        queryFn: fetchGuildsFromFirebase,
        staleTime: 1000 * 60 * 10,
      })
      .catch(() => undefined)
      .finally(() => bump('Syncing guilds')),
    queryClient
      .prefetchQuery({
        queryKey: ['community', 'members'],
        queryFn: fetchMembersFromFirebase,
        staleTime: 1000 * 60 * 10,
      })
      .catch(() => undefined)
      .finally(() => bump('Syncing leaderboard')),
  ];

  // Wait for static assets & core data queries together
  await Promise.allSettled([...assetTasks, ...communityTasks]);

  // 4. Warm user avatar & top community member avatars (bounded, non-blocking after quick race)
  report(94, 'Warming avatars');
  const avatarUrls = new Set<string>();
  if (options.profileAvatarUrl) {
    avatarUrls.add(options.profileAvatarUrl);
  }
  const cachedMembers = queryClient.getQueryData<CommunityMember[]>(['community', 'members']);
  if (Array.isArray(cachedMembers)) {
    cachedMembers.slice(0, 20).forEach((m) => {
      if (m?.avatarUrl) avatarUrls.add(m.avatarUrl);
    });
  }

  if (avatarUrls.size > 0) {
    await Promise.race([
      Promise.allSettled(Array.from(avatarUrls).map((u) => preloadImageUrl(u))),
      new Promise<void>((resolve) => setTimeout(resolve, 1200)),
    ]);
  }

  sessionPreloadDone = true;
  report(100, 'Ready', true);
}
