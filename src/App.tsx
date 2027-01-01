import { useState, useEffect, useRef } from "react";
import { BrowserRouter, Routes, Route, Navigate, useParams, useNavigate, Outlet } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from "./lib/queryClient";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { Dashboard } from "./components/Dashboard";
import { DetoxView } from "./components/DetoxView";
import { AppProvider, useApp } from "./context/AppContext";
import { useUIStore } from "./store/uiStore";
import { GlassCard } from "./components/GlassCard";
import { FullscreenDetox } from "./components/FullscreenDetox";
import { PersonalPanel } from "./components/PersonalPanel";
import { NotificationsView } from "./components/NotificationsView";
import { Planner } from "./components/Planner";
import { HealthHub } from "./components/HealthHub";
import { ReportsView } from "./components/ReportsView";
import { AcademicHub } from "./components/AcademicHub";
import { SyllabusView } from "./components/SyllabusView";
import { CustomizeSyllabusView } from "./components/CustomizeSyllabusView";
import { CommunityView } from "./components/CommunityView";
import { ErrorBoundary } from "./components/ErrorBoundary";

import { BadgeShowroom } from "./components/BadgeShowroom";
import { AuthModal } from "./components/AuthModal";
import { PublicProfile } from "./components/PublicProfile";
import { AppOpeningSplash } from "./components/AppOpeningSplash";
import { OfflineSyncBanner } from "./components/OfflineSyncBanner";
import { preloadImageUrl, runAppPreload } from "./services/preloadService";

const VIEW_SYNC_COOLDOWN_MS = 1000 * 60 * 2; // 2 minutes between automatic tab-switch syncs

function RequireAuthMatch() {
  const { username } = useParams<{ username: string }>();
  const { user, isAuthReady, profile } = useApp();

  if (!isAuthReady) {
    // Show splash screen or nothing while checking
    return <div className="min-h-screen bg-[#050505]" />;
  }

  if (!user) {
    // If not logged in, redirect to basic public dashboard
    return <Navigate to="/public/dashboard" replace />;
  }

  const currentUsername = profile?.username || user.user_metadata?.username || user.email?.split('@')[0] || "user";

  if (username !== currentUsername) {
    // If trying to access someone else's workspace, redirect to own workspace
    return <Navigate to={`/${currentUsername}/dashboard`} replace />;
  }

  return <Outlet />;
}

