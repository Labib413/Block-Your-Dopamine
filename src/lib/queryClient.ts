import { QueryClient } from '@tanstack/react-query';
import {
  persistQueryClient,
  type PersistedClient,
  type Persister,
} from '@tanstack/react-query-persist-client';

const IDB_DB_NAME = 'byd_query_cache_db';
const IDB_STORE_NAME = 'query_cache';
const IDB_KEY = 'byd_react_query_client_v2';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 10, // 10 minutes — serve cached data instantly, refresh silently after
      gcTime: CACHE_TTL_MS, // Keep cached data in memory & IndexedDB for 24h
      retry: 2,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
  },
});

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function createIndexedDBPersister(): Persister {
  return {
    persistClient: async (client: PersistedClient) => {
      try {
        const db = await openCacheDb();
        if (!db) return;
        await new Promise<void>((resolve) => {
          const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
          tx.objectStore(IDB_STORE_NAME).put(client, IDB_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        });
      } catch {
        // Ignore storage errors gracefully (e.g. private browsing)
      }
    },
    restoreClient: async () => {
      try {
        const db = await openCacheDb();
        if (!db) return undefined;
        return await new Promise<PersistedClient | undefined>((resolve) => {
          const tx = db.transaction(IDB_STORE_NAME, 'readonly');
          const req = tx.objectStore(IDB_STORE_NAME).get(IDB_KEY);
          req.onsuccess = () => {
            const val = req.result as PersistedClient | undefined;
            resolve(val);
          };
          req.onerror = () => resolve(undefined);
        });
      } catch {
        return undefined;
      }
    },
    removeClient: async () => {
      try {
        const db = await openCacheDb();
        if (!db) return;
        await new Promise<void>((resolve) => {
          const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
          tx.objectStore(IDB_STORE_NAME).delete(IDB_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

let restorePromise: Promise<void> = Promise.resolve();

if (typeof window !== 'undefined') {
  const [, persisted] = persistQueryClient({
    queryClient,
    persister: createIndexedDBPersister(),
    maxAge: CACHE_TTL_MS,
    buster: 'v2',
  });
  restorePromise = Promise.resolve(persisted).catch(() => undefined);
}

/**
 * Resolves once the 24-hour IndexedDB query cache has been restored into memory.
 */
export function waitForQueryCacheRestore(): Promise<void> {
  return restorePromise;
}
