"use client";

import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface FABAction {
  label: string;
  icon: React.ElementType;
  onClick: () => void;
  shortcut?: string;
}

export interface MobileFABProps {
  primaryAction: FABAction;
  /** Kept optional for caller backwards compatibility; secondary actions now live in each page's "More" menu */
  secondaryActions?: FABAction[];
  position?: "bottom-right" | "bottom-left" | "center";
  tourId?: string;
}

export function MobileFAB({
  primaryAction,
  position = "bottom-right",
  tourId,
}: MobileFABProps) {
  const [isMobile, setIsMobile] = useState(false);
  const primaryActionRef = useRef(primaryAction);
  primaryActionRef.current = primaryAction;

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Keyboard shortcut: Ctrl/Cmd + Shift + N triggers primary action
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "N") {
        e.preventDefault();
        primaryActionRef.current?.onClick();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (!isMobile) return null;

  const positionClasses = {
    "bottom-right":
      "fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] right-4 md:hidden z-40",
    "bottom-left":
      "fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-4 md:hidden z-40",
    center:
      "fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 md:hidden z-40",
  };

  return (
    <div className={positionClasses[position]}>
      <Button
        type="button"
        onClick={primaryAction.onClick}
        variant="default"
        size="default"
        className={cn(
          "h-12 w-12 rounded-full border border-brand-deep/20 shadow-sm",
          "transition-transform duration-150 active:scale-95",
          "bg-primary hover:bg-brand-deep text-primary-foreground"
        )}
        aria-label={primaryAction.label}
        data-tour={tourId}
      >
        <primaryAction.icon className="h-5 w-5" />
      </Button>
    </div>
  );
}