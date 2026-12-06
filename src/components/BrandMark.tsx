import React from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "./ThemeProvider";

export interface SIManagerMarkProps {
  /** Pixel height/width of the mark (minimum 24px for badge inclusion per Brand Guide) */
  size?: number;
  /**
   * "primary": green cube on light surfaces
   * "reversed": white/mist cube on dark green or dark surfaces
   * "auto": automatically follows app light/dark theme
   */
  variant?: "primary" | "reversed" | "auto";
  /** Optional rounded-square container style matching the official App Icon */
  asAppIcon?: boolean;
  className?: string;
}

/**
 * Isometric cube + Amber check badge mark per SI Manager Brand Design v1.0.
 * Automatically omits the amber badge when size < 24px to preserve legibility.
 */
export function SIManagerMark({
  size = 32,
  variant = "auto",
  asAppIcon = false,
  className,
}: SIManagerMarkProps) {
  let isDark = false;
  try {
    const themeContext = useTheme();
    isDark = themeContext.theme === "dark";
  } catch {
    if (typeof document !== "undefined") {
      isDark = document.documentElement.classList.contains("dark");
    }
  }

  const resolvedVariant =
    variant === "auto" ? (isDark ? "reversed" : "primary") : variant;

  const showBadge = size >= 24;

  // Brand palette faces
  const topColor = resolvedVariant === "reversed" ? "#FFFFFF" : "#14B08A";
  const leftColor = resolvedVariant === "reversed" ? "#BFEBDD" : "#0B5D4B";
  const rightColor = resolvedVariant === "reversed" ? "#8ED4BE" : "#0F7E64";

  if (asAppIcon) {
    const bgFill = resolvedVariant === "reversed" ? "#FFFFFF" : "#0B5D4B";
    const bgStroke = resolvedVariant === "reversed" ? "#BFEBDD" : "none";
    const iconTop = resolvedVariant === "reversed" ? "#14B08A" : "#FFFFFF";
    const iconLeft = resolvedVariant === "reversed" ? "#0B5D4B" : "#BFEBDD";
    const iconRight = resolvedVariant === "reversed" ? "#0F7E64" : "#8ED4BE";

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("shrink-0 select-none", className)}
        role="img"
        aria-label="SI Manager"
      >
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="14"
          fill={bgFill}
          stroke={bgStroke}
          strokeWidth={resolvedVariant === "reversed" ? 1.5 : 0}
        />
        <polygon points="30,16 45.59,25 30,34 14.41,25" fill={iconTop} />
        <polygon points="14.41,25 30,34 30,52 14.41,43" fill={iconLeft} />
        <polygon points="30,34 45.59,25 45.59,43 30,52" fill={iconRight} />
        {showBadge && (
          <>
            <circle cx="49" cy="15" r="6" fill="#F5A623" />
            <path
              d="M46.3 15.1L48.2 17L51.9 13.1"
              stroke="#FFFFFF"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 select-none", className)}
      role="img"
      aria-label="SI Manager"
    >
      <polygon
        points={
          showBadge
            ? "28,12 48.78,24 28,36 7.22,24"
            : "32,6 54.52,19 32,32 9.48,19"
        }
        fill={topColor}
      />
      <polygon
        points={
          showBadge
            ? "7.22,24 28,36 28,60 7.22,48"
            : "9.48,19 32,32 32,58 9.48,45"
        }
        fill={leftColor}
      />
      <polygon
        points={
          showBadge
            ? "28,36 48.78,24 48.78,48 28,60"
            : "32,32 54.52,19 54.52,45 32,58"
        }
        fill={rightColor}
      />
      {showBadge && (
        <>
          <circle cx="52" cy="12" r="7.5" fill="#F5A623" />
          <path
            d="M48.6 12.1L50.9 14.5L55.6 9.6"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

export interface SIManagerLogoProps {
  variant?: "primary" | "reversed" | "auto";
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  subtitle?: string;
  asAppIcon?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

const SIZE_MAP = {
  sm: {
    mark: 28,
    title: "text-base font-bold tracking-tight leading-none",
    subtitle: "text-[11px] font-medium leading-tight mt-0.5",
    gap: "gap-2.5",
  },
  md: {
    mark: 34,
    title: "text-lg font-bold tracking-tight leading-none",
    subtitle: "text-xs font-medium leading-tight mt-0.5",
    gap: "gap-3",
  },
  lg: {
    mark: 44,
    title: "text-2xl font-bold tracking-tight leading-none",
    subtitle: "text-sm font-medium leading-tight mt-1",
    gap: "gap-3.5",
  },
};

/**
 * Full SI Manager logo lockup: isometric cube + check badge + bold sentence-case "SI Manager"
 * and optional "Smart stock control" subtitle.
 */
export function SIManagerLogo({
  variant = "auto",
  size = "md",
  showSubtitle = false,
  subtitle = "Smart stock control",
  asAppIcon = false,
  className,
  wordmarkClassName,
}: SIManagerLogoProps) {
  let isDark = false;
  try {
    const themeContext = useTheme();
    isDark = themeContext.theme === "dark";
  } catch {
    if (typeof document !== "undefined") {
      isDark = document.documentElement.classList.contains("dark");
    }
  }

  const resolvedVariant =
    variant === "auto" ? (isDark ? "reversed" : "primary") : variant;
  const spec = SIZE_MAP[size];

  return (
    <div className={cn("inline-flex items-center select-none shrink-0", spec.gap, className)}>
      <SIManagerMark
        size={spec.mark}
        variant={resolvedVariant}
        asAppIcon={asAppIcon}
      />
      <div className="flex flex-col justify-center min-w-0">
        <span
          className={cn(
            spec.title,
            resolvedVariant === "reversed" ? "text-white" : "text-foreground",
            "whitespace-nowrap",
            wordmarkClassName
          )}
        >
          SI Manager
        </span>
        {showSubtitle && (
          <span
            className={cn(
              spec.subtitle,
              resolvedVariant === "reversed"
                ? "text-[#BFEBDD]"
                : "text-muted-foreground",
              "whitespace-nowrap"
            )}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
