import { useState } from "react";
import { Eye, EyeOff, TrendingUp, Receipt, Package, AlertCircle } from "lucide-react";
import { StatCard, StatCardGrid } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Sale } from "./types";
import { formatCurrency } from "@/utils/formatters";

interface SalesExecutiveCardsProps {
  sales: Sale[];
  totalSalesCount: number;
  hasActiveFilters: boolean;
}

export function SalesExecutiveCards({
  sales,
  totalSalesCount,
  hasActiveFilters,
}: SalesExecutiveCardsProps) {
  const [showValues, setShowValues] = useState(true);

  // Compute metrics from current sales view
  const totalRevenue = sales.reduce((acc, s) => acc + (s.total_amount || 0), 0);
  const totalQuantity = sales.reduce((acc, s) => acc + (s.quantity || 0), 0);

  const totalPaid = sales.reduce((acc, s) => {
    if (s.payment_status === "paid") {
      return acc + (s.total_amount || 0);
    }
    return acc + (s.amount_paid || 0);
  }, 0);

  const totalOutstanding = Math.max(0, totalRevenue - totalPaid);
  const unpaidCount = sales.filter(
    (s) => s.payment_status === "unpaid" || s.payment_status === "part_paid"
  ).length;
  const averageOrderValue = sales.length > 0 ? totalRevenue / sales.length : 0;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {hasActiveFilters ? "Filtered Overview" : "Sales Overview"}
          </span>
          {hasActiveFilters && (
            <span className="inline-flex items-center rounded-md bg-brand-tint/35 px-2 py-0.5 text-[11px] font-semibold text-brand-deep dark:text-primary font-mono tabular-nums">
              {sales.length} of {totalSalesCount}
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowValues(!showValues)}
          className="h-8 min-h-0 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1.5"
          title={showValues ? "Hide sensitive numbers" : "Show sensitive numbers"}
        >
          {showValues ? (
            <>
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span>Hide Figures</span>
            </>
          ) : (
            <>
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
              <span>Show Figures</span>
            </>
          )}
        </Button>
      </div>

      <StatCardGrid columns={4}>
        <StatCard
          label="Gross Revenue"
          value={showValues ? formatCurrency(totalRevenue) : "••••••••"}
          meta={`${sales.length.toLocaleString()} ${sales.length === 1 ? "order" : "orders"}`}
          icon={<TrendingUp className="h-4 w-4" />}
          tone="brand"
        />

        <StatCard
          label="Units Sold"
          value={showValues ? totalQuantity.toLocaleString() : "••••"}
          meta="Total physical items"
          icon={<Package className="h-4 w-4" />}
          tone="neutral"
        />

        <StatCard
          label="Receivables"
          value={showValues ? formatCurrency(totalOutstanding) : "••••••••"}
          meta={
            unpaidCount > 0
              ? `${unpaidCount} open · Settled ${showValues ? formatCurrency(totalPaid) : "••••"}`
              : "All balances settled"
          }
          icon={<AlertCircle className="h-4 w-4" />}
          tone={totalOutstanding > 0 ? "warning" : "success"}
        />

        <StatCard
          label="Average Ticket"
          value={showValues ? formatCurrency(averageOrderValue) : "••••••••"}
          meta="Revenue per order"
          icon={<Receipt className="h-4 w-4" />}
          tone="neutral"
        />
      </StatCardGrid>
    </div>
  );
}
