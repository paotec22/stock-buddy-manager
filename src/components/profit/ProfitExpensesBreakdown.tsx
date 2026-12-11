import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/utils/formatters";
import { Receipt } from "lucide-react";
import type { ProfitExpenseCategory } from "@/utils/profitUtils";

interface ProfitExpensesBreakdownProps {
  totalExpenses: number;
  breakdown: ProfitExpenseCategory[];
}

export function ProfitExpensesBreakdown({
  totalExpenses,
  breakdown,
}: ProfitExpensesBreakdownProps) {
  if (totalExpenses === 0 || breakdown.length === 0) {
    return (
      <Card className="border-border bg-card p-6 text-center text-xs text-muted-foreground">
        No operating expenses recorded for this period and location.
      </Card>
    );
  }

  return (
    <Card className="border-border bg-card overflow-hidden">
      <CardHeader className="pb-3 pt-5 px-5">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Receipt className="h-4 w-4 text-brand-deep dark:text-primary" />
            Operating Expenses
          </CardTitle>
          <span className="text-xs font-bold text-foreground tabular-nums">
            {formatCurrency(totalExpenses)}
          </span>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          Deducted from gross profit to calculate net profit
        </p>
      </CardHeader>

      <CardContent className="px-5 pb-5 space-y-3">
        <div className="space-y-3">
          {breakdown.map((item) => (
            <div key={item.category} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{item.category}</span>
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="font-semibold text-foreground">
                    {formatCurrency(item.amount)}
                  </span>
                  <span className="text-muted-foreground w-10 text-right">
                    {item.percentage.toFixed(0)}%
                  </span>
                </div>
              </div>
              <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(2, item.percentage))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
