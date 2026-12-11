import { NavLink } from "react-router-dom";
import { Package, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

interface InventorySubNavProps {
  activeTab: "inventory" | "accessories";
  className?: string;
}

export function InventorySubNav({ activeTab, className }: InventorySubNavProps) {
  return (
    <div className={cn("inline-flex items-center rounded-lg border border-border bg-card p-1 w-full sm:w-auto", className)}>
      <NavLink
        to="/inventory"
        end
        className={cn(
          "flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors min-h-[40px] sm:min-h-0",
          activeTab === "inventory"
            ? "bg-primary text-primary-foreground font-semibold"
            : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
        )}
      >
        <Package className="h-4 w-4 shrink-0" />
        <span>Main Inventory</span>
      </NavLink>

      <NavLink
        to="/inventory/accessories"
        className={cn(
          "flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors min-h-[40px] sm:min-h-0",
          activeTab === "accessories"
            ? "bg-primary text-primary-foreground font-semibold"
            : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
        )}
      >
        <Wrench className="h-4 w-4 shrink-0" />
        <span>Accessories &amp; Spares</span>
      </NavLink>
    </div>
  );
}
