import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/utils/formatters";
import { AlertTriangle, ArrowRight, ShieldCheck } from "lucide-react";
import type { ProfitMetrics } from "@/utils/profitUtils";

interface ProfitCostAlertBannerProps {
  metrics: ProfitMetrics;
  onReviewUncosted: () => void;
}

export function ProfitCostAlertBanner({
  metrics,
  onReviewUncosted,
}: ProfitCostAlertBannerProps) {
  if (metrics.uncostedSalesCount === 0) {
    return (
      <div className="rounded-xl border border-success/25 bg-success/5 px-4 py-2.5 flex items-center gap-2 text-xs text-success dark:text-emerald-300">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span>
          <strong>100% Cost Audit Complete:</strong> Every recorded sale in this period has a verified unit cost.
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#F5A623]/60 bg-card p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#F5A623] text-[#0F172A] flex items-center justify-center shrink-0">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-semibold text-foreground flex flex-wrap items-center gap-2">
              <span>{metrics.uncostedSalesCount} sales missing purchase cost</span>
              <span className="inline-flex items-center rounded bg-[#F5A623] px-2 py-0.5 text-xs font-semibold text-[#0F172A] tabular-nums">
                {formatCurrency(metrics.uncostedRevenue)} uncosted
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
              These items are isolated so your verified margins remain accurate. Set unit purchase costs below to include them in profit totals.
            </p>
          </div>
        </div>

        <Button
          size="sm"
          onClick={onReviewUncosted}
          className="bg-[#F5A623] hover:bg-[#F5A623]/90 text-[#0F172A] font-semibold text-xs shrink-0 self-start sm:self-center"
        >
          Review &amp; Set Costs
          <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
        </Button>
      </div>
    </div>
  );
}
