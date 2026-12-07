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
      style: "bg-[#3b82f680]/20 text-[#0F172A] border-[#3b82f680] dark:bg-[#3b82f680]/25 dark:text-[#DBEAFE] dark:border-[#3b82f680] font-semibold",
    },
    part_paid: {
      label: "Part Paid",
      icon: Clock,
      style: "bg-[#F5A623] text-[#0F172A] border-[#F5A623] font-semibold",
    },
    unpaid: {
      label: "Unpaid / Delayed",
      icon: AlertCircle,
      style: "bg-destructive/10 text-destructive border-destructive/30 dark:bg-destructive/20 dark:text-rose-200 dark:border-destructive/40 font-semibold",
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
