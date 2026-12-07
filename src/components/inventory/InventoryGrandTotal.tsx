import { Card, CardContent } from "@/components/ui/card";
import { InventoryItem } from "@/utils/inventoryUtils";
import { formatCurrency } from "@/utils/formatters";
import { StatusBadge, getStockStatus, StockStatus } from "@/components/ui/status-badge";
import { Package, TrendingUp, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { useState } from "react";

interface InventoryGrandTotalProps {
  items: InventoryItem[];
  selectedLocation: string;
  onStatusClick?: (status: StockStatus) => void;
  selectedStatus?: StockStatus | null;
}

export function InventoryGrandTotal({ items, selectedLocation, onStatusClick, selectedStatus }: InventoryGrandTotalProps) {
  const [showValue, setShowValue] = useState(false);
  const calculateGrandTotal = () => {
    return items.reduce((sum, item) => {
      const itemTotal = item.Price * item.Quantity;
      return sum + itemTotal;
    }, 0);
  };

  const calculateStatusCounts = () => {
    const counts = {
      inStock: 0,
      lowStock: 0,
      outOfStock: 0
    };

    items.forEach(item => {
      const status = getStockStatus(item.Quantity || 0);
      if (status === "in-stock") counts.inStock++;
      else if (status === "low-stock") counts.lowStock++;
      else if (status === "out-of-stock") counts.outOfStock++;
    });

    return counts;
  };

  if (items.length === 0) return null;

  const statusCounts = calculateStatusCounts();
  const totalItems = items.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Primary Stat Card: Total Value (dominates visually, spans 2 cols on lg) */}
      <div className="lg:col-span-2 rounded-xl border border-border/80 bg-card p-4 sm:p-6 shadow-[0_1px_3px_0_rgb(0_0_0/0.04)] transition-all duration-200">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Inventory Value
              </span>
              <button
                type="button"
                onClick={() => setShowValue(!showValue)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border/70 hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors text-xs font-medium cursor-pointer touch-manipulation min-h-[28px]"
                aria-label={showValue ? "Hide total value" : "Unhide total value"}
                title={showValue ? "Hide total value" : "Unhide total value"}
              >
                {showValue ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span className="text-[11px]">Hide</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5 text-primary" />
                    <span className="text-[11px] text-foreground font-semibold">Unhide</span>
                  </>
                )}
              </button>
            </div>
            <div className="flex items-baseline gap-2">
              <h2
                onClick={() => !showValue && setShowValue(true)}
                className={`text-2xl sm:text-4xl font-extrabold font-mono tracking-tight text-foreground tabular-nums select-none ${
                  !showValue ? "cursor-pointer hover:opacity-85 transition-opacity" : ""
                }`}
                title={!showValue ? "Click to unhide total valuation" : undefined}
              >
                {showValue ? (
                  formatCurrency(calculateGrandTotal())
                ) : (
                  <span className="text-muted-foreground/60 tracking-widest text-xl sm:text-3xl">
                    ••••••••••••
                  </span>
                )}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 font-medium text-foreground">
                Location: {selectedLocation}
              </span>
              <span>•</span>
              <span className="font-mono tabular-nums font-semibold text-foreground">{totalItems}</span> total active SKUs
            </div>
          </div>

          <div className="hidden sm:flex flex-col items-end justify-between self-stretch">
            <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <TrendingUp className="h-5 w-5" />
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">Live Valuation</span>
          </div>
        </div>
      </div>

      {/* Secondary Card: Stock Health Breakdown */}
      <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 shadow-[0_1px_3px_0_rgb(0_0_0/0.04)]">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Stock Health Status
            </span>
            {selectedStatus && (
              <button
                onClick={() => onStatusClick?.(selectedStatus)}
                className="text-xs text-primary hover:underline font-medium touch-manipulation"
              >
                Reset filter
              </button>
            )}
          </div>
          
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => onStatusClick?.("in-stock")}
              className={`flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-lg border transition-all cursor-pointer touch-manipulation ${
                selectedStatus === "in-stock"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-foreground ring-1 ring-emerald-500/25"
                  : "border-border/80 bg-muted/30 hover:bg-muted/60"
              }`}
            >
              <span className="text-[11px] font-medium text-muted-foreground mb-0.5 sm:mb-1">In Stock</span>
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-success">
                {statusCounts.inStock}
              </span>
            </button>
            <button
              onClick={() => onStatusClick?.("low-stock")}
              className={`flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-lg border transition-all cursor-pointer touch-manipulation ${
                selectedStatus === "low-stock"
                  ? "border-amber-500/40 bg-amber-500/15 text-foreground ring-1 ring-amber-500/25"
                  : "border-border/80 bg-muted/30 hover:bg-muted/60"
              }`}
            >
              <span className={`text-[11px] font-medium mb-0.5 sm:mb-1 ${selectedStatus === "low-stock" ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground"}`}>Low Stock</span>
              <span className={`text-lg sm:text-xl font-bold font-mono tabular-nums ${selectedStatus === "low-stock" ? "text-amber-800 dark:text-amber-300" : "text-foreground"}`}>
                {statusCounts.lowStock}
              </span>
            </button>
            <button
              onClick={() => onStatusClick?.("out-of-stock")}
              className={`flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-lg border transition-all cursor-pointer touch-manipulation ${
                selectedStatus === "out-of-stock"
                  ? "border-destructive/50 bg-destructive/10 text-foreground ring-1 ring-destructive/40"
                  : "border-border/80 bg-muted/30 hover:bg-muted/60"
              }`}
            >
              <span className="text-[11px] font-medium text-muted-foreground mb-0.5 sm:mb-1">Out</span>
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-destructive">
                {statusCounts.outOfStock}
              </span>
            </button>
          </div>

          {statusCounts.lowStock > 0 ? (
            <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 border border-amber-500/25 rounded-lg text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <p className="text-xs font-medium">
                {statusCounts.lowStock} item{statusCounts.lowStock > 1 ? 's' : ''} below threshold
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground text-center py-1">
              All active inventory levels healthy
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
