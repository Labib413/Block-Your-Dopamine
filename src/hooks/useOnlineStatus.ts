import { useEffect, useState } from 'react';
import {
  OfflineQueueItem,
  flushOfflineQueue,
  subscribeToOfflineQueue,
} from '../services/offlineSyncQueue';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [queueItems, setQueueItems] = useState<OfflineQueueItem[]>([]);
  const [isFlushing, setIsFlushing] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const unsubQueue = subscribeToOfflineQueue((items) => {
      setQueueItems(items);
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubQueue();
    };
  }, []);

  const triggerManualSync = async () => {
    if (!navigator.onLine || isFlushing) return;
    setIsFlushing(true);
    try {
      await flushOfflineQueue();
    } finally {
      setIsFlushing(false);
    }
  };

  return {
    isOnline,
    pendingCount: queueItems.length,
    failedCount: queueItems.filter((i) => i.status === 'failed').length,
    isFlushing: isFlushing || queueItems.some((i) => i.status === 'syncing'),
    triggerManualSync,
  };
}
