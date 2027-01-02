import React from "react";
import { cn } from "@/src/lib/utils";
import { GuildEmblem } from "../services/communityService";
import {
  MASCOT_CREST_VECTORS,
  MascotCrestId,
} from "../data/guildCrestVectors";

const MASCOT_CREST_MAP: Partial<Record<GuildEmblem["icon"], MascotCrestId>> = {
  phoenix: "phoenix",
  flame: "phoenix",
  dragon: "dragon",
  wolf: "wolf",
  lion: "lion",
  crown: "lion",
  titan: "titan",
  swords: "titan",
  shield: "titan",
  panther: "panther",
  skull: "panther",
};

interface CrestPalette {
  ink: string;
  dark: string;
  mid: string;
  bright: string;
  shine: string;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const cleaned = hex.replace("#", "").trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned.padEnd(6, "0").slice(0, 6);

  const num = parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { h: 184, s: 100, l: 50 };
  }

  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / delta + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / delta + 2) / 6;
        break;
      default:
        h = ((r - g) / delta + 4) / 6;
        break;
    }
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

/**
 * Generates a cohesive 5-tone esports crest palette from any single accent hex color.
 */
function deriveCrestPalette(accentHex: string): CrestPalette {
  const { h, s, l } = hexToHsl(accentHex || "#00F0FF");

  // Keep neutral/carbon/white selections as crisp metallic silver-steel
  if (s < 14) {
    return {
      ink: "#06080c",
      dark: "#2d3748",
      mid: "#64748b",
      bright: "#cbd5e1",
      shine: "#f8fafc",
    };
  }

  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const darkHue = (h - 10 + 360) % 360;
  const darkSat = clamp(s * 0.92, 42, 96);
  const midSat = clamp(s * 0.96, 48, 98);
  const brightSat = clamp(s, 55, 100);
  const brightLight = clamp(l, 50, 66);

  return {
    ink: "#06080c",
    dark: `hsl(${Math.round(darkHue)} ${Math.round(darkSat)}% 22%)`,
    mid: `hsl(${Math.round(h)} ${Math.round(midSat)}% 41%)`,
    bright: `hsl(${Math.round(h)} ${Math.round(brightSat)}% ${Math.round(brightLight)}%)`,
    shine: `hsl(${Math.round(h)} ${Math.round(clamp(s * 0.55, 18, 70))}% 93%)`,
  };
}

interface GuildEmblemBadgeProps {
  emblem?: GuildEmblem;
  name?: string;
  tag?: string;
  category?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  className?: string;
  showGlow?: boolean;
}

