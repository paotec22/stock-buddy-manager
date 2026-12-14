import React from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { MoreHorizontal } from "lucide-react";

export interface PageAction {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  variant?: "default" | "outline" | "secondary" | "destructive" | "ghost";
  destructive?: boolean;
  separatorBefore?: boolean;
  hidden?: boolean;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  /** Quiet unboxed metadata line or subtle count shown next to or under the title */
  meta?: React.ReactNode;
  /** Single primary CTA placed on the right */
  primaryAction?: PageAction;
  /** Secondary actions tucked into a single "More" menu button */
  secondaryActions?: PageAction[];
  /** Optional compact inline control (e.g. date range or branch selector) */
  extraActions?: React.ReactNode;
  /** Optional integrated sub-navigation / tabs strip below the header row */
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  meta,
  primaryAction,
  secondaryActions = [],
  extraActions,
  children,
  className,
}: PageHeaderProps) {
  const visibleSecondary = secondaryActions.filter((a) => !a.hidden);

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {meta && (
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {meta}
              </span>
            )}
          </div>
          {description && (
            <p className="text-sm text-muted-foreground max-w-2xl">
              {description}
            </p>
          )}
        </div>

        {(extraActions || primaryAction || visibleSecondary.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {extraActions}

            {visibleSecondary.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    className="gap-2"
                    aria-label="More actions"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                    <span>More</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {visibleSecondary.map((action, index) => (
                    <React.Fragment key={action.label}>
                      {action.separatorBefore && index > 0 && (
                        <DropdownMenuSeparator />
                      )}
                      <DropdownMenuItem
                        onClick={action.onClick}
                        disabled={action.disabled || action.loading}
                        className={cn(
                          "gap-2 cursor-pointer py-2.5",
                          action.destructive &&
                            "text-destructive focus:text-destructive"
                        )}
                      >
                        {action.icon && (
                          <span className="shrink-0 opacity-80">{action.icon}</span>
                        )}
                        <span>{action.label}</span>
                      </DropdownMenuItem>
                    </React.Fragment>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {primaryAction && !primaryAction.hidden && (
              <Button
                type="button"
                variant={primaryAction.variant ?? "default"}
                onClick={primaryAction.onClick}
                disabled={primaryAction.disabled || primaryAction.loading}
                className="gap-2 whitespace-nowrap shrink-0"
              >
                {primaryAction.icon}
                <span>{primaryAction.label}</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {children}
    </div>
  );
}
