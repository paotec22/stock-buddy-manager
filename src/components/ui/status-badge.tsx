import { cn } from "@/lib/utils";
import { CheckCircle2, AlertTriangle, XCircle, Package } from "lucide-react";

export type StockStatus = "in-stock" | "low-stock" | "out-of-stock" | "normal";

interface StatusBadgeProps {
  status: StockStatus;
  quantity?: number;
  showIcon?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "dot";
}

export function StatusBadge({ status, quantity, showIcon = true, size = "md", variant = "default" }: StatusBadgeProps) {
  const sizeClasses = {
    sm: "text-[11px] px-2 py-0.5 tracking-tight",
    md: "text-xs px-2.5 py-0.5 tracking-tight font-medium",
    lg: "text-xs px-3 py-1 font-medium"
  };

  const statusConfig = {
    "in-stock": {
      label: "In Stock",
      icon: CheckCircle2,
      className: "bg-[#3b82f680]/20 text-[#0F172A] border-[#3b82f680] dark:bg-[#3b82f680]/25 dark:text-[#DBEAFE] dark:border-[#3b82f680]"
    },
    "low-stock": {
      label: "Low Stock",
      icon: AlertTriangle,
      className: "bg-[#F5A623] text-[#0F172A] border-[#F5A623] font-semibold"
    },
    "out-of-stock": {
      label: "Out of Stock",
      icon: XCircle,
      className: "bg-destructive/10 text-destructive border-destructive/25 dark:bg-destructive/20 dark:text-rose-200 dark:border-destructive/35"
    },
    "normal": {
      label: "Normal",
      icon: Package,
      className: "bg-muted/70 text-muted-foreground border-border/80"
    }
  };

  const config = statusConfig[status];
  const Icon = config.icon;

  if (variant === "dot") {
    return (
      <span
        className={cn(
          "inline-block h-2 w-2 rounded-full",
          status === "in-stock" && "bg-emerald-500",
          status === "low-stock" && "bg-[#F5A623]",
          status === "out-of-stock" && "bg-destructive",
          status === "normal" && "bg-muted-foreground"
        )}
        title={config.label}
      />
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border font-medium",
        sizeClasses[size],
        config.className
      )}
    >
      {showIcon && <Icon className="h-3 w-3 flex-shrink-0" />}
      <span className="whitespace-nowrap">{config.label}</span>
      {quantity !== undefined && (
        <span className="font-mono tabular-nums font-semibold">({quantity})</span>
      )}
    </span>
  );
}

// Helper function to determine stock status
export function getStockStatus(quantity: number, lowStockThreshold = 10): StockStatus {
  if (quantity === 0) return "out-of-stock";
  if (quantity <= lowStockThreshold) return "low-stock";
  return "in-stock";
}
