import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Search, SlidersHorizontal, X } from "lucide-react";

export interface PageToolbarProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  /** 1-2 inline filter controls visible directly on desktop/tablet */
  filters?: React.ReactNode;
  /** Secondary or advanced filters tucked into a responsive Filter Sheet */
  advancedFilters?: React.ReactNode;
  filterTitle?: string;
  activeFilterCount?: number;
  onClearFilters?: () => void;
  /** Optional right-aligned control (e.g. grid/list toggle or column menu) */
  rightSlot?: React.ReactNode;
  className?: string;
}

export function PageToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  filters,
  advancedFilters,
  filterTitle = "Filter options",
  activeFilterCount = 0,
  onClearFilters,
  rightSlot,
  className,
}: PageToolbarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const hasSearch = typeof onSearchChange === "function";

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex flex-1 flex-wrap items-center gap-2 min-w-0">
        {hasSearch && (
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="pl-9 pr-8 h-10 bg-card border-border"
              aria-label={searchPlaceholder}
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {filters}

        {advancedFilters && (
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="default"
                className="gap-2 shrink-0"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex items-center justify-center rounded bg-brand-tint/60 text-brand-deep dark:text-primary px-1.5 py-0.5 text-xs font-semibold tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
              <SheetHeader>
                <SheetTitle>{filterTitle}</SheetTitle>
                <SheetDescription>
                  Narrow down results without leaving this screen.
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-5">{advancedFilters}</div>
              {onClearFilters && activeFilterCount > 0 && (
                <div className="mt-6 pt-4 border-t border-border flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      onClearFilters();
                      setSheetOpen(false);
                    }}
                  >
                    Reset filters
                  </Button>
                </div>
              )}
            </SheetContent>
          </Sheet>
        )}
      </div>

      {rightSlot && (
        <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>
      )}
    </div>
  );
}
