import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Dices,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Shield,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/src/lib/utils";
import {
  EMBLEM_PALETTES,
  GUILD_EMBLEM_ICONS,
  GUILD_EMBLEM_SHAPES,
  Guild,
  GuildEmblem,
  GuildEmblemShape,
  GuildStudySchedule,
  generateGuildEmblem,
} from "../services/communityService";
import { GuildEmblemBadge } from "./GuildEmblemBadge";

export interface CreateGuildPayload {
  name: string;
  tag: string;
  category: Guild["category"];
  description: string;
  emblem: GuildEmblem;
  minLevel: number;
  maxMembers: number;
  weeklyGoalHours: number;
  dailyFocusTargetMinutes: number;
  studySchedule: GuildStudySchedule;
  privacy: "public" | "private";
  inviteCode?: string;
}

interface CreateGuildWizardProps {
  isOpen: boolean;
  existingGuilds: Guild[];
  currentGuild?: Guild;
  isLeaderOfCurrentGuild?: boolean;
  onClose: () => void;
  onOpenCurrentGuild?: (guildId: string) => void;
  onCreate: (payload: CreateGuildPayload) => Promise<void>;
}

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInviteCode(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)];
  }
  return out;
}

const MAX_MEMBER_PRESETS = [10, 25, 50, 100];
const WEEKLY_GOAL_PRESETS = [100, 200, 350, 500];
const DAILY_TARGET_PRESETS = [
  { minutes: 30, label: "30m" },
  { minutes: 60, label: "1h" },
  { minutes: 120, label: "2h" },
  { minutes: 180, label: "3h" },
  { minutes: 240, label: "4h" },
  { minutes: 360, label: "6h" },
];
const SCHEDULE_PRESETS: { label: string; startTime: string; endTime: string }[] = [
  { label: "Flexible", startTime: "06:00", endTime: "23:00" },
  { label: "Morning Sprint", startTime: "05:30", endTime: "09:30" },
  { label: "Afternoon Deep", startTime: "14:00", endTime: "18:00" },
  { label: "Night Grind", startTime: "20:00", endTime: "23:59" },
];

