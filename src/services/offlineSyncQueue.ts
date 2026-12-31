// Durable Offline Action Queue with Strictest-Lock-Wins Conflict Resolution
// Ensures focus sessions, detox goals, planner tasks, and distraction guard rules
// survive offline periods and automatically sync to Firebase Firestore on reconnect.

export type QueueOperation = 'upsert' | 'delete';
export type QueueItemStatus = 'pending' | 'syncing' | 'failed';

export interface OfflineQueueItem {
  queueId: string;
  userId: string;
  table: string;
  operation: QueueOperation;
  payload: Record<string, any>;
  clientTimestamp: number;
  retryCount: number;
  status: QueueItemStatus;
  lastError?: string;
}

export interface LockCandidate {
  isActive: boolean;
  lockedUntil?: string;
  depexLocked?: boolean;
}

const STORAGE_KEY = 'byd_offline_sync_queue_v1';
const MAX_QUEUE_SIZE = 500;
const MAX_RETRIES = 5;

type QueueListener = (items: OfflineQueueItem[]) => void;
type SyncExecutor = (item: OfflineQueueItem) => Promise<void>;

let memoryQueue: OfflineQueueItem[] | null = null;
const listeners = new Set<QueueListener>();
let activeExecutor: SyncExecutor | null = null;
let isFlushing = false;
let initializedListeners = false;

function readStorageQueue(): OfflineQueueItem[] {
  if (memoryQueue) return memoryQueue;
  if (typeof window === 'undefined') {
    memoryQueue = [];
    return memoryQueue;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryQueue = [];
      return memoryQueue;
    }
    const parsed = JSON.parse(raw);
    memoryQueue = Array.isArray(parsed) ? parsed.filter((i) => i && i.queueId && i.userId) : [];
    return memoryQueue;
  } catch {
    memoryQueue = [];
    return memoryQueue;
  }
}

function persistQueue(next: OfflineQueueItem[]) {
  memoryQueue = next.slice(-MAX_QUEUE_SIZE);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryQueue));
    } catch (err) {
      console.warn('[OfflineQueue] Failed to persist queue:', err);
    }
  }
  const snapshot = [...memoryQueue];
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {}
  });
}

/**
 * Strictest-Lock-Wins resolver:
 * Ensures going offline or syncing stale state can NEVER weaken or shorten an active lock.
 */
export function resolveStrictestLock<T extends LockCandidate>(local: T, remote: T, nowMs = Date.now()): T {
  const localExp = local.lockedUntil ? new Date(local.lockedUntil).getTime() : 0;
  const remoteExp = remote.lockedUntil ? new Date(remote.lockedUntil).getTime() : 0;

  const localActive = Boolean(local.isActive && localExp > nowMs);
  const remoteActive = Boolean(remote.isActive && remoteExp > nowMs);

  if (localActive && !remoteActive) return local;
  if (remoteActive && !localActive) return remote;
  if (localActive && remoteActive) {
    const strictestExp = Math.max(localExp, remoteExp);
    const winner = localExp >= remoteExp ? local : remote;
    return {
      ...winner,
      isActive: true,
      depexLocked: Boolean(local.depexLocked || remote.depexLocked),
      lockedUntil: new Date(strictestExp).toISOString(),
    };
  }
  return remote;
}

export function getOfflineQueue(): OfflineQueueItem[] {
  return [...readStorageQueue()];
}

export function getPendingQueueCount(userId?: string): number {
  const items = readStorageQueue();
  if (!userId) return items.length;
  return items.filter((i) => i.userId === userId).length;
}

export function subscribeToOfflineQueue(listener: QueueListener): () => void {
  listeners.add(listener);
  listener(getOfflineQueue());
  return () => {
    listeners.delete(listener);
  };
}

export function registerQueueExecutor(executor: SyncExecutor) {
  activeExecutor = executor;
  setupAutoFlushListeners();
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    flushOfflineQueue().catch(() => {});
  }
}