function AppWorkspace() {
  const { view } = useParams<{ view: string }>();
  const navigate = useNavigate();
  const currentView = (view ? view.charAt(0).toUpperCase() + view.slice(1) : "Dashboard");

  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [isCustomizingSyllabus, setIsCustomizingSyllabus] = useState(false);
  const [detoxInitialTab, setDetoxInitialTab] = useState<"Overview" | "Set Focus">("Overview");
  const [showBadges, setShowBadges] = useState(false);
  const [visitedViews, setVisitedViews] = useState<string[]>(() => [currentView]);
  const lastSyncByViewRef = useRef<Record<string, number>>({});
  
  const { isFocusing, currentSessionId, user, profile, modifyFocusTime, addNotification, isSupabaseConnected, connectionError, syncData, updateAcademicSettings, isAuthModalOpen, setIsAuthModalOpen, isLoggingOut } = useApp();
  const currentUsername = profile?.username || user?.user_metadata?.username || user?.email?.split('@')[0];

  // Track visited views so they stay mounted in memory for instant switching
  useEffect(() => {
    setVisitedViews((prev) => (prev.includes(currentView) ? prev : [...prev, currentView]));
  }, [currentView]);

  // Cooldown-gated background sync on view changes (prevents repeated loading flashes & quota churn)
  useEffect(() => {
    if (!user?.id) return;
    const now = Date.now();
    const last = lastSyncByViewRef.current[currentView] || 0;
    if (now - last < VIEW_SYNC_COOLDOWN_MS) return;
    lastSyncByViewRef.current[currentView] = now;
    syncData(currentView);
  }, [currentView, user?.id, syncData]);

  // Manual Session Correction: Subtract 2h as requested by user
  useEffect(() => {
    const hasSubtracted = localStorage.getItem('manual_session_subtracted_2h_v1');
    if (!hasSubtracted) {
      console.log("Subtracting 2h focus session as requested...");
      // 2 hours = 7200 seconds
      modifyFocusTime(-7200, -7200);
      addNotification("Session Corrected", "2 hours have been subtracted from your focus totals as requested.");
      localStorage.setItem('manual_session_subtracted_2h_v1', 'true');
    }
  }, [modifyFocusTime, addNotification]);

  const handleNavigate = (targetView: string) => {
    if (["Personal", "Reports"].includes(targetView) && !user) {
      setIsAuthModalOpen(true);
      return;
    }
    
    if (targetView !== "Academic") {
      setSelectedSubjectId(null);
      setIsCustomizingSyllabus(false);
    }
    if (targetView !== "Detox") {
      setDetoxInitialTab("Overview");
    } else if (isFocusing) {
      useUIStore.getState().setIsMiniPlayer(false);
    }
    
    if (currentUsername) {
      navigate(`/${currentUsername}/${targetView.toLowerCase()}`);
    } else {
      navigate(`/public/${targetView.toLowerCase()}`);
    }
  };

  const handleStudyNow = (subjectId: string) => {
    updateAcademicSettings({ focusSubjectId: subjectId });
    setDetoxInitialTab("Set Focus");
    if (currentUsername) navigate(`/${currentUsername}/detox`);
    else navigate(`/public/detox`);
  };

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-clip bg-[#050505] selection:bg-neon-green/30" spellCheck="false" data-gramm="false">
      {/* Background elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-neon-green/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/5 blur-[120px] rounded-full" />
      </div>

      <Sidebar onNavigate={handleNavigate} currentView={currentView} />
      
      <main className="flex-1 min-w-0 max-w-full flex flex-col relative z-10 pb-20 md:pb-0">
        {isSupabaseConnected === false && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 sm:mt-6 p-3.5 sm:p-4 rounded-xl bg-red-500/10 border border-red-500/20 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="flex items-center gap-3 min-w-0">
               <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
               <div className="min-w-0">
                 <p className="text-sm font-bold text-red-400">Database Disconnected</p>
                 <p className="text-xs text-red-400/60 break-words">{connectionError || "Failed to fetch. Check your Supabase URL or project status."}</p>
               </div>
            </div>
            <button 
               onClick={() => window.location.reload()}
               className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-[10px] font-bold text-red-400 uppercase tracking-wider transition-colors shrink-0"
            >
               Retry Connection
            </button>
          </div>
        )}

        {/* Keep-Alive Mounted Segments: instant switching with zero remount flicker */}
        <div className={currentView === "Dashboard" ? "flex-1 flex flex-col min-w-0 min-h-0" : "hidden"}>
          <div className="px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 pb-0">
            <Header onNavigate={handleNavigate} onShowBadges={() => setShowBadges(true)} />
          </div>
          <Dashboard />
        </div>

        {visitedViews.includes("Detox") && (
          <div className={currentView === "Detox" ? "flex-1 flex flex-col min-w-0 min-h-0" : "hidden"}>
            <ErrorBoundary>
              <DetoxView initialTab={detoxInitialTab} onBack={() => handleNavigate("Dashboard")} />
            </ErrorBoundary>
          </div>
        )}

        {visitedViews.includes("Personal") && (
          <div className={currentView === "Personal" ? "flex-1 overflow-y-auto scrollbar-hide min-w-0 min-h-0" : "hidden"}>
            <PersonalPanel onShowBadges={() => setShowBadges(true)} />
          </div>
        )}

        {visitedViews.includes("Notifications") && (
          <div className={currentView === "Notifications" ? "flex-1 overflow-y-auto scrollbar-hide min-w-0 min-h-0" : "hidden"}>
            <NotificationsView onBack={() => handleNavigate("Dashboard")} />
          </div>
        )}

        {visitedViews.includes("Planner") && (
          <div className={currentView === "Planner" ? "flex-1 flex flex-col min-w-0 min-h-0" : "hidden"}>
            <Planner onBack={() => handleNavigate("Dashboard")} />
          </div>
        )}

        {visitedViews.includes("Academic") && (
          <div className={currentView === "Academic" ? "flex-1 flex flex-col min-w-0 min-h-0" : "hidden"}>
            {isCustomizingSyllabus ? (
              <CustomizeSyllabusView onBack={() => setIsCustomizingSyllabus(false)} />
            ) : selectedSubjectId ? (
              <SyllabusView subjectId={selectedSubjectId} onBack={() => setSelectedSubjectId(null)} />
            ) : (
              <AcademicHub 
                onBack={() => handleNavigate("Dashboard")} 
                onSubjectClick={setSelectedSubjectId} 
                onStudyNow={handleStudyNow}
                onCustomizeSyllabus={() => setIsCustomizingSyllabus(true)}
                onNavigate={handleNavigate}
              />
            )}
          </div>
        )}

        {visitedViews.includes("Health") && (
          <div className={currentView === "Health" ? "flex-1 flex flex-col min-w-0 min-h-0" : "hidden"}>
            <HealthHub onBack={() => handleNavigate("Dashboard")} onNavigate={handleNavigate} />
          </div>
        )}

        {visitedViews.includes("Community") && (
          <div className={currentView === "Community" ? "flex-1 flex flex-col min-w-0 min-h-0" : "hidden"}>
            <ErrorBoundary>
              <CommunityView onBack={() => handleNavigate("Dashboard")} onNavigate={handleNavigate} />
            </ErrorBoundary>
          </div>
        )}

        {visitedViews.includes("Reports") && (
          <div className={currentView === "Reports" ? "flex-1 flex flex-col min-w-0 min-h-0" : "hidden"}>
            <ReportsView onBack={() => handleNavigate("Dashboard")} />
          </div>
        )}

        {!["Dashboard", "Detox", "Personal", "Notifications", "Planner", "Academic", "Health", "Community", "Reports"].includes(currentView) && (
          <>
            <div className="px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 pb-0">
              <Header onNavigate={handleNavigate} onShowBadges={() => setShowBadges(true)} />
            </div>
            <div className="flex-1 p-4 sm:p-6 lg:p-8">
              <GlassCard className="h-full min-h-[260px] flex flex-col items-center justify-center text-center p-6">
                <h2 className="text-2xl sm:text-4xl font-sans font-bold mb-4">{currentView}</h2>
                <p className="text-sm sm:text-base text-white/40 max-w-md">
                  This module is currently being optimized for peak performance. 
                  Check back soon for advanced {currentView.toLowerCase()} tracking.
                </p>
              </GlassCard>
            </div>
          </>
        )}
      </main>

      <BadgeShowroom isOpen={showBadges} onClose={() => setShowBadges(false)} />
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />

      <AnimatePresence>
        {isLoggingOut && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050505]/80 backdrop-blur-sm"
          >
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-4 border-neon-green/30 border-t-neon-green rounded-full animate-spin" />
              <p className="text-neon-green font-bold tracking-widest uppercase">Logging out safely...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Focus Session - Fullscreen Detox or Floating Miniplayer */}
      {isFocusing && (
        <ErrorBoundary>
          <FullscreenDetox key={currentSessionId || 'detox'} />
        </ErrorBoundary>
      )}
    </div>
  );
}

