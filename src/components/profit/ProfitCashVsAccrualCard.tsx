import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/utils/formatters";
import { Badge } from "@/components/ui/badge";
import { FileText, Coins, AlertCircle, PiggyBank } from "lucide-react";
import type { ProfitMetrics } from "@/utils/profitUtils";

interface ProfitCashVsAccrualCardProps {
  metrics: ProfitMetrics;
}

export function ProfitCashVsAccrualCard({ metrics }: ProfitCashVsAccrualCardProps) {
  return (
    <Card className="border-border bg-card overflow-hidden">
      <CardHeader className="pb-3 pt-5 px-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Coins className="h-4 w-4 text-brand-deep dark:text-primary" />
              Cash Flow vs. Booked Profit
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Compares invoiced sales profit with cash actually collected
            </p>
          </div>
          <Badge variant="outline" className="text-xs font-medium self-start sm:self-auto tabular-nums">
            {metrics.collectionRatePct.toFixed(0)}% Collected
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="px-5 pb-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-secondary/40 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-brand-deep dark:text-primary" />
                Booked Profit
              </span>
              <span className="text-xs text-muted-foreground">Invoiced</span>
            </div>
            <div className="text-xl font-bold text-foreground tabular-nums">
              {formatCurrency(metrics.grossProfit)}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Invoiced revenue ({formatCurrency(metrics.totalRevenue)}) minus cost ({formatCurrency(metrics.totalCogs)}).
            </p>
          </div>

          <div className="rounded-xl border border-border bg-secondary/40 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <PiggyBank className="h-3.5 w-3.5 text-success" />
                Cash Realized
              </span>
              <span className="text-xs text-success font-medium">Bank</span>
            </div>
            <div className="text-xl font-bold text-success tabular-nums">
              {formatCurrency(metrics.cashGrossProfit)}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Gross profit from cash collected ({formatCurrency(metrics.cashCollected)}).
            </p>
          </div>

          <div className="rounded-xl border border-border bg-secondary/40 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 text-foreground" />
                Receivables
              </span>
              {metrics.accountsReceivable > 0 ? (
                <span className="inline-flex items-center rounded bg-[#F5A623] px-1.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                  Uncollected
                </span>
              ) : (
                <span className="text-xs text-success font-medium">Settled</span>
              )}
            </div>
            <div className="text-xl font-bold text-foreground tabular-nums">
              {formatCurrency(metrics.accountsReceivable)}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Outstanding customer balances awaiting collection.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
