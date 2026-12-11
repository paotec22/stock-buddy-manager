import { formatCurrency } from "@/utils/formatters";
import { StatCard, StatCardGrid } from "@/components/shared";
import {
  DollarSign,
  PackageCheck,
  Percent,
  Wallet,
} from "lucide-react";
import type { ProfitMetrics } from "@/utils/profitUtils";

interface ProfitExecutiveCardsProps {
  metrics: ProfitMetrics;
  onViewUncosted?: () => void;
}

export function ProfitExecutiveCards({
  metrics,
  onViewUncosted,
}: ProfitExecutiveCardsProps) {
  const isNetProfitable = metrics.netProfit >= 0;
  const isGrossProfitable = metrics.grossProfit >= 0;

  return (
    <StatCardGrid columns={4}>
      <StatCard
        label="Total Sales Revenue"
        value={formatCurrency(metrics.totalRevenue)}
        meta={
          metrics.accountsReceivable > 0
            ? `Cash ${formatCurrency(metrics.cashCollected)} · ₦${(metrics.accountsReceivable / 1000).toFixed(0)}k unpaid`
            : `Cash ${formatCurrency(metrics.cashCollected)} · 100% paid`
        }
        icon={<DollarSign className="h-4 w-4" />}
        tone="brand"
      />

      <StatCard
        label="Cost of Goods (COGS)"
        value={formatCurrency(metrics.totalCogs)}
        meta={
          metrics.uncostedSalesCount > 0
            ? `${metrics.uncostedSalesCount} sales pending cost`
            : "100% costed"
        }
        icon={<PackageCheck className="h-4 w-4" />}
        tone={metrics.uncostedSalesCount > 0 ? "warning" : "neutral"}
        onClick={metrics.uncostedSalesCount > 0 ? onViewUncosted : undefined}
      />

      <StatCard
        label="Gross Profit & Margin"
        value={formatCurrency(metrics.grossProfit)}
        meta={`${metrics.grossMarginPct.toFixed(1)}% margin · Cash ${formatCurrency(metrics.cashGrossProfit)}`}
        icon={<Percent className="h-4 w-4" />}
        tone={isGrossProfitable ? "success" : "destructive"}
      />

      <StatCard
        label="Net Operating Profit"
        value={formatCurrency(metrics.netProfit)}
        meta={`${metrics.netMarginPct.toFixed(1)}% net · Expenses ${formatCurrency(metrics.totalExpenses)}`}
        icon={<Wallet className="h-4 w-4" />}
        tone={isNetProfitable ? "success" : "destructive"}
      />
    </StatCardGrid>
  );
}