export function CreateGuildWizard({
  isOpen,
  existingGuilds,
  currentGuild,
  isLeaderOfCurrentGuild = false,
  onClose,
  onOpenCurrentGuild,
  onCreate,
}: CreateGuildWizardProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [category, setCategory] = useState<Guild["category"]>("Engineering");
  const [description, setDescription] = useState("");
  const [customEmblem, setCustomEmblem] = useState<GuildEmblem | null>(null);

  const [minLevel, setMinLevel] = useState<number>(1);
  const [maxMembers, setMaxMembers] = useState<number>(50);
  const [weeklyGoalHours, setWeeklyGoalHours] = useState<number>(200);
  const [dailyFocusTargetMinutes, setDailyFocusTargetMinutes] = useState<number>(120);
  const [scheduleLabel, setScheduleLabel] = useState<string>("Night Grind");
  const [startTime, setStartTime] = useState<string>("20:00");
  const [endTime, setEndTime] = useState<string>("23:59");
  const [privacy, setPrivacy] = useState<"public" | "private">("public");
  const [inviteCode, setInviteCode] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState(false);

  const [ackLeaveCurrent, setAckLeaveCurrent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setName("");
      setTag("");
      setCategory("Engineering");
      setDescription("");
      setCustomEmblem(null);
      setMinLevel(1);
      setMaxMembers(50);
      setWeeklyGoalHours(200);
      setDailyFocusTargetMinutes(120);
      setScheduleLabel("Night Grind");
      setStartTime("20:00");
      setEndTime("23:59");
      setPrivacy("public");
      setInviteCode("");
      setCopiedCode(false);
      setAckLeaveCurrent(false);
      setIsSubmitting(false);
      setSubmitError(null);
    }
  }, [isOpen]);

  const previewEmblem = useMemo(() => {
    return (
      customEmblem ||
      generateGuildEmblem(name || "Titan Squad", category, tag || "TAG")
    );
  }, [customEmblem, name, category, tag]);

  const updateEmblem = (patch: Partial<GuildEmblem>) => {
    setCustomEmblem({
      ...previewEmblem,
      ...patch,
    });
  };

  const handleRollRandomEmblem = () => {
    const randomIcon =
      GUILD_EMBLEM_ICONS[Math.floor(Math.random() * GUILD_EMBLEM_ICONS.length)].id;
    const randomPalette =
      EMBLEM_PALETTES[Math.floor(Math.random() * EMBLEM_PALETTES.length)];
    const randomShape =
      GUILD_EMBLEM_SHAPES[Math.floor(Math.random() * GUILD_EMBLEM_SHAPES.length)].id;

    setCustomEmblem({
      icon: randomIcon,
      bgGradient: randomPalette.bgGradient,
      glowColor: randomPalette.glowColor,
      borderColor: randomPalette.borderColor,
      shape: randomShape,
    });
  };

  const cleanName = name.trim();
  const cleanTag = tag.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);

  const isDuplicateTag = useMemo(() => {
    if (!cleanTag) return false;
    return existingGuilds.some((g) => (g.tag || "").toUpperCase() === cleanTag);
  }, [existingGuilds, cleanTag]);

  const isDuplicateName = useMemo(() => {
    if (!cleanName) return false;
    return existingGuilds.some(
      (g) => (g.name || "").trim().toLowerCase() === cleanName.toLowerCase()
    );
  }, [existingGuilds, cleanName]);

  const canProceedStep1 = cleanName.length >= 2 && cleanTag.length >= 2 && !isDuplicateTag;

  const needsSwitchAck = Boolean(currentGuild && !isLeaderOfCurrentGuild);
  const blockedByLeader = Boolean(currentGuild && isLeaderOfCurrentGuild);
  const validLimits =
    maxMembers >= 5 &&
    maxMembers <= 100 &&
    weeklyGoalHours >= 20 &&
    weeklyGoalHours <= 2000;
  const canSubmit =
    canProceedStep1 &&
    validLimits &&
    !blockedByLeader &&
    (!needsSwitchAck || ackLeaveCurrent) &&
    !isSubmitting;

  const handleSwitchPrivacy = (next: "public" | "private") => {
    setPrivacy(next);
    if (next === "private" && !inviteCode) {
      setInviteCode(generateInviteCode(6));
    }
  };

  const handleCopyCode = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      if (canProceedStep1) setStep(2);
      return;
    }
    if (!canSubmit) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await onCreate({
        name: cleanName,
        tag: cleanTag,
        category,
        description:
          description.trim() ||
          "A high-focus academic syndicate dedicated to zero distractions.",
        emblem: previewEmblem,
        minLevel: Number(minLevel) || 1,
        maxMembers: Math.min(100, Math.max(5, Math.round(Number(maxMembers) || 50))),
        weeklyGoalHours: Math.min(
          2000,
          Math.max(20, Math.round(Number(weeklyGoalHours) || 200))
        ),
        dailyFocusTargetMinutes: Number(dailyFocusTargetMinutes) || 120,
        studySchedule: {
          label: scheduleLabel,
          startTime,
          endTime,
        },
        privacy,
        inviteCode: privacy === "private" ? inviteCode || generateInviteCode(6) : undefined,
      });
    } catch (err) {
      console.error("[CreateGuildWizard] Failed to create guild:", err);
      setSubmitError("Could not create the guild right now. Please try again.");
      setIsSubmitting(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md"
          onClick={() => !isSubmitting && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] flex flex-col bg-[#0c0d10] border border-white/10 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden relative"
          >
            {/* Sticky Header & Stepper */}
            <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-white/[0.07] shrink-0 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#39FF14]/10 border border-[#39FF14]/30 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 text-[#39FF14]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-white tracking-tight truncate">
                      Found a New Guild
                    </h3>
                    <p className="text-xs text-white/45 truncate">
                      Step {step} of 2 · {step === 1 ? "Identity & Crest" : "Rules, Goals & Access"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  aria-label="Close create guild dialog"
                  className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors shrink-0 disabled:opacity-40 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Interactive 2-Step Segmented Bar */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className={cn(
                    "py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer",
                    step === 1
                      ? "bg-[#39FF14] text-black"
                      : "text-white/55 hover:text-white"
                  )}
                >
                  <span className="font-mono tabular-nums">1.</span>
                  <span>Identity &amp; Crest</span>
                </button>
                <button
                  type="button"
                  disabled={!canProceedStep1}
                  onClick={() => canProceedStep1 && setStep(2)}
                  className={cn(
                    "py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5",
                    step === 2
                      ? "bg-[#39FF14] text-black cursor-pointer"
                      : canProceedStep1
                        ? "text-white/55 hover:text-white cursor-pointer"
                        : "text-white/25 cursor-not-allowed"
                  )}
                >
                  <span className="font-mono tabular-nums">2.</span>
                  <span>Rules &amp; Goals</span>
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <form
              id="create-guild-wizard-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto scrollbar-hide px-5 sm:px-6 py-5"
            >
              <AnimatePresence mode="wait" initial={false}>
                {step === 1 ? (
                  <motion.div
                    key="guild-step-1"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-5"
                  >
                    {/* Live Crest Preview */}
                    <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <GuildEmblemBadge
                          emblem={previewEmblem}
                          name={cleanName || "Guild"}
                          tag={cleanTag || "TAG"}
                          category={category}
                          size="xl"
                          className="shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">
                            <span className="font-mono text-[#39FF14] mr-1.5">
                              [{cleanTag || "TAG"}]
                            </span>
                            <span>{cleanName || "Your Guild Name"}</span>
                          </div>
                          <div className="text-xs text-white/45 mt-0.5 capitalize truncate">
                            {category} · {previewEmblem.icon} · {previewEmblem.shape}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleRollRandomEmblem}
                        className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                      >
                        <Dices className="w-3.5 h-3.5 text-[#39FF14]" />
                        <span>Roll</span>
                      </button>
                    </div>

                    {/* Crest Icon, Shape & Accent Color Customizer */}
                    <div className="space-y-4">
                      <div>
                        <span className="text-xs font-medium text-white/55 block mb-2">
                          Crest Icon
                        </span>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {GUILD_EMBLEM_ICONS.map((item) => {
                            const selected = previewEmblem.icon === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => updateEmblem({ icon: item.id })}
                                title={item.label}
                                aria-label={`Select ${item.label} icon`}
                                className={cn(
                                  "p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer",
                                  selected
                                    ? "bg-[#39FF14]/10 border-[#39FF14]/60"
                                    : "bg-white/[0.02] border-white/[0.07] hover:border-white/20"
                                )}
                              >
                                <GuildEmblemBadge
                                  emblem={{
                                    ...previewEmblem,
                                    icon: item.id,
                                    shape: "rounded",
                                  }}
                                  size="md"
                                  showGlow={false}
                                />
                                <span className="text-[10px] text-white/65 truncate max-w-full">
                                  {item.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <span className="text-xs font-medium text-white/55 block mb-2">
                            Frame Shape
                          </span>
                          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                            {GUILD_EMBLEM_SHAPES.map((shapeOpt) => {
                              const active = previewEmblem.shape === shapeOpt.id;
                              return (
                                <button
                                  key={shapeOpt.id}
                                  type="button"
                                  onClick={() => updateEmblem({ shape: shapeOpt.id })}
                                  className={cn(
                                    "py-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap",
                                    active
                                      ? "bg-white/15 text-white"
                                      : "text-white/45 hover:text-white"
                                  )}
                                >
                                  {shapeOpt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="text-xs font-medium text-white/55 block mb-2">
                            Crest Color
                          </span>
                          <div className="flex items-center gap-2 flex-wrap pt-1">
                            {EMBLEM_PALETTES.map((palette) => {
                              const active =
                                previewEmblem.glowColor.toLowerCase() ===
                                palette.glowColor.toLowerCase();
                              return (
                                <button
                                  key={palette.theme}
                                  type="button"
                                  onClick={() =>
                                    updateEmblem({
                                      bgGradient: palette.bgGradient,
                                      glowColor: palette.glowColor,
                                      borderColor: palette.borderColor,
                                    })
                                  }
                                  title={palette.theme}
                                  aria-label={`Select ${palette.theme} color`}
                                  className={cn(
                                    "w-8 h-8 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer",
                                    active
                                      ? "scale-110 border-white"
                                      : "border-white/15 hover:scale-105"
                                  )}
                                  style={{ backgroundColor: palette.glowColor }}
                                >
                                  {active && (
                                    <Check className="w-3.5 h-3.5 text-black stroke-[3]" />
                                  )}
                                </button>
                              );
                            })}
                            <label
                              title="Pick custom crest color"
                              aria-label="Pick custom crest color"
                              className={cn(
                                "relative w-8 h-8 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer overflow-hidden",
                                !EMBLEM_PALETTES.some(
                                  (p) =>
                                    p.glowColor.toLowerCase() ===
                                    previewEmblem.glowColor.toLowerCase()
                                )
                                  ? "scale-110 border-white"
                                  : "border-white/25 hover:scale-105"
                              )}
                              style={{
                                background:
                                  "conic-gradient(#ff007f, #ff5500, #ffe600, #00ff66, #00f0ff, #8a2be2, #ff007f)",
                              }}
                            >
                              <input
                                type="color"
                                value={previewEmblem.glowColor}
                                onChange={(e) => {
                                  const hex = e.target.value;
                                  updateEmblem({
                                    glowColor: hex,
                                    borderColor: `${hex}66`,
                                  });
                                }}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/60 shadow-inner"
                                style={{ backgroundColor: previewEmblem.glowColor }}
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Core Fields */}
                    <div className="space-y-4 pt-2 border-t border-white/[0.06]">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div className="sm:col-span-2">
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-medium text-white/60">
                              Guild Name
                            </label>
                            <span className="text-[11px] font-mono tabular-nums text-white/35">
                              {name.length}/40
                            </span>
                          </div>
                          <input
                            type="text"
                            required
                            maxLength={40}
                            placeholder="e.g., BUET Titan Squad"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-[#39FF14]/60 transition-colors"
                          />
                          {isDuplicateName && (
                            <p className="text-[11px] text-amber-400 mt-1">
                              Another guild already uses this name.
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-medium text-white/60">
                              Tag
                            </label>
                            <span className="text-[11px] font-mono tabular-nums text-white/35">
                              {cleanTag.length}/5
                            </span>
                          </div>
                          <input
                            type="text"
                            required
                            maxLength={5}
                            placeholder="TITAN"
                            value={tag}
                            onChange={(e) =>
                              setTag(
                                e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                              )
                            }
                            className={cn(
                              "w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border text-white text-sm font-mono uppercase placeholder:text-white/30 focus:outline-none transition-colors",
                              isDuplicateTag
                                ? "border-red-500/60 focus:border-red-500"
                                : "border-white/10 focus:border-[#39FF14]/60"
                            )}
                          />
                          {isDuplicateTag && (
                            <p className="text-[11px] text-red-400 mt-1">
                              Tag already taken.
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-medium text-white/60 block mb-1.5">
                          Target Domain
                        </label>
                        <div className="relative">
                          <select
                            value={category}
                            onChange={(e) =>
                              setCategory(e.target.value as Guild["category"])
                            }
                            className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-[#14151a] border border-white/10 hover:border-white/25 focus:border-[#39FF14]/60 text-white text-sm font-medium focus:outline-none appearance-none cursor-pointer"
                          >
                            <option value="Engineering" className="bg-[#14151a]">
                              Engineering
                            </option>
                            <option value="Medical" className="bg-[#14151a]">
                              Medical
                            </option>
                            <option value="Varsity" className="bg-[#14151a]">
                              Varsity
                            </option>
                            <option value="HSC" className="bg-[#14151a]">
                              HSC
                            </option>
                            <option value="General" className="bg-[#14151a]">
                              General
                            </option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-white/45 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-medium text-white/60">
                            Guild Mission
                          </label>
                          <span className="text-[11px] font-mono tabular-nums text-white/35">
                            {description.length}/200
                          </span>
                        </div>
                        <textarea
                          rows={2}
                          maxLength={200}
                          placeholder="Describe your focus goal, exam target, or accountability expectations..."
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-[#39FF14]/60 transition-colors resize-none"
                        />
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="guild-step-2"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-5"
                  >
                    {/* Privacy & Invite Code */}
                    <div className="space-y-3">
                      <label className="text-xs font-medium text-white/60 block">
                        Privacy &amp; Join Access
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => handleSwitchPrivacy("public")}
                          className={cn(
                            "py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer",
                            privacy === "public"
                              ? "bg-white/15 text-white"
                              : "text-white/45 hover:text-white"
                          )}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Public Guild</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSwitchPrivacy("private")}
                          className={cn(
                            "py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer",
                            privacy === "private"
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/35"
                              : "text-white/45 hover:text-white"
                          )}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Invite Only</span>
                        </button>
                      </div>

                      {privacy === "private" ? (
                        <div className="p-3.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <span className="text-[11px] text-amber-300/80 block">
                              Share this code with members to join
                            </span>
                            <span className="text-lg font-mono font-bold tracking-[0.22em] text-white tabular-nums">
                              {inviteCode}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={handleCopyCode}
                              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              {copiedCode ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#39FF14]" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setInviteCode(generateInviteCode(6))}
                              aria-label="Regenerate invite code"
                              className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition-colors cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-white/40">
                          Anyone meeting the minimum level requirement can join directly from the directory.
                        </p>
                      )}
                    </div>

                    {/* Capacity & Minimum Level */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-white/[0.06]">
                      <div>
                        <label className="text-xs font-medium text-white/60 block mb-1.5">
                          Minimum Level
                        </label>
                        <div className="relative">
                          <select
                            value={minLevel}
                            onChange={(e) => setMinLevel(Number(e.target.value))}
                            className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-[#14151a] border border-white/10 text-white text-sm font-medium focus:outline-none focus:border-[#39FF14]/60 appearance-none cursor-pointer"
                          >
                            <option value={1} className="bg-[#14151a]">
                              Level 1+ (Open to all)
                            </option>
                            <option value={2} className="bg-[#14151a]">
                              Level 2+ (Apprentice)
                            </option>
                            <option value={3} className="bg-[#14151a]">
                              Level 3+ (Disciplined)
                            </option>
                            <option value={5} className="bg-[#14151a]">
                              Level 5+ (Detox Elite)
                            </option>
                            <option value={10} className="bg-[#14151a]">
                              Level 10+ (Grandmaster)
                            </option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-white/45 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-medium text-white/60 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-white/40" />
                            <span>Max Members</span>
                          </label>
                          <span className="text-xs font-mono tabular-nums text-[#39FF14]">
                            {maxMembers}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {MAX_MEMBER_PRESETS.map((cap) => (
                            <button
                              key={cap}
                              type="button"
                              onClick={() => setMaxMembers(cap)}
                              className={cn(
                                "flex-1 py-2 rounded-lg text-xs font-mono tabular-nums border transition-colors cursor-pointer",
                                maxMembers === cap
                                  ? "bg-[#39FF14]/15 border-[#39FF14]/50 text-[#39FF14]"
                                  : "bg-white/[0.03] border-white/10 text-white/55 hover:text-white"
                              )}
                            >
                              {cap}
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          min={5}
                          max={100}
                          value={maxMembers}
                          onChange={(e) => setMaxMembers(Number(e.target.value) || 5)}
                          className="mt-2 w-full px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#39FF14]/60"
                        />
                      </div>
                    </div>

                    {/* Weekly & Daily Focus Targets */}
                    <div className="space-y-4 pt-4 border-t border-white/[0.06]">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-medium text-white/60">
                            Weekly Guild Focus Goal (hours)
                          </label>
                          <span className="text-xs font-mono tabular-nums text-[#39FF14]">
                            {weeklyGoalHours}h / week
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 mb-2">
                          {WEEKLY_GOAL_PRESETS.map((hrs) => (
                            <button
                              key={hrs}
                              type="button"
                              onClick={() => setWeeklyGoalHours(hrs)}
                              className={cn(
                                "py-2 rounded-lg text-xs font-mono tabular-nums border transition-colors cursor-pointer",
                                weeklyGoalHours === hrs
                                  ? "bg-[#39FF14]/15 border-[#39FF14]/50 text-[#39FF14]"
                                  : "bg-white/[0.03] border-white/10 text-white/55 hover:text-white"
                              )}
                            >
                              {hrs}h
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          min={20}
                          max={2000}
                          value={weeklyGoalHours}
                          onChange={(e) => setWeeklyGoalHours(Number(e.target.value) || 20)}
                          className="w-full px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#39FF14]/60"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-medium text-white/60">
                            Daily Target per Member
                          </label>
                          <span className="text-xs font-mono tabular-nums text-white/75">
                            {dailyFocusTargetMinutes >= 60
                              ? `${dailyFocusTargetMinutes / 60}h`
                              : `${dailyFocusTargetMinutes}m`}
                            /day
                          </span>
                        </div>
                        <div className="grid grid-cols-6 gap-1.5">
                          {DAILY_TARGET_PRESETS.map((preset) => (
                            <button
                              key={preset.minutes}
                              type="button"
                              onClick={() => setDailyFocusTargetMinutes(preset.minutes)}
                              className={cn(
                                "py-2 rounded-lg text-xs font-mono tabular-nums border transition-colors cursor-pointer",
                                dailyFocusTargetMinutes === preset.minutes
                                  ? "bg-[#39FF14]/15 border-[#39FF14]/50 text-[#39FF14]"
                                  : "bg-white/[0.03] border-white/10 text-white/55 hover:text-white"
                              )}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Study Hours Schedule */}
                    <div className="space-y-3 pt-4 border-t border-white/[0.06]">
                      <label className="text-xs font-medium text-white/60 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-white/40" />
                        <span>Core Study Hours</span>
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {SCHEDULE_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setScheduleLabel(preset.label);
                              setStartTime(preset.startTime);
                              setEndTime(preset.endTime);
                            }}
                            className={cn(
                              "py-2 px-2 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer",
                              scheduleLabel === preset.label
                                ? "bg-white/15 border-white/30 text-white"
                                : "bg-white/[0.03] border-white/10 text-white/50 hover:text-white"
                            )}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <span className="text-[11px] text-white/40 block mb-1">
                            Start time
                          </span>
                          <input
                            type="time"
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#39FF14]/60"
                          />
                        </div>
                        <div>
                          <span className="text-[11px] text-white/40 block mb-1">
                            End time
                          </span>
                          <input
                            type="time"
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#39FF14]/60"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Existing Guild Conflict Warning */}
                    {currentGuild && (
                      <div
                        className={cn(
                          "p-4 rounded-2xl border space-y-3",
                          blockedByLeader
                            ? "bg-red-500/[0.07] border-red-500/35"
                            : "bg-amber-500/[0.07] border-amber-500/35"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <AlertTriangle
                            className={cn(
                              "w-5 h-5 shrink-0 mt-0.5",
                              blockedByLeader ? "text-red-400" : "text-amber-400"
                            )}
                          />
                          <div className="text-xs leading-relaxed">
                            <p
                              className={cn(
                                "font-semibold",
                                blockedByLeader ? "text-red-300" : "text-amber-300"
                              )}
                            >
                              {blockedByLeader
                                ? "You currently lead another guild"
                                : "You are already a member of another guild"}
                            </p>
                            <p className="text-white/70 mt-1">
                              {blockedByLeader ? (
                                <>
                                  You are the Commander of{" "}
                                  <span className="text-white font-semibold">
                                    [{currentGuild.tag}] {currentGuild.name}
                                  </span>
                                  . Please disband it from Management HQ before founding a new guild.
                                </>
                              ) : (
                                <>
                                  Founding this guild will immediately remove your desk and rank from{" "}
                                  <span className="text-white font-semibold">
                                    [{currentGuild.tag}] {currentGuild.name}
                                  </span>
                                  .
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        {blockedByLeader ? (
                          onOpenCurrentGuild && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenCurrentGuild(currentGuild.id);
                              }}
                              className="w-full py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-200 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Open [{currentGuild.tag}] Management HQ
                            </button>
                          )
                        ) : (
                          <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
                            <input
                              type="checkbox"
                              checked={ackLeaveCurrent}
                              onChange={(e) => setAckLeaveCurrent(e.target.checked)}
                              className="w-4 h-4 rounded accent-amber-400 cursor-pointer shrink-0"
                            />
                            <span className="text-xs text-white/85">
                              Leave [{currentGuild.tag}] {currentGuild.name} and found this new guild
                            </span>
                          </label>
                        )}
                      </div>
                    )}

                    {submitError && (
                      <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/35 text-xs text-red-300 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </form>

            {/* Sticky Footer Actions */}
            <div className="px-5 sm:px-6 py-4 border-t border-white/[0.07] bg-[#0c0d10] flex items-center justify-between gap-3 shrink-0">
              {step === 1 ? (
                <>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold border border-white/10 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!canProceedStep1}
                    onClick={() => setStep(2)}
                    className={cn(
                      "px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors",
                      canProceedStep1
                        ? "bg-[#39FF14] hover:bg-[#32e012] text-black cursor-pointer"
                        : "bg-white/10 text-white/35 cursor-not-allowed"
                    )}
                  >
                    <span>Next: Rules &amp; Goals</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold border border-white/10 flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <button
                    type="submit"
                    form="create-guild-wizard-form"
                    disabled={!canSubmit}
                    className={cn(
                      "px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors",
                      canSubmit
                        ? "bg-[#39FF14] hover:bg-[#32e012] text-black cursor-pointer"
                        : "bg-white/10 text-white/35 cursor-not-allowed"
                    )}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Creating...</span>
                      </>
                    ) : (
                      <>
                        <Shield className="w-3.5 h-3.5" />
                        <span>Create Guild</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