function getDedupeKey(item: Pick<OfflineQueueItem, 'userId' | 'table' | 'payload'>): string | null {
  const p = item.payload || {};
  const entityId = p.id || p.targetName || p.task_id || p.session_id || p.reportId || p.log_id || p.website_id;
  if (!entityId) return null;
  return `${item.userId}::${item.table}::${String(entityId)}`;
}

export function enqueueOfflineAction(input: {
  userId: string;
  table: string;
  operation: QueueOperation;
  payload: Record<string, any>;
  lastError?: string;
}): OfflineQueueItem {
  const items = [...readStorageQueue()];
  const candidate: OfflineQueueItem = {
    queueId: `q_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    userId: input.userId,
    table: input.table,
    operation: input.operation,
    payload: input.payload,
    clientTimestamp: Date.now(),
    retryCount: 0,
    status: 'pending',
    lastError: input.lastError,
  };

  // Deduplicate repeated writes for the same entity, preserving strictest lock on guard targets
  const dedupeKey = getDedupeKey(candidate);
  if (dedupeKey) {
    const existingIdx = items.findIndex((i) => getDedupeKey(i) === dedupeKey);
    if (existingIdx !== -1) {
      const existing = items[existingIdx];
      if (
        (candidate.table === 'blocked_targets' || candidate.table === 'depex_state') &&
        existing.operation === 'upsert' &&
        candidate.operation === 'upsert'
      ) {
        candidate.payload = resolveStrictestLock(
          existing.payload as LockCandidate & Record<string, any>,
          candidate.payload as LockCandidate & Record<string, any>
        );
      }
      items.splice(existingIdx, 1);
    }
  }

  items.push(candidate);
  persistQueue(items);
  setupAutoFlushListeners();
  return candidate;
}

export function removeOfflineQueueItem(queueId: string) {
  const next = readStorageQueue().filter((i) => i.queueId !== queueId);
  persistQueue(next);
}

export function clearFailedOfflineItems() {
  const next = readStorageQueue().filter((i) => i.status !== 'failed');
  persistQueue(next);
}

export async function flushOfflineQueue(): Promise<{ synced: number; remaining: number; failed: number }> {
  if (isFlushing || !activeExecutor) {
    const cur = readStorageQueue();
    return {
      synced: 0,
      remaining: cur.length,
      failed: cur.filter((i) => i.status === 'failed').length,
    };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const cur = readStorageQueue();
    return {
      synced: 0,
      remaining: cur.length,
      failed: cur.filter((i) => i.status === 'failed').length,
    };
  }

  const queue = readStorageQueue();
  if (queue.length === 0) {
    return { synced: 0, remaining: 0, failed: 0 };
  }

  isFlushing = true;
  let synced = 0;

  try {
    const currentSnapshot = [...queue];
    for (const item of currentSnapshot) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) break;
      if (item.status === 'failed' && item.retryCount >= MAX_RETRIES) continue;

      // Mark item syncing
      persistQueue(
        readStorageQueue().map((q) => (q.queueId === item.queueId ? { ...q, status: 'syncing' } : q))
      );

      try {
        await activeExecutor(item);
        synced += 1;
        persistQueue(readStorageQueue().filter((q) => q.queueId !== item.queueId));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const nextRetry = item.retryCount + 1;
        persistQueue(
          readStorageQueue().map((q) =>
            q.queueId === item.queueId
              ? {
                  ...q,
                  retryCount: nextRetry,
                  status: nextRetry >= MAX_RETRIES ? 'failed' : 'pending',
                  lastError: msg,
                }
              : q
          )
        );
      }
    }
  } finally {
    isFlushing = false;
  }

  const after = readStorageQueue();
  return {
    synced,
    remaining: after.length,
    failed: after.filter((i) => i.status === 'failed').length,
  };
}

function setupAutoFlushListeners() {
  if (initializedListeners || typeof window === 'undefined') return;
  initializedListeners = true;

  window.addEventListener('online', () => {
    flushOfflineQueue().catch(() => {});
  });

  window.addEventListener('focus', () => {
    if (navigator.onLine && readStorageQueue().length > 0) {
      flushOfflineQueue().catch(() => {});
    }
  });
}
