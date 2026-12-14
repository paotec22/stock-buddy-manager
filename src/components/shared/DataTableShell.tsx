import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Columns3 } from "lucide-react";

export interface DataTableColumnDef {
  id: string;
  label: string;
  defaultVisible?: boolean;
  /** Essential columns cannot be hidden */
  locked?: boolean;
}

export function useColumnVisibility(
  storageKey: string,
  columns: DataTableColumnDef[]
) {
  const [visibleMap, setVisibleMap] = useState<Record<string, boolean>>(() => {
    const defaults: Record<string, boolean> = {};
    for (const col of columns) {
      defaults[col.id] = col.defaultVisible !== false;
    }

    if (typeof window === "undefined") return defaults;

    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, boolean>;
        for (const col of columns) {
          if (col.locked) {
            defaults[col.id] = true;
          } else if (typeof parsed[col.id] === "boolean") {
            defaults[col.id] = parsed[col.id];
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });

  const toggleColumn = (id: string) => {
    setVisibleMap((prev) => {
      const col = columns.find((c) => c.id === id);
      if (col?.locked) return prev;
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetColumns = () => {
    const defaults: Record<string, boolean> = {};
    for (const col of columns) {
      defaults[col.id] = col.defaultVisible !== false;
    }
    setVisibleMap(defaults);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  return { visibleMap, toggleColumn, resetColumns };
}

export interface DataTableShellProps {
  title?: string;
  summary?: React.ReactNode;
  columns?: DataTableColumnDef[];
  visibleColumns?: Record<string, boolean>;
  onToggleColumn?: (id: string) => void;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function DataTableShell({
  title,
  summary,
  columns,
  visibleColumns,
  onToggleColumn,
  headerRight,
  footer,
  children,
  className,
}: DataTableShellProps) {
  const hasColumnToggle =
    Array.isArray(columns) &&
    columns.length > 0 &&
    visibleColumns &&
    typeof onToggleColumn === "function";

  const showTopBar = Boolean(title || summary || hasColumnToggle || headerRight);

  return (
    <Card className={cn("overflow-hidden", className)}>
      {showTopBar && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-3.5 py-2.5 sm:px-4">
          <div className="flex items-baseline gap-2.5 min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-foreground truncate">
                {title}
              </h2>
            )}
            {summary && (
              <span className="text-xs text-muted-foreground tabular-nums truncate">
                {summary}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerRight}
            {hasColumnToggle && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                  >
                    <Columns3 className="h-3.5 w-3.5" />
                    <span>Columns</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                    Visible columns
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {columns.map((col) => (
                    <DropdownMenuCheckboxItem
                      key={col.id}
                      checked={col.locked ? true : Boolean(visibleColumns[col.id])}
                      disabled={col.locked}
                      onCheckedChange={() => onToggleColumn(col.id)}
                      className="cursor-pointer"
                    >
                      {col.label}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-10 [&_thead_th]:bg-secondary/90 [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:text-muted-foreground">
        {children}
      </div>

      {footer && (
        <div className="border-t border-border px-3.5 py-2.5 sm:px-4">{footer}</div>
      )}
    </Card>
  );
}
