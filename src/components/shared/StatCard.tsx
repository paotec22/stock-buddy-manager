import React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type StatTone = "neutral" | "brand" | "success" | "warning" | "destructive";

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  meta?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: StatTone;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

const ICON_TONE_CLASSES: Record<StatTone, string> = {
  neutral: "bg-secondary text-foreground",
  brand: "bg-brand-tint/45 text-brand-deep dark:bg-primary/20 dark:text-primary",
  success: "bg-success/15 text-success dark:bg-success/20 dark:text-emerald-300",
  warning: "bg-warning text-warning-foreground",
  destructive: "bg-destructive/15 text-destructive dark:bg-destructive/20 dark:text-rose-300",
};

const META_TONE_CLASSES: Record<StatTone, string> = {
  neutral: "text-muted-foreground",
  brand: "text-brand-deep dark:text-primary",
  success: "text-success dark:text-emerald-400",
  warning: "text-foreground font-medium",
  destructive: "text-destructive dark:text-rose-400",
};

export function StatCard({
  label,
  value,
  meta,
  icon,
  tone = "neutral",
  active = false,
  onClick,
  className,
}: StatCardProps) {
  const isInteractive = typeof onClick === "function";

  const content = (
    <Card
      className={cn(
        "p-3 sm:p-4 text-left",
        isInteractive &&
          "cursor-pointer transition-colors hover:border-primary/50 focus-visible:outline-none",
        active && "border-primary bg-brand-tint/20 dark:bg-primary/10",
        className
      )}
    >
      <div className="flex items-center justify-between gap-1.5">
        <p className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
          {label}
        </p>
        {icon && (
          <div
            className={cn(
              "flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-md [&>svg]:h-3.5 [&>svg]:w-3.5",
              ICON_TONE_CLASSES[tone]
            )}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>

      <div
        className="mt-1 sm:mt-1.5 text-base sm:text-lg font-bold tracking-tight text-foreground tabular-nums leading-tight break-words"
        title={typeof value === "string" || typeof value === "number" ? String(value) : undefined}
      >
        {value}
      </div>

      {meta && (
        <div
          className={cn(
            "mt-1 sm:mt-1.5 flex items-center gap-1 text-[11px] sm:text-xs",
            META_TONE_CLASSES[tone]
          )}
        >
          {tone === "warning" ? (
            <div className="inline-flex items-center rounded bg-warning px-1.5 py-0.5 text-[11px] font-semibold text-warning-foreground truncate max-w-full">
              {meta}
            </div>
          ) : (
            <div className="truncate">{meta}</div>
          )}
        </div>
      )}
    </Card>
  );

  if (isInteractive) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {content}
      </button>
    );
  }

  return content;
}

export interface StatCardGridProps {
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  className?: string;
}

export function StatCardGrid({
  children,
  columns = 4,
  className,
}: StatCardGridProps) {
  const colClass =
    columns === 2
      ? "grid-cols-2"
      : columns === 3
        ? "grid-cols-2 lg:grid-cols-3"
        : "grid-cols-2 lg:grid-cols-4";

  return <div className={cn("grid gap-2.5 sm:gap-3.5", colClass, className)}>{children}</div>;
}
