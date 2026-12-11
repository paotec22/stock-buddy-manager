import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/utils/formatters";
import { fetchAllPaginatedRows } from "@/utils/supabasePagination";
import { StatCard, StatCardGrid } from "@/components/shared";
import {
  TrendingUp,
  TrendingDown,
  Wrench,
  Eye,
  EyeOff,
  ShoppingBag,
} from "lucide-react";

interface ReportsOverviewKpisProps {
  dateFrom?: Date;
  dateTo?: Date;
}

export function ReportsOverviewKpis({ dateFrom, dateTo }: ReportsOverviewKpisProps) {
  const [showValues, setShowValues] = useState(true);

  const { data: expensesData } = useQuery({
    queryKey: ['kpi-expenses', dateFrom, dateTo],
    queryFn: async () => {
      const data = await fetchAllPaginatedRows<any>((from, to) => {
        let query = supabase
          .from('expenses')
          .select('id, amount, expense_date')
          .order('id', { ascending: true })
          .range(from, to);
        if (dateFrom) query = query.gte('expense_date', dateFrom.toISOString());
        if (dateTo) {
          const end = new Date(dateTo);
          end.setHours(23, 59, 59, 999);
          query = query.lte('expense_date', end.toISOString());
        }
        return query;
      });
      const total = data.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      return { total, count: data.length };
    },
  });

  const { data: installationsData } = useQuery({
    queryKey: ['kpi-installations', dateFrom, dateTo],
    queryFn: async () => {
      const data = await fetchAllPaginatedRows<any>((from, to) => {
        let query = supabase
          .from('installations')
          .select('id, amount, installation_date')
          .order('id', { ascending: true })
          .range(from, to);
        if (dateFrom) query = query.gte('installation_date', dateFrom.toISOString());
        if (dateTo) {
          const end = new Date(dateTo);
          end.setHours(23, 59, 59, 999);
          query = query.lte('installation_date', end.toISOString());
        }
        return query;
      });
      const total = data.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      return { total, count: data.length };
    },
  });

  const { data: salesData } = useQuery({
    queryKey: ['kpi-sales', dateFrom, dateTo],
    queryFn: async () => {
      const data = await fetchAllPaginatedRows<any>((from, to) => {
        let query = supabase
          .from('sales')
          .select('id, total_amount, sale_date')
          .order('id', { ascending: true })
          .range(from, to);
        if (dateFrom) query = query.gte('sale_date', dateFrom.toISOString());
        if (dateTo) {
          const end = new Date(dateTo);
          end.setHours(23, 59, 59, 999);
          query = query.lte('sale_date', end.toISOString());
        }
        return query;
      });
      const total = data.reduce((sum, item) => sum + (Number(item.total_amount) || 0), 0);
      return { total, count: data.length };
    },
  });

  const totalSales = salesData?.total || 0;
  const salesCount = salesData?.count || 0;
  const totalExpenses = expensesData?.total || 0;
  const expensesCount = expensesData?.count || 0;
  const totalInstallations = installationsData?.total || 0;
  const installationsCount = installationsData?.count || 0;
  const netCashFlow = totalSales + totalInstallations - totalExpenses;

  const mask = "••••••••";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Financial Highlights
          </span>
          {(dateFrom || dateTo) && (
            <span className="inline-flex items-center rounded bg-brand-tint/45 px-2 py-0.5 text-xs font-medium text-brand-deep dark:text-primary">
              Filtered Period
            </span>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowValues(!showValues)}
          className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground ml-auto"
          title={showValues ? "Hide figures" : "Show figures"}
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
          label="Gross Sales"
          value={showValues ? formatCurrency(totalSales) : mask}
          meta={`${salesCount} ${salesCount === 1 ? "sale" : "sales recorded"}`}
          icon={<ShoppingBag className="h-4 w-4" />}
          tone="brand"
        />
        <StatCard
          label="Total Expenses"
          value={showValues ? formatCurrency(totalExpenses) : mask}
          meta={`${expensesCount} ${expensesCount === 1 ? "expense" : "expenses logged"}`}
          icon={<TrendingDown className="h-4 w-4" />}
          tone="destructive"
        />
        <StatCard
          label="Installations"
          value={showValues ? formatCurrency(totalInstallations) : mask}
          meta={`${installationsCount} ${installationsCount === 1 ? "job" : "jobs completed"}`}
          icon={<Wrench className="h-4 w-4" />}
          tone="neutral"
        />
        <StatCard
          label="Net Operating Balance"
          value={showValues ? formatCurrency(netCashFlow) : mask}
          meta={netCashFlow >= 0 ? "Surplus balance" : "Deficit balance"}
          icon={<TrendingUp className="h-4 w-4" />}
          tone={netCashFlow >= 0 ? "success" : "destructive"}
        />
      </StatCardGrid>
    </div>
  );
}
