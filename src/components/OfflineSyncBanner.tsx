import { WifiOff, RefreshCw, AlertTriangle } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineSyncBanner() {
  const { isOnline, pendingCount, failedCount, isFlushing, triggerManualSync } = useOnlineStatus();

  // Hide cleanly when online with zero queued offline items
  if (isOnline && pendingCount === 0 && !isFlushing) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-4 left-3 right-3 sm:right-auto sm:left-4 z-[55] flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3 rounded-xl border border-white/10 bg-[#0d0e11]/95 px-3.5 py-2 text-xs text-white/90 shadow-2xl backdrop-blur-xl max-w-[calc(100vw-1.5rem)]"
    >
      {!isOnline ? (
        <>
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-semibold text-amber-300">Offline mode</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-white/70">
              {pendingCount > 0 ? `${pendingCount} queued` : 'Cached data active'}
            </span>
          </div>
        </>
      ) : (
        <>
          {failedCount > 0 ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          ) : (
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 text-[#39FF14] ${isFlushing ? 'animate-spin' : ''}`} />
          )}
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-semibold text-white">
              {isFlushing ? 'Syncing offline changes' : failedCount > 0 ? `${failedCount} sync issue` : `${pendingCount} pending sync`}
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-white/60">{pendingCount} items</span>
          </div>
          <button
            type="button"
            onClick={triggerManualSync}
            disabled={isFlushing}
            className="ml-1 rounded-lg bg-[#39FF14]/15 px-2.5 py-1 text-[11px] font-semibold text-[#39FF14] transition-colors hover:bg-[#39FF14]/25 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            Sync now
          </button>
        </>
      )}
    </div>
  );
}