function AuthPage() {
  const { user, profile } = useApp();
  
  if (user) {
    const currentUsername = profile?.username || user.user_metadata?.username || user.email?.split('@')[0] || "user";
    return <Navigate to={`/${currentUsername}/dashboard`} replace />;
  }

  return (
    <div className="flex h-screen bg-[#050505] items-center justify-center">
      <AuthModal isOpen={true} onClose={() => {}} />
    </div>
  );
}

function PublicWorkspaceRoute() {
  const { view } = useParams<{ view: string }>();
  const { user, isAuthReady, profile } = useApp();

  if (!isAuthReady) {
    return <div className="min-h-screen bg-[#050505]" />;
  }

  if (user) {
    const currentUsername = profile?.username || user.user_metadata?.username || user.email?.split('@')[0] || "user";
    return <Navigate to={`/${currentUsername}/${view || "dashboard"}`} replace />;
  }

  return <AppWorkspace />;
}

function RootRedirect() {
  const { user, isAuthReady, profile } = useApp();
  
  if (!isAuthReady) {
    return <div className="min-h-screen bg-[#050505]" />;
  }
  
  if (user) {
    const currentUsername = profile?.username || user.user_metadata?.username || user.email?.split('@')[0] || "user";
    return <Navigate to={`/${currentUsername}/dashboard`} replace />;
  }
  return <Navigate to="/public/dashboard" replace />;
}

function AppSplashCoordinator({
  showOpeningSplash,
  onComplete,
}: {
  showOpeningSplash: boolean;
  onComplete: () => void;
}) {
  const { user, profile, isAuthReady, isDataLoading } = useApp();
  const [assetsReady, setAssetsReady] = useState(false);
  const [preloadProgress, setPreloadProgress] = useState(0);
  const [preloadLabel, setPreloadLabel] = useState("Loading assets");

  useEffect(() => {
    let active = true;
    runAppPreload({
      profileAvatarUrl: profile?.avatarUrl,
      onProgress: (state) => {
        if (!active) return;
        setPreloadProgress(state.progress);
        setPreloadLabel(state.label);
        if (state.ready) setAssetsReady(true);
      },
    }).finally(() => {
      if (active) setAssetsReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Warm user's avatar as soon as profile loads after auth check
  useEffect(() => {
    if (profile?.avatarUrl) {
      preloadImageUrl(profile.avatarUrl);
    }
  }, [profile?.avatarUrl]);

  const dataReady = isAuthReady && (!user || !isDataLoading);
  const preloadReady = assetsReady && dataReady;
  const combinedProgress = Math.min(
    100,
    Math.round(preloadProgress * 0.8 + (dataReady ? 20 : 0))
  );

  if (!showOpeningSplash) return null;

  return (
    <AppOpeningSplash
      onComplete={onComplete}
      videoSrc="/opening.mp4"
      preloadReady={preloadReady}
      preloadProgress={combinedProgress}
      preloadLabel={!assetsReady ? preloadLabel : "Syncing profile & dashboard"}
      maxHoldMs={4000}
    />
  );
}

export default function App() {
  // Opening splash plays every time the app is opened / reloaded
  const [showOpeningSplash, setShowOpeningSplash] = useState(true);

  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <AppSplashCoordinator
          showOpeningSplash={showOpeningSplash}
          onComplete={() => setShowOpeningSplash(false)}
        />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/public/:view" element={<PublicWorkspaceRoute />} />
            <Route path="/public" element={<Navigate to="/public/dashboard" replace />} />
            <Route path="/:username" element={<RequireAuthMatch />}>
               <Route index element={<Navigate to="dashboard" replace />} />
               <Route path=":view" element={<AppWorkspace />} />
            </Route>
          </Routes>
        </BrowserRouter>
        <OfflineSyncBanner />
      </AppProvider>
    </QueryClientProvider>
  );
}
