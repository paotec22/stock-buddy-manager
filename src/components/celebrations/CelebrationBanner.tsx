import { useState, useEffect } from "react";
import {
  Gift,
  Heart,
  Award,
  Moon,
  Sun,
  Briefcase,
  Smile,
  Flag,
  Tag,
  PartyPopper,
  Sparkles,
  X,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import {
  type CelebrationId,
  dismissCelebration,
  isCelebrationDismissed,
} from "@/utils/celebrations";
import { cn } from "@/lib/utils";

const CELEBRATION_ICONS: Record<CelebrationId, React.ElementType> = {
  "new-year": Sparkles,
  valentines: Heart,
  "womens-day": Award,
  "eid-fitr": Moon,
  easter: Sun,
  "workers-day": Briefcase,
  "childrens-day": Smile,
  "eid-adha": Moon,
  "democracy-day": Flag,
  "independence-day": Flag,
  "black-friday": Tag,
  christmas: Gift,
  "new-years-eve": PartyPopper,
};

interface CelebrationBannerProps {
  variant?: "dashboard" | "login" | "login-dark";
  userName?: string;
  className?: string;
}

export function CelebrationBanner({
  variant = "dashboard",
  userName,
  className,
}: CelebrationBannerProps) {
  const { activeCelebration, seasonalThemesEnabled } = useTheme();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (variant !== "dashboard" || !activeCelebration) {
      setDismissed(false);
      return;
    }
    setDismissed(isCelebrationDismissed(activeCelebration));
  }, [activeCelebration, variant]);

  if (!seasonalThemesEnabled || !activeCelebration) {
    return null;
  }

  if (variant === "dashboard" && dismissed) {
    return null;
  }

  const Icon = CELEBRATION_ICONS[activeCelebration.id] || Sparkles;

  if (variant === "login-dark") {
    return (
      <div
        className={cn(
          "mb-6 inline-flex items-center gap-2.5 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs text-slate-100",
          className
        )}
      >
        <Icon className="h-4 w-4 shrink-0 text-[#F5A623]" aria-hidden="true" />
        <span className="font-medium leading-snug">{activeCelebration.loginMessage}</span>
      </div>
    );
  }

  if (variant === "login") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border border-primary/25 bg-accent/70 px-3 py-1.5 text-xs text-accent-foreground",
          className
        )}
      >
        <Icon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="font-medium leading-snug">{activeCelebration.greeting}</span>
      </div>
    );
  }

  const handleDismiss = () => {
    dismissCelebration(activeCelebration);
    setDismissed(true);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-start sm:items-center justify-between gap-3 rounded-xl border border-primary/20 bg-accent/60 px-3.5 py-2.5 sm:px-4 text-foreground transition-colors",
        className
      )}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-brand-deep dark:text-primary mt-0.5 sm:mt-0"
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 text-xs sm:text-sm leading-snug">
          <span className="font-semibold text-brand-deep dark:text-primary">
            {activeCelebration.greeting}
            {userName ? `, ${userName}` : ""}
          </span>
          <span className="hidden sm:inline text-muted-foreground mx-1.5" aria-hidden="true">
            —
          </span>
          <span className="block sm:inline text-muted-foreground mt-0.5 sm:mt-0">
            {activeCelebration.message}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-background/70 hover:text-foreground transition-colors"
        aria-label={`Dismiss ${activeCelebration.name} greeting`}
        title="Hide greeting"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