export function GuildEmblemBadge({
  emblem,
  name = "Guild",
  tag,
  category,
  size = "md",
  className,
  showGlow = true,
}: GuildEmblemBadgeProps) {
  // If emblem is not provided, deterministically derive mascot crest from category
  const iconKey: GuildEmblem["icon"] =
    emblem?.icon ||
    (category === "Medical"
      ? "phoenix"
      : category === "Engineering"
        ? "titan"
        : category === "HSC"
          ? "dragon"
          : "wolf");
  const mascotId = MASCOT_CREST_MAP[iconKey];
  const glowColor = emblem?.glowColor || "#00F0FF";
  const borderColor = emblem?.borderColor || "rgba(0, 240, 255, 0.4)";
  const gradient = emblem?.bgGradient || "from-[#00F0FF]/20 via-[#0a0a0a] to-[#041d24]";

  const sizeClasses = {
    xs: "w-6 h-6 text-[8px]",
    sm: "w-9 h-9 text-[9px]",
    md: "w-11 h-11 text-xs",
    lg: "w-14 h-14 text-sm",
    xl: "w-[72px] h-[72px] text-base",
    "2xl": "w-20 h-20 text-lg",
  }[size];

  const iconSizes = {
    xs: "w-3 h-3",
    sm: "w-4.5 h-4.5",
    md: "w-5.5 h-5.5",
    lg: "w-6.5 h-6.5",
    xl: "w-8 h-8",
    "2xl": "w-9 h-9",
  }[size];

  // Render High-Precision Vector Clan Crest Icon for non-mascot icons
  const renderCrestIcon = () => {
    switch (iconKey) {
      case "atom":
        return (
          <svg
            viewBox="0 0 24 24"
            className={cn(iconSizes, "drop-shadow-[0_0_8px_currentColor]")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="2.5" fill="currentColor" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(30 12 12)" strokeOpacity="0.8" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-30 12 12)" strokeOpacity="0.8" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(90 12 12)" strokeOpacity="0.8" />
          </svg>
        );
      case "caduceus":
      case "cross":
        return (
          <svg
            viewBox="0 0 24 24"
            className={cn(iconSizes, "drop-shadow-[0_0_8px_currentColor]")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2v20M8 6h8M6 10h12M8 14h8M10 18h4" strokeWidth="2.2" />
            <circle cx="12" cy="4" r="2" fill="currentColor" />
          </svg>
        );
      case "lightning":
      case "zap":
        return (
          <svg
            viewBox="0 0 24 24"
            className={cn(iconSizes, "drop-shadow-[0_0_8px_currentColor]")}
            fill="currentColor"
          >
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        );
      default:
        return (
          <svg
            viewBox="0 0 24 24"
            className={cn(iconSizes, "drop-shadow-[0_0_8px_currentColor]")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="currentColor" fillOpacity="0.2" />
            <polyline points="9 12 11 14 15 10" strokeWidth="2.5" />
          </svg>
        );
    }
  };

  if (mascotId) {
    const vector = MASCOT_CREST_VECTORS[mascotId];
    const palette = deriveCrestPalette(glowColor);

    return (
      <div
        className={cn(
          "relative flex items-center justify-center shrink-0 select-none transition-transform duration-300 group/emblem",
          sizeClasses,
          className
        )}
      >
        <svg
          viewBox={vector.viewBox}
          role="img"
          aria-label={`${name} guild crest`}
          className="w-full h-full transition-transform duration-300 group-hover/emblem:scale-105 select-none pointer-events-none"
          style={
            showGlow
              ? { filter: `drop-shadow(0 0 10px ${glowColor}44)` }
              : undefined
          }
        >
          <path
            d={vector.ink}
            fill={palette.ink}
            stroke={palette.ink}
            strokeWidth="2"
            strokeLinejoin="round"
            fillRule="evenodd"
          />
          <path d={vector.dark} fill={palette.dark} fillRule="evenodd" />
          <path d={vector.mid} fill={palette.mid} fillRule="evenodd" />
          <path d={vector.bright} fill={palette.bright} fillRule="evenodd" />
          <path d={vector.shine} fill={palette.shine} fillRule="evenodd" />
        </svg>
      </div>
    );
  }

  const shape = emblem?.shape || "rounded";
  const shapeRadiusClass = shape === "circle" ? "rounded-full" : shape === "rounded" ? "rounded-xl" : "";
  const shapeClipStyle: React.CSSProperties =
    shape === "hexagon"
      ? { clipPath: "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)" }
      : shape === "shield"
        ? { clipPath: "polygon(50% 2%, 94% 18%, 94% 58%, 74% 84%, 50% 99%, 26% 84%, 6% 58%, 6% 18%)" }
        : {};

  return (
    <div
      className={cn(
        "relative flex items-center justify-center shrink-0 select-none transition-all duration-300 group/emblem",
        sizeClasses,
        className
      )}
      style={{ color: glowColor }}
    >
      {/* Outer Subtle CMYK Glow Halo */}
      {showGlow && (
        <div
          className={cn(
            "absolute inset-0 filter blur-sm opacity-35 group-hover/emblem:opacity-75 transition-opacity pointer-events-none",
            shapeRadiusClass
          )}
          style={{ background: glowColor, ...shapeClipStyle }}
        />
      )}

      {/* Uniform Sleek Crest Frame Container for vector icons */}
      <div
        className={cn(
          "w-full h-full flex flex-col items-center justify-center relative overflow-hidden border shadow-lg backdrop-blur-md transition-all duration-300 bg-gradient-to-br",
          gradient,
          shapeRadiusClass
        )}
        style={{
          borderColor: shape === "hexagon" || shape === "shield" ? "transparent" : borderColor,
          boxShadow: shape === "hexagon" || shape === "shield" ? `inset 0 0 0 1.5px ${borderColor}` : undefined,
          ...shapeClipStyle,
        }}
      >
        {/* Inner Radial Light Core */}
        <div
          className="absolute inset-0 bg-radial from-white/10 via-transparent to-transparent opacity-50 pointer-events-none"
          style={{ mixBlendMode: "overlay" }}
        />

        {/* Ambient Top Rim Highlight */}
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-4 bg-white/15 rounded-full blur-xs pointer-events-none" />

        {/* Vector Icon Fallback */}
        <div className={cn("relative z-10 transition-transform duration-300 group-hover/emblem:scale-105", shape === "shield" && "-translate-y-0.5")}>
          {renderCrestIcon()}
        </div>

        {/* Subtle Monogram Tag on Bottom Rim if size is large enough */}
        {(size === "xl" || size === "2xl") && tag && (
          <span
            className={cn(
              "absolute font-mono font-black tracking-widest text-[8px] uppercase z-10 px-1.5 py-0.5 rounded bg-black/80 border border-white/15 text-white/95 drop-shadow-sm",
              shape === "hexagon" || shape === "shield" ? "bottom-1.5" : "bottom-0.5"
            )}
          >
            {tag}
          </span>
        )}
      </div>
    </div>
  );
}
