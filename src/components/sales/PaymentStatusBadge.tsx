import { PaymentStatus } from "./types";
import { CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  className?: string;
}

export function PaymentStatusBadge({ status, className }: PaymentStatusBadgeProps) {
  const config = {
    paid: {
      label: "Fully Paid",
      icon: CheckCircle2,
      style: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25 font-semibold",
    },
    part_paid: {
      label: "Part Paid",
      icon: Clock,
      style: "bg-amber-500/15 text-amber-800 border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30 font-semibold",
    },
    unpaid: {
      label: "Unpaid / Delayed",
      icon: AlertCircle,
      style: "bg-destructive/10 text-destructive border-destructive/25 dark:bg-destructive/15 dark:text-rose-300 dark:border-destructive/30 font-semibold",
    },
  };

  const c = config[status] || config.paid;
  const Icon = c.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs border tabular-nums whitespace-nowrap transition-colors shadow-2xs",
        c.style,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{c.label}</span>
    </span>
  );
}
