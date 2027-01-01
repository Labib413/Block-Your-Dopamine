import { useState, Fragment, memo, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { 
  Clock, 
  CheckCircle2, 
  TrendingUp, 
  Heart, 
  Plus, 
  Zap, 
  Brain,
  ArrowUpRight,
  GraduationCap,
  Pause,
  Play,
  ShieldAlert,
  Trash2,
  Globe,
  Quote,
  AlertCircle,
  Link as LinkIcon,
  ChevronLeft,
  ChevronRight,
  Calendar,
  RotateCcw
} from "lucide-react";
import { GlassCard } from "./GlassCard";
import { getDailyQuote, getAIInsight } from "../services/gemini";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip,
  CartesianGrid
} from "recharts";
import { Skeleton } from "./ui/Skeleton";
import { cn, formatTime } from "@/src/lib/utils";
import { DistractionGuard } from "./DistractionGuard";
import { useDisplayState } from "../hooks/useDisplayState";

const DailyInspiration = memo(({ quote }: { quote: { text: string; author?: string } }) => {
  return (
    <div className="mb-6 isolation-isolate">
      <GlassCard className="relative overflow-hidden group border-l-4 border-l-neon-green hover:shadow-[0_0_40px_rgba(57,255,20,0.22)] transition-all duration-300 ease-in-out">
        {/* Background decorative elements - contained within an overflow-hidden wrapper */}
        <div className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none">
          <div className="absolute -right-8 -top-8 w-32 h-32 bg-neon-green/5 blur-[40px] rounded-full group-hover:bg-neon-green/10 transition-all duration-700" />
          <div className="absolute right-4 top-4 opacity-[0.03] transform rotate-12 group-hover:rotate-0 transition-transform duration-700">
            <Quote size={60} />
          </div>
        </div>

        <div className="relative z-10 p-4 md:p-5">
          <div className="flex items-center gap-2 mb-3">
            <Zap className="w-4 h-4 text-neon-green drop-shadow-[0_0_8px_rgba(0,255,0,0.5)]" fill="currentColor" />
            <h2 className="text-xs md:text-sm font-extrabold text-neon-green uppercase tracking-[0.25em] drop-shadow-[0_0_8px_rgba(0,255,0,0.3)]">Daily Inspiration</h2>
          </div>
          
          <div className="relative mt-2">
            <Quote className="absolute -left-2 -top-1 w-5 h-5 text-white/10 rotate-180" />
            <p className="text-base sm:text-xl md:text-2xl font-sans font-light italic text-white/95 leading-relaxed max-w-4xl pl-5 sm:pl-6 tracking-wide break-words">
              "{quote.text}"
            </p>
          </div>
          
          {quote.author && (
            <div className="mt-2 flex items-center gap-2 pl-4">
              <div className="h-[1px] w-4 bg-neon-green/30" />
              <p className="text-[10px] font-bold text-white/50 uppercase tracking-wider">
                {quote.author}
              </p>
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  );
});

const ProgressCircle = memo(({ level, progressPercent, xp, requiredXP, weeklyRank, globalRank, topSkill }: { level: number, progressPercent: number, xp: number, requiredXP: number, weeklyRank: string, globalRank: string, topSkill: string }) => {
  const safePercent = Math.min(100, Math.max(0, isNaN(progressPercent) ? 0 : progressPercent));
  return (
    <GlassCard className="col-span-12 lg:col-span-8 flex flex-col md:flex-row items-center gap-6 md:gap-10 p-5 sm:p-6 md:p-8 min-w-0">
      <div className="relative w-36 h-36 sm:w-40 sm:h-40 aspect-square flex-shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 160 160" preserveAspectRatio="xMidYMid meet" className="w-full h-full transform -rotate-90">
          <circle
            cx="80"
            cy="80"
            r="70"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            className="text-white/5"
          />
          <circle
            cx="80"
            cy="80"
            r="70"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray={440}
            strokeDashoffset={440 - (440 * safePercent) / 100}
            className="text-neon-green drop-shadow-[0_0_12px_rgba(57,255,20,0.6)] transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-0.5">Level {level}</span>
          <div className="flex items-baseline justify-center tabular-nums">
            <span className="text-3xl font-sans font-bold text-white">
              {Math.floor(safePercent)}
            </span>
            <span className="text-xl font-bold text-neon-green ml-0.5">%</span>
          </div>
          <span className="text-[9px] font-mono text-white/30 uppercase tracking-wider mt-0.5">XP Progress</span>
        </div>
      </div>

      <div className="flex-1 w-full min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg sm:text-xl font-sans font-bold text-white tracking-tight">Progress Overview</h3>
            <span className="px-2.5 py-0.5 rounded-full bg-neon-green/10 border border-neon-green/30 text-neon-green text-[10px] font-mono font-bold tracking-wider uppercase shadow-[0_0_10px_rgba(57,255,20,0.15)] whitespace-nowrap">
              Level {level}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-mono text-neon-green font-bold tabular-nums shrink-0">
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>{xp} XP</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden border border-white/10 mb-2 relative">
          <div 
            className="h-full bg-neon-green shadow-[0_0_12px_rgba(57,255,20,0.6)] transition-all duration-1000 rounded-full" 
            style={{ width: `${safePercent}%` }} 
          />
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-mono mb-5 sm:mb-6 tabular-nums">
          <span className="text-white/40 text-[11px]">{Math.round(safePercent)}% to Next Level</span>
          <span className="font-bold text-white/70 text-[11px]">{xp} / {requiredXP} XP to Level {level + 1}</span>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
          <div className="p-3 sm:p-3.5 rounded-xl bg-white/5 border border-white/10 min-w-0">
            <div className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">Weekly Rank</div>
            <div className="text-sm sm:text-base md:text-lg font-sans font-bold text-white truncate">{weeklyRank}</div>
          </div>
          <div className="p-3 sm:p-3.5 rounded-xl bg-white/5 border border-white/10 min-w-0">
            <div className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">Global Rank</div>
            <div className="text-sm sm:text-base md:text-lg font-sans font-bold text-white truncate">{globalRank}</div>
          </div>
          <div className="p-3 sm:p-3.5 rounded-xl bg-white/5 border border-white/10 min-w-0">
            <div className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">Top Skill</div>
            <div className="text-sm sm:text-base md:text-lg font-sans font-bold text-white truncate">{topSkill}</div>
          </div>
        </div>
      </div>
    </GlassCard>
  );
});

const TrendsChart = memo(({ displayChartData, visibleLines }: { displayChartData: any[], visibleLines: any }) => (
  <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={displayChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
      {/* existing defs */}
      <defs>
        <linearGradient id="colorFocus" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#39FF14" stopOpacity={0.3}/>
          <stop offset="95%" stopColor="#39FF14" stopOpacity={0}/>
        </linearGradient>
        <linearGradient id="colorHealth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.3}/>
          <stop offset="95%" stopColor="#60a5fa" stopOpacity={0}/>
        </linearGradient>
        <linearGradient id="colorPlanner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
          <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
      <XAxis 
        dataKey="name" 
        stroke="#444" 
        fontSize={10} 
        tickLine={false} 
        axisLine={false}
        dy={10}
      />
      <YAxis 
        domain={[0, 100]} 
        hide 
      />
      <Tooltip 
        content={({ active, payload, label }) => {
          if (active && payload && payload.length) {
            return (
              <div className="bg-[#1a1d21]/95 backdrop-blur-xl border border-white/10 p-4 rounded-xl shadow-2xl ring-1 ring-white/5">
                <p className="text-white/40 text-[10px] font-black uppercase tracking-[0.2em] mb-3">{label} Analysis</p>
                <div className="space-y-3">
                  {payload.map((entry: any, index: number) => (
                    <div key={index} className="flex items-center justify-between gap-10">
                      <div className="flex items-center gap-2.5">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                        <span className="text-xs font-bold text-white/90 capitalize">{entry.name}</span>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-xs font-mono font-bold" style={{ color: entry.color }}>
                          {entry.name === 'focus' ? `${entry.payload.focusRawValue}h` : 
                           entry.name === 'planner' ? `${entry.payload.plannerRawValue} Tasks` : 
                           `${entry.payload.healthRawValue} Score`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          }
          return null;
        }}
      />
      {visibleLines.focus && (
        <Area 
          type="monotone" 
          dataKey="focus" 
          name="focus"
          stroke="#39FF14" 
          strokeWidth={3}
          fillOpacity={1}
          fill="url(#colorFocus)"
          animationDuration={2000}
        />
      )}
      {visibleLines.planner && (
        <Area 
          type="monotone" 
          dataKey="planner" 
          name="planner"
          stroke="#a855f7" 
          strokeWidth={3}
          fillOpacity={1}
          fill="url(#colorPlanner)"
          animationDuration={2000}
        />
      )}
      {visibleLines.health && (
        <Area 
          type="monotone" 
          dataKey="health" 
          name="health"
          stroke="#60a5fa" 
          strokeWidth={3}
          fillOpacity={1}
          fill="url(#colorHealth)"
          animationDuration={2000}
        />
      )}
    </AreaChart>
  </ResponsiveContainer>
));

export function Dashboard() {
  const [manualInsight, setManualInsight] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"Day" | "Week" | "Month" | "Year">("Week");
  const [periodOffset, setPeriodOffset] = useState(0);

  const { 
    user,
    xp, 
    level, 
    focusTime, 
    tasksCompleted, 
    detoxPercent, 
    sessionScores,
    totalNetFocusTime,
    physicalFitness,
    weeklyRank,
    globalRank,
    topSkill,
    toggleFocus,
    incrementTasks,
    addFitness,
    updateDetox,
    addXP,
    getRequiredXP,
    tasks,
    hydrationIntake,
    sleepHours,
    focusHistory,
    healthHistory,
    isDataLoading,
    connectionError,
    setIsAuthModalOpen
  } = useDisplayState();

  const [visibleLines, setVisibleLines] = useState({
    focus: true,
    planner: true,
    health: true
  });

  const getLocalDateString = (date: Date) => {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  };

  const handleDatePick = (dateStr: string) => {
    const picked = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    picked.setHours(0, 0, 0, 0);
    
    if (activeTab === "Day") {
      const diffDays = Math.round((picked.getTime() - today.getTime()) / (1000 * 3600 * 24));
      setPeriodOffset(diffDays);
    } else if (activeTab === "Week") {
      const diffWeeks = Math.floor((picked.getTime() - today.getTime()) / (1000 * 3600 * 24 * 7));
      setPeriodOffset(diffWeeks);
    } else if (activeTab === "Month") {
      const diffMonths = (picked.getFullYear() - today.getFullYear()) * 12 + (picked.getMonth() - today.getMonth());
      setPeriodOffset(diffMonths);
    } else {
      const diffYears = picked.getFullYear() - today.getFullYear();
      setPeriodOffset(diffYears);
    }
  };

  const requiredXP = getRequiredXP(level) || 100;
  const progressPercent = Math.min(100, Math.max(0, (xp / requiredXP) * 100));

  const todayKey = new Date().toISOString().slice(0, 10);
  const { data: quoteData } = useQuery({
    queryKey: ["dailyQuote", todayKey],
    queryFn: getDailyQuote,
    staleTime: 1000 * 60 * 60 * 12,
    gcTime: 1000 * 60 * 60 * 24,
    retry: false,
  });
  const quote = quoteData ?? { text: "Loading inspiration...", author: "" };

  // Refresh automatic AI insight only on 15-minute focus milestones or task completions
  const focusMilestone = Math.floor(focusTime / 900);
  const hasActivity = tasksCompleted > 0 || focusTime > 0;
  const { data: queriedInsight } = useQuery({
    queryKey: ["aiInsight", "auto", focusMilestone, tasksCompleted],
    queryFn: () => getAIInsight({ focusTime: focusMilestone * 900, tasks: tasksCompleted }),
    enabled: hasActivity && !isDataLoading,
    staleTime: 1000 * 60 * 15,
    gcTime: 1000 * 60 * 60 * 24,
    retry: false,
  });

  const aiInsightMutation = useMutation({
    mutationFn: (type: "consistency" | "peak") =>
      getAIInsight({ type, focusTime, tasks: tasksCompleted, level, xp }),
    onMutate: () => {
      setManualInsight("AI is thinking...");
    },
    onSuccess: (result) => {
      setManualInsight(result);
    },
    onError: () => {
      setManualInsight("Focus on deep work blocks to accelerate your progress.");
    },
  });

  const aiInsight =
    manualInsight ??
    queriedInsight ??
    (hasActivity
      ? "Analyzing your performance..."
      : "Protect your first deep-work block today; momentum compounds fastest when distractions are locked out early.");

  const { displayChartData, periodLabel } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let dataPoints: any[] = [];
    let label = "";

    if (activeTab === "Day") {
      const targetDate = new Date(today);
      targetDate.setDate(targetDate.getDate() + periodOffset);
      const targetDateStr = getLocalDateString(targetDate);
      
      const isToday = periodOffset === 0;
      const isYesterday = periodOffset === -1;
      label = targetDate.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
      if (isToday) label += " (Today)";
      else if (isYesterday) label += " (Yesterday)";

      // 24 Hours of the target day
      dataPoints = Array.from({ length: 24 }, (_, hour) => {
        const hourLabel = `${String(hour).padStart(2, '0')}:00`;
        return {
          key: `${targetDateStr}_${hour}`,
          name: hour % 3 === 0 ? hourLabel : (hour === 23 ? "23:00" : ""),
          focus: 0,
          planner: 0,
          health: 0,
          focusRaw: 0,
          plannerRaw: 0,
          healthRaw: 0
        };
      });

      // Filter and aggregate focus sessions for this day and hour
      (focusHistory || []).forEach(s => {
        const sDate = new Date(s.start_time || s.timestamp);
        if (getLocalDateString(sDate) === targetDateStr) {
          const hour = sDate.getHours();
          const dp = dataPoints[hour];
          if (dp) {
            const dur = s.session_duration || 0;
            const score = s.growth_percentage || 0;
            dp.focusRaw += (score / 100) * dur;
          }
        }
      });

      // Health for this day
      (healthHistory || []).forEach(h => {
        if (h.entry_date === targetDateStr) {
          const sleep = h.sleep_hours || 0;
          const hydration = h.hydration || 0;
          const score = (sleep * 0.6 + hydration * 0.4);
          dataPoints.forEach(dp => {
            dp.healthRaw = score;
          });
        }
      });

      // Tasks completed on this day
      tasks.forEach(t => {
        if (t.status === 'Done' && t.date === targetDateStr) {
          const hour = 12;
          if (dataPoints[hour]) {
            dataPoints[hour].plannerRaw += 1;
          }
        }
      });

      dataPoints = dataPoints.map(d => ({
        ...d,
        focus: Math.min(100, (d.focusRaw / 3600) * 100),
        health: Math.min(100, (d.healthRaw / 6) * 100),
        planner: Math.min(100, (d.plannerRaw / 1) * 100),
        focusRawValue: (d.focusRaw / 3600).toFixed(1),
        healthRawValue: d.healthRaw.toFixed(1),
        plannerRawValue: d.plannerRaw
      }));

    } else if (activeTab === "Week") {
      const endDate = new Date(today);
      endDate.setDate(endDate.getDate() + (periodOffset * 7));
      const startDate = new Date(endDate);
      startDate.setDate(startDate.getDate() - 6);

      const isCurrentWeek = periodOffset === 0;
      label = `${startDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${endDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
      if (isCurrentWeek) label += " (Current)";

      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      dataPoints = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        return {
          key: getLocalDateString(d),
          name: `${dayNames[d.getDay()]} ${d.getDate()}`,
          focus: 0,
          planner: 0,
          health: 0,
          focusRaw: 0,
          plannerRaw: 0,
          healthRaw: 0
        };
      });

      (focusHistory || []).forEach(s => {
        const sDate = new Date(s.start_time || s.timestamp);
        const k = getLocalDateString(sDate);
        const dp = dataPoints.find(d => d.key === k);
        if (dp) {
          const dur = s.session_duration || 0;
          const score = s.growth_percentage || 0;
          dp.focusRaw += (score / 100) * dur;
        }
      });

      (healthHistory || []).forEach(h => {
        const dp = dataPoints.find(d => d.key === h.entry_date);
        if (dp) {
          const sleep = h.sleep_hours || 0;
          const hydration = h.hydration || 0;
          dp.healthRaw = Math.max(dp.healthRaw, sleep * 0.6 + hydration * 0.4);
        }
      });

      tasks.forEach(t => {
        if (t.status === 'Done') {
          const dp = dataPoints.find(d => d.key === t.date);
          if (dp) {
            dp.plannerRaw += 1;
          }
        }
      });

      dataPoints = dataPoints.map(d => ({
        ...d,
        focus: Math.min(100, (d.focusRaw / 28800) * 100),
        health: Math.min(100, (d.healthRaw / 6) * 100),
        planner: Math.min(100, (d.plannerRaw / 5) * 100),
        focusRawValue: (d.focusRaw / 3600).toFixed(1),
        healthRawValue: d.healthRaw.toFixed(1),
        plannerRawValue: d.plannerRaw
      }));

    } else if (activeTab === "Month") {
      const anchorDate = new Date(today);
      anchorDate.setDate(1);
      anchorDate.setMonth(anchorDate.getMonth() + periodOffset);
      
      const year = anchorDate.getFullYear();
      const month = anchorDate.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const isCurrentMonth = periodOffset === 0;
      label = anchorDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      if (isCurrentMonth) label += " (Current)";

      dataPoints = Array.from({ length: daysInMonth }, (_, i) => {
        const d = new Date(year, month, i + 1);
        return {
          key: getLocalDateString(d),
          name: (i === 0 || (i + 1) % 5 === 0 || i === daysInMonth - 1) ? `${i + 1}` : "",
          focus: 0,
          planner: 0,
          health: 0,
          focusRaw: 0,
          plannerRaw: 0,
          healthRaw: 0
        };
      });

      (focusHistory || []).forEach(s => {
        const sDate = new Date(s.start_time || s.timestamp);
        const k = getLocalDateString(sDate);
        const dp = dataPoints.find(d => d.key === k);
        if (dp) {
          const dur = s.session_duration || 0;
          const score = s.growth_percentage || 0;
          dp.focusRaw += (score / 100) * dur;
        }
      });

      (healthHistory || []).forEach(h => {
        const dp = dataPoints.find(d => d.key === h.entry_date);
        if (dp) {
          const sleep = h.sleep_hours || 0;
          const hydration = h.hydration || 0;
          dp.healthRaw = Math.max(dp.healthRaw, sleep * 0.6 + hydration * 0.4);
        }
      });

      tasks.forEach(t => {
        if (t.status === 'Done') {
          const dp = dataPoints.find(d => d.key === t.date);
          if (dp) {
            dp.plannerRaw += 1;
          }
        }
      });

      dataPoints = dataPoints.map(d => ({
        ...d,
        focus: Math.min(100, (d.focusRaw / 28800) * 100),
        health: Math.min(100, (d.healthRaw / 6) * 100),
        planner: Math.min(100, (d.plannerRaw / 5) * 100),
        focusRawValue: (d.focusRaw / 3600).toFixed(1),
        healthRawValue: d.healthRaw.toFixed(1),
        plannerRawValue: d.plannerRaw
      }));

    } else { // Year
      const targetYear = today.getFullYear() + periodOffset;
      const isCurrentYear = periodOffset === 0;
      label = `${targetYear}`;
      if (isCurrentYear) label += " (Current Year)";

      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      dataPoints = Array.from({ length: 12 }, (_, i) => {
        const monthKey = `${targetYear}-${String(i + 1).padStart(2, '0')}`;
        return {
          key: monthKey,
          name: monthNames[i],
          focus: 0,
          planner: 0,
          health: 0,
          focusRaw: 0,
          plannerRaw: 0,
          healthRaw: 0
        };
      });

      (focusHistory || []).forEach(s => {
        const sDate = new Date(s.start_time || s.timestamp);
        const k = `${sDate.getFullYear()}-${String(sDate.getMonth() + 1).padStart(2, '0')}`;
        const dp = dataPoints.find(d => d.key === k);
        if (dp) {
          const dur = s.session_duration || 0;
          const score = s.growth_percentage || 0;
          dp.focusRaw += (score / 100) * dur;
        }
      });

      (healthHistory || []).forEach(h => {
        const k = h.entry_date.substring(0, 7);
        const dp = dataPoints.find(d => d.key === k);
        if (dp) {
          const sleep = h.sleep_hours || 0;
          const hydration = h.hydration || 0;
          dp.healthRaw += (sleep * 0.6 + hydration * 0.4);
        }
      });

      tasks.forEach(t => {
        if (t.status === 'Done') {
          const k = t.date.substring(0, 7);
          const dp = dataPoints.find(d => d.key === k);
          if (dp) {
            dp.plannerRaw += 1;
          }
        }
      });

      dataPoints = dataPoints.map(d => ({
        ...d,
        focus: Math.min(100, (d.focusRaw / (28800 * 30)) * 100),
        health: Math.min(100, (d.healthRaw / (6 * 30)) * 100),
        planner: Math.min(100, (d.plannerRaw / (5 * 30)) * 100),
        focusRawValue: (d.focusRaw / 3600).toFixed(1),
        healthRawValue: d.healthRaw.toFixed(1),
        plannerRawValue: d.plannerRaw
      }));
    }

    return { displayChartData: dataPoints, periodLabel: label };
  }, [focusHistory, healthHistory, tasks, activeTab, periodOffset]);

  const handleAIAction = (type: 'consistency' | 'peak') => {
    aiInsightMutation.mutate(type);
  };

  if (connectionError && user) {
    return (
      <div className="flex-1 p-8 md:px-12 pt-4 flex flex-col items-center justify-center">
        <GlassCard className="p-8 text-center max-w-lg border-red-500/20 bg-red-500/5">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-red-50 mb-2">Connection Error</h2>
          <p className="text-red-200/60 text-sm mb-6">{connectionError}</p>
          <button onClick={() => window.location.reload()} className="px-6 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-200 rounded-lg transition-colors text-sm font-bold tracking-widest uppercase">
            Retry Connection
          </button>
        </GlassCard>
      </div>
    );
  }

  const hasCachedDashboardData = Boolean(
    (typeof totalNetFocusTime === "number" && totalNetFocusTime > 0) ||
    (Array.isArray(focusHistory) && focusHistory.length > 0) ||
    (Array.isArray(healthHistory) && healthHistory.length > 0) ||
    (Array.isArray(tasks) && tasks.length > 0) ||
    (typeof xp === "number" && xp > 0)
  );

  if (isDataLoading && user && !hasCachedDashboardData) {
    return (
      <div className="flex-1 p-4 sm:p-6 lg:p-8 pt-4 space-y-6 lg:space-y-8">
        <Skeleton className="h-32 rounded-[28px]" />
        <div className="grid grid-cols-12 gap-4 sm:gap-6 lg:gap-8">
          <Skeleton className="col-span-12 lg:col-span-8 h-48 rounded-[28px]" />
          <Skeleton className="col-span-12 lg:col-span-4 h-48 rounded-[28px]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-36 rounded-[28px]" />)}
        </div>
        <div className="grid grid-cols-12 gap-4 sm:gap-6 lg:gap-8">
          <Skeleton className="col-span-12 xl:col-span-8 h-96 rounded-[28px]" />
          <Skeleton className="col-span-12 xl:col-span-4 h-96 rounded-[28px]" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto overflow-x-clip px-4 sm:px-6 lg:px-8 xl:px-10 pt-2 sm:pt-4 pb-8 min-w-0">
      {/* Daily Inspiration */}
      <DailyInspiration quote={quote} />

      <div className="grid grid-cols-12 gap-4 sm:gap-6 lg:gap-8 mb-6 lg:mb-8">
        <ProgressCircle level={level} progressPercent={progressPercent} xp={xp} requiredXP={requiredXP} weeklyRank={weeklyRank} globalRank={globalRank} topSkill={topSkill} />

        {/* AI Insight Card */}
        <GlassCard className="col-span-12 lg:col-span-4 flex flex-col p-5 sm:p-6 min-w-0">
          <div className="flex items-center gap-3 mb-4 sm:mb-5">
            <Brain className="w-7 h-7 sm:w-8 sm:h-8 text-neon-green shrink-0" />
            <h3 className="text-xl sm:text-2xl font-sans font-bold">AI Advisor</h3>
          </div>
          <p className="text-white/70 text-sm sm:text-base leading-relaxed mb-6 sm:mb-8 flex-1">
            {aiInsight}
          </p>
          <div className="space-y-2.5 sm:space-y-3">
            <button 
              onClick={() => handleAIAction('consistency')}
              className="w-full py-3 rounded-xl bg-neon-green text-black font-bold text-xs sm:text-sm uppercase tracking-widest hover:bg-white transition-all duration-300 flex items-center justify-center gap-2 group"
            >
              Consistency Check
              <ArrowUpRight className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform shrink-0" />
            </button>
            <button 
              onClick={() => handleAIAction('peak')}
              className="w-full py-3 rounded-xl bg-white/5 border border-white/10 text-white font-bold text-xs sm:text-sm uppercase tracking-widest hover:bg-white/10 transition-all duration-300"
            >
              Peak Performance
            </button>
          </div>
        </GlassCard>
      </div>

      {/* Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6 mb-6 lg:mb-8">
        {[
      { icon: Clock, label: "FOCUS TIME", value: formatTime(totalNetFocusTime), color: "text-blue-400", glow: "shadow-[0_0_20px_rgba(96,165,250,0.22)]", border: "border-blue-400/20", bg: "bg-blue-400/5", iconBg: "bg-blue-400/10" },
      { icon: CheckCircle2, label: "TASKS COMPLETED", value: (tasksCompleted || 0).toString(), color: "text-purple-500", glow: "shadow-[0_0_20px_rgba(168,85,247,0.22)]", border: "border-purple-500/20", bg: "bg-purple-500/5", iconBg: "bg-purple-500/10" },
      { icon: TrendingUp, label: "Detox", value: `${detoxPercent}%`, color: "text-neon-green", glow: "shadow-[0_0_20px_rgba(57,255,20,0.22)]", border: "border-neon-green/20", bg: "bg-neon-green/5", iconBg: "bg-neon-green/10" },
      { icon: Heart, label: "PHYSICAL FITNESS", value: `${physicalFitness}/200`, color: "text-red-400", glow: "shadow-[0_0_20px_rgba(248,113,113,0.22)]", border: "border-red-400/20", bg: "bg-red-400/5", iconBg: "bg-red-400/10" },
    ].map((metric) => (
      <Fragment key={metric.label}>
        <GlassCard 
          className={cn(
            "p-5 sm:p-6 lg:p-7 rounded-[24px] sm:rounded-[28px] border transition-all duration-500 cursor-default min-w-0",
            metric.border,
            metric.bg,
            metric.glow
          )}
        >
              <div className="flex items-start justify-between mb-5 sm:mb-6">
                <div className={cn("w-11 h-11 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-2xl flex items-center justify-center relative overflow-hidden shrink-0", metric.iconBg)}>
                  <div className={cn("absolute inset-0 blur-lg opacity-50", metric.bg)} />
                  <metric.icon className={cn("w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 relative z-10", metric.color)} />
                </div>
              </div>
              <div className="text-[11px] font-bold text-white/40 uppercase tracking-[0.2em] mb-2 truncate">{metric.label}</div>
              <div className={cn("text-2xl sm:text-3xl lg:text-4xl font-mono font-bold tabular-nums truncate", metric.color)}>{metric.value}</div>
            </GlassCard>
          </Fragment>
        ))}
      </div>

      {/* Quick Access & Productivity Graph */}
      <div className="grid grid-cols-12 gap-4 sm:gap-6 lg:gap-8">
        <GlassCard className="col-span-12 xl:col-span-8 p-5 sm:p-6 min-w-0">
          <div className="flex flex-col gap-4 mb-6 sm:mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
                <h3 className="text-lg sm:text-xl font-sans font-bold text-white tracking-tight">Productivity Trends</h3>
                
                {/* Date / History Navigator Controls */}
                <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-2 py-1 rounded-xl">
                  <button 
                    onClick={() => setPeriodOffset(prev => prev - 1)}
                    className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                    title="Previous Period (See past data)"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <span className="text-xs font-mono font-bold text-white px-2 select-none text-center">
                    {periodLabel}
                  </span>

                  <button 
                    onClick={() => setPeriodOffset(prev => Math.min(0, prev + 1))}
                    disabled={periodOffset >= 0}
                    className={cn(
                      "p-1 rounded-lg transition-colors",
                      periodOffset >= 0 
                        ? "text-white/20 cursor-not-allowed" 
                        : "hover:bg-white/10 text-white/60 hover:text-white"
                    )}
                    title="Next Period"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  {periodOffset !== 0 && (
                    <button
                      onClick={() => setPeriodOffset(0)}
                      className="ml-1 px-2 py-0.5 rounded-md bg-[#39FF14]/15 border border-[#39FF14]/30 text-[#39FF14] text-[10px] font-bold tracking-wider uppercase hover:bg-[#39FF14]/25 transition-colors"
                      title="Jump to Current / Today"
                    >
                      Today
                    </button>
                  )}

                  {/* Date Picker Jump */}
                  <label className="cursor-pointer ml-1 p-1 rounded-lg hover:bg-white/10 text-white/50 hover:text-[#39FF14] transition-colors relative" title="Pick Specific Historical Date">
                    <Calendar className="w-3.5 h-3.5" />
                    <input
                      type="date"
                      max={getLocalDateString(new Date())}
                      onChange={(e) => {
                        if (e.target.value) {
                          handleDatePick(e.target.value);
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Day / Week / Month / Year Tabs */}
              <div className="flex gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10 w-fit">
                {(["Day", "Week", "Month", "Year"] as const).map((t) => (
                  <button 
                    key={t} 
                    onClick={() => {
                      setActiveTab(t);
                      setPeriodOffset(0);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider transition-all",
                      activeTab === t ? "bg-neon-green/15 border border-neon-green/40 text-neon-green shadow-[0_0_10px_rgba(57,255,20,0.2)]" : "text-white/40 hover:text-white"
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Line Toggles */}
            <div className="flex flex-wrap gap-2 sm:gap-3">
              <button 
                onClick={() => setVisibleLines(prev => ({ ...prev, focus: !prev.focus }))}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all duration-300",
                  visibleLines.focus ? "bg-[#39FF14]/10 border-[#39FF14]/30 text-[#39FF14]" : "bg-white/5 border-white/10 text-white/20"
                )}
              >
                <div className={cn("w-2 h-2 rounded-full", visibleLines.focus ? "bg-[#39FF14] shadow-[0_0_8px_#39FF14]" : "bg-white/20")} />
                <span className="text-[10px] font-black uppercase tracking-widest">Focus</span>
              </button>
              <button 
                onClick={() => setVisibleLines(prev => ({ ...prev, planner: !prev.planner }))}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all duration-300",
                  visibleLines.planner ? "bg-[#a855f7]/10 border-[#a855f7]/30 text-[#a855f7]" : "bg-white/5 border-white/10 text-white/20"
                )}
              >
                <div className={cn("w-2 h-2 rounded-full", visibleLines.planner ? "bg-[#a855f7] shadow-[0_0_8px_#a855f7]" : "bg-white/20")} />
                <span className="text-[10px] font-black uppercase tracking-widest">Planner</span>
              </button>
              <button 
                onClick={() => setVisibleLines(prev => ({ ...prev, health: !prev.health }))}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all duration-300",
                  visibleLines.health ? "bg-[#60a5fa]/10 border-[#60a5fa]/30 text-[#60a5fa]" : "bg-white/5 border-white/10 text-white/20"
                )}
              >
                <div className={cn("w-2 h-2 rounded-full", visibleLines.health ? "bg-[#60a5fa] shadow-[0_0_8px_#60a5fa]" : "bg-white/20")} />
                <span className="text-[10px] font-black uppercase tracking-widest">Health</span>
              </button>
            </div>
          </div>
          <div className="h-60 sm:h-72 w-full min-w-0">
            <TrendsChart displayChartData={displayChartData} visibleLines={visibleLines} />
          </div>
        </GlassCard>

        <DistractionGuard />
      </div>
    </div>
  );
}
