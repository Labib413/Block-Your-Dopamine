import { useState, useEffect } from "react";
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
  
  const { isFocusing, currentSessionId, user, profile, modifyFocusTime, addNotification, isSupabaseConnected, connectionError, syncData, updateAcademicSettings, isAuthModalOpen, setIsAuthModalOpen, isLoggingOut } = useApp();
  const currentUsername = profile?.username || user?.user_metadata?.username || user?.email?.split('@')[0];

  // Sync data on view changes
  useEffect(() => {
    if (user?.id) {
      console.log(`Switching to ${currentView} - triggering background sync...`);
      syncData(currentView);
    }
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

        {currentView === "Dashboard" && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 pb-0">
            <Header onNavigate={handleNavigate} onShowBadges={() => setShowBadges(true)} />
          </div>
        )}
        
        {currentView === "Dashboard" ? (
          <Dashboard />
        ) : currentView === "Detox" ? (
          <ErrorBoundary>
            <DetoxView initialTab={detoxInitialTab} onBack={() => handleNavigate("Dashboard")} />
          </ErrorBoundary>
        ) : currentView === "Personal" ? (
          <div className="flex-1 overflow-y-auto scrollbar-hide">
            <PersonalPanel onShowBadges={() => setShowBadges(true)} />
          </div>
        ) : currentView === "Notifications" ? (
          <div className="flex-1 overflow-y-auto scrollbar-hide">
            <NotificationsView onBack={() => handleNavigate("Dashboard")} />
          </div>
        ) : currentView === "Planner" ? (
          <Planner onBack={() => handleNavigate("Dashboard")} />
        ) : currentView === "Academic" ? (
          isCustomizingSyllabus ? (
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
          )
        ) : currentView === "Health" ? (
          <HealthHub onBack={() => handleNavigate("Dashboard")} onNavigate={handleNavigate} />
        ) : currentView === "Community" ? (
          <ErrorBoundary>
            <CommunityView onBack={() => handleNavigate("Dashboard")} onNavigate={handleNavigate} />
          </ErrorBoundary>
        ) : currentView === "Reports" ? (
          <ReportsView onBack={() => handleNavigate("Dashboard")} />
        ) : (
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

export default function App() {
  // Opening splash plays every time the app is opened / reloaded
  const [showOpeningSplash, setShowOpeningSplash] = useState(true);

  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        {showOpeningSplash && (
          <AppOpeningSplash 
            onComplete={() => setShowOpeningSplash(false)}
            videoSrc="/opening.mp4"
          />
        )}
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
