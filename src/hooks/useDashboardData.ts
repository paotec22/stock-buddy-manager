import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { 
  startOfDay, 
  endOfDay, 
  subDays, 
  format, 
  isWithinInterval, 
  startOfMonth, 
  endOfMonth, 
  subMonths 
} from "date-fns";
import { getItemCostCache } from "@/utils/profitUtils";
import {
  isSystemSentinelInventoryItem,
  resolveSaleItemDisplay,
} from "@/utils/salesItemResolver";
import { safeParseDate } from "@/utils/dateParsing";
import { fetchAllPaginatedRows } from "@/utils/supabasePagination";
import { isMissingRpcError } from "@/utils/supabaseRpc";

export type DashboardTimeRange = 'today' | '7d' | '30d' | 'month' | 'all';

export interface DashboardMetricsFilter {
  timeRange: DashboardTimeRange;
  location: string;
}

export interface RecentSaleItem {
  id: number;
  itemName: string;
  quantity: number;
  totalAmount: number;
  paymentStatus: string;
  saleDate: string;
  location?: string;
  notes?: string | null;
}

export interface RecentInvoiceItem {
  id: number;
  invoiceNumber: string;
  customerName: string;
  totalAmount: number;
  invoiceDate: string;
  dueDate?: string | null;
}

export interface LowStockItem {
  id: number;
  description: string;
  quantity: number;
  price: number;
  location: string;
  unitsSold30d?: number;
  runwayDays?: number | null;
  recommendedReorder?: number;
}

export interface ChartDataPoint {
  date: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface PaymentStatusBreakdown {
  status: string;
  count: number;
  amount: number;
}

export interface DashboardData {
  totalRevenue: number;
  previousRevenue: number;
  revenueGrowthPct: number | null;
  totalSalesCount: number;
  totalUnitsSold: number;
  averageOrderValue: number;
  
  netProfit: number;
  grossProfit: number;
  profitMarginPct: number;
  
  totalExpenses: number;
  
  inventoryValuation: number;
  totalStockUnits: number;
  totalSkus: number;
  lowStockItems: LowStockItem[];
  outOfStockCount: number;
  availableLocations: string[];
  
  totalInvoicesCount: number;
  totalInvoicedAmount: number;
  recentInvoices: RecentInvoiceItem[];
  
  recentSales: RecentSaleItem[];
  pendingInstallationsCount: number;
  
  paymentBreakdown: PaymentStatusBreakdown[];
  chartData: ChartDataPoint[];

  stockRunwaySummary: {
    criticalCount: number;
    warningCount: number;
    healthyCount: number;
  };
  queryDurationMs?: number;
}

export function normalizeDashboardSummaryPayload(
  raw: Record<string, any>,
  queryDurationMs: number
): DashboardData {
  const lowStockItems: LowStockItem[] = Array.isArray(raw.lowStockItems)
    ? raw.lowStockItems.map((item: any) => ({
        id: Number(item.id),
        description: String(item.description ?? "Unnamed product"),
        quantity: Number(item.quantity) || 0,
        price: Number(item.price) || 0,
        location: String(item.location ?? "Default"),
        unitsSold30d: item.unitsSold30d !== undefined ? Number(item.unitsSold30d) || 0 : undefined,
        runwayDays:
          item.runwayDays === null || item.runwayDays === undefined
            ? null
            : Number(item.runwayDays),
        recommendedReorder:
          item.recommendedReorder !== undefined
            ? Number(item.recommendedReorder) || 0
            : undefined,
      }))
    : [];

  const recentInvoices: RecentInvoiceItem[] = Array.isArray(raw.recentInvoices)
    ? raw.recentInvoices.map((inv: any) => ({
        id: Number(inv.id),
        invoiceNumber: String(inv.invoiceNumber ?? `INV-${inv.id}`),
        customerName: String(inv.customerName ?? "Guest Customer"),
        totalAmount: Number(inv.totalAmount) || 0,
        invoiceDate: String(inv.invoiceDate ?? ""),
        dueDate: inv.dueDate ?? null,
      }))
    : [];

  const recentSales: RecentSaleItem[] = Array.isArray(raw.recentSales)
    ? raw.recentSales.map((s: any) => ({
        id: Number(s.id),
        itemName: String(s.itemName ?? "Unspecified item"),
        quantity: Number(s.quantity) || 1,
        totalAmount: Number(s.totalAmount) || 0,
        paymentStatus: String(s.paymentStatus ?? "Paid"),
        saleDate: String(s.saleDate ?? ""),
        location: s.location ? String(s.location) : undefined,
        notes: s.notes ?? null,
      }))
    : [];

  const paymentBreakdown: PaymentStatusBreakdown[] = Array.isArray(raw.paymentBreakdown)
    ? raw.paymentBreakdown.map((p: any) => ({
        status: String(p.status ?? "Paid"),
        count: Number(p.count) || 0,
        amount: Number(p.amount) || 0,
      }))
    : [];

  const chartData: ChartDataPoint[] = Array.isArray(raw.chartData)
    ? raw.chartData.map((pt: any) => ({
        date: String(pt.date ?? ""),
        revenue: Number(pt.revenue) || 0,
        expenses: Number(pt.expenses) || 0,
        profit: Number(pt.profit) || 0,
      }))
    : [];

  const runway = raw.stockRunwaySummary ?? {};

  return {
    totalRevenue: Number(raw.totalRevenue) || 0,
    previousRevenue: Number(raw.previousRevenue) || 0,
    revenueGrowthPct:
      raw.revenueGrowthPct === null || raw.revenueGrowthPct === undefined
        ? null
        : Number(raw.revenueGrowthPct),
    totalSalesCount: Number(raw.totalSalesCount) || 0,
    totalUnitsSold: Number(raw.totalUnitsSold) || 0,
    averageOrderValue: Number(raw.averageOrderValue) || 0,
    netProfit: Number(raw.netProfit) || 0,
    grossProfit: Number(raw.grossProfit) || 0,
    profitMarginPct: Number(raw.profitMarginPct) || 0,
    totalExpenses: Number(raw.totalExpenses) || 0,
    inventoryValuation: Number(raw.inventoryValuation) || 0,
    totalStockUnits: Number(raw.totalStockUnits) || 0,
    totalSkus: Number(raw.totalSkus) || 0,
    lowStockItems,
    outOfStockCount: Number(raw.outOfStockCount) || 0,
    availableLocations: Array.isArray(raw.availableLocations)
      ? raw.availableLocations.map((loc: any) => String(loc))
      : [],
    totalInvoicesCount: Number(raw.totalInvoicesCount) || 0,
    totalInvoicedAmount: Number(raw.totalInvoicedAmount) || 0,
    recentInvoices,
    recentSales,
    pendingInstallationsCount: Number(raw.pendingInstallationsCount) || 0,
    paymentBreakdown,
    chartData,
    stockRunwaySummary: {
      criticalCount: Number(runway.criticalCount) || 0,
      warningCount: Number(runway.warningCount) || 0,
      healthyCount: Number(runway.healthyCount) || 0,
    },
    queryDurationMs,
  };
}

export const useDashboardData = (filters: DashboardMetricsFilter = { timeRange: '30d', location: 'all' }) => {
  const { session } = useAuth();
  const { timeRange, location } = filters;

  return useQuery<DashboardData>({
    queryKey: ['dashboard-metrics', timeRange, location],
    queryFn: async () => {
      const now = new Date();
      let startDate: Date;
      let endDate: Date = endOfDay(now);
      let prevStartDate: Date;
      let prevEndDate: Date;

      if (timeRange === 'today') {
        startDate = startOfDay(now);
        prevStartDate = startOfDay(subDays(now, 1));
        prevEndDate = endOfDay(subDays(now, 1));
      } else if (timeRange === '7d') {
        startDate = startOfDay(subDays(now, 6));
        prevStartDate = startOfDay(subDays(now, 13));
        prevEndDate = endOfDay(subDays(now, 7));
      } else if (timeRange === 'month') {
        startDate = startOfMonth(now);
        endDate = endOfMonth(now);
        prevStartDate = startOfMonth(subMonths(now, 1));
        prevEndDate = endOfMonth(subMonths(now, 1));
      } else if (timeRange === 'all') {
        startDate = new Date(2020, 0, 1);
        prevStartDate = new Date(2019, 0, 1);
        prevEndDate = new Date(2019, 11, 31);
      } else {
        // default: 30d
        startDate = startOfDay(subDays(now, 29));
        prevStartDate = startOfDay(subDays(now, 59));
        prevEndDate = endOfDay(subDays(now, 30));
      }

      const startTime = performance.now();
      const costCache = getItemCostCache();
      const thirtyDaysAgo = subDays(now, 30);

      // Primary path: single server-side Postgres aggregation RPC (avoids downloading thousands of rows)
      const browserTimezone =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
          : "UTC";

      const { data: rpcSummary, error: rpcError } = await (supabase.rpc as any)(
        "get_dashboard_summary",
        {
          p_time_range: timeRange,
          p_location: location,
          p_start_at: startDate.toISOString(),
          p_end_at: endDate.toISOString(),
          p_prev_start_at: prevStartDate.toISOString(),
          p_prev_end_at: prevEndDate.toISOString(),
          p_timezone: browserTimezone,
          p_cost_overrides: costCache,
        }
      );

      if (!rpcError && rpcSummary && typeof rpcSummary === "object") {
        return normalizeDashboardSummaryPayload(
          rpcSummary as Record<string, any>,
          Math.round(performance.now() - startTime)
        );
      }

      if (rpcError && !isMissingRpcError(rpcError)) {
        throw rpcError;
      }

      // Graceful fallback before supabase/migrations/20261223235000_summary_and_purchase_rpcs.sql is run:
      // Determine minimum date needed on the server when not viewing 'all' time:
      // Covers active range, previous comparison period, AND 30-day stock velocity window.
      const earliestNeededDate =
        prevStartDate.getTime() < thirtyDaysAgo.getTime() ? prevStartDate : thirtyDaysAgo;

      const fetchDashboardSales = () =>
        fetchAllPaginatedRows<any>((from, to) => {
          let query = supabase
            .from('sales')
            .select(`
              id,
              total_amount,
              sale_price,
              quantity,
              actual_purchase_price,
              sale_date,
              payment_status,
              amount_paid,
              notes,
              item_id,
              "inventory list" (
                "Item Description",
                location
              )
            `)
            .order('sale_date', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to);

          if (timeRange !== 'all') {
            query = query.gte('sale_date', earliestNeededDate.toISOString());
          }
          return query;
        });

      const fetchDashboardExpenses = () =>
        fetchAllPaginatedRows<any>((from, to) => {
          let query = supabase
            .from('expenses')
            .select('id, amount, category, description, expense_date, location')
            .order('expense_date', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to);

          if (timeRange !== 'all') {
            query = query.gte('expense_date', format(prevStartDate, 'yyyy-MM-dd'));
          }
          return query;
        });

      // Parallel execution of all database queries for ultra-low latency & maximum speed
      const [
        rawSales,
        rawExpenses,
        { data: rawInventory, error: inventoryError },
        { data: rawInvoices, error: invoicesError },
        { data: pendingInstallations, error: installationsError }
      ] = await Promise.all([
        fetchDashboardSales(),
        fetchDashboardExpenses(),
        supabase
          .from('inventory list')
          .select('id, "Item Description", location, Price, Quantity, Total'),
        supabase
          .from('invoices')
          .select('id, invoice_number, customer_name, total_amount, invoice_date, due_date, created_at')
          .order('created_at', { ascending: false })
          .limit(500),
        supabase
          .from('installation_requests')
          .select('id, status, location')
          .eq('status', 'Not installed')
      ]);

      if (inventoryError) throw inventoryError;
      if (invoicesError) throw invoicesError;
      if (installationsError) throw installationsError;

      const visibleInventory = (rawInventory || []).filter(
        (item) => !isSystemSentinelInventoryItem(item["Item Description"])
      );

      // Filter Inventory by location
      const inventory = visibleInventory.filter(item => {
        if (location === 'all') return true;
        return item.location?.toLowerCase() === location.toLowerCase();
      });

      // Available locations extracted from inventory
      const locationSet = new Set<string>();
      visibleInventory.forEach(item => {
        if (item.location) locationSet.add(item.location);
      });
      const availableLocations = Array.from(locationSet).sort();

      // Filter Sales by location
      const sales = (rawSales || []).filter((sale: any) => {
        if (location === 'all') return true;
        const resolved = resolveSaleItemDisplay(sale, "Unspecified item", "");
        const itemLoc = sale["inventory list"]?.location || resolved.location;
        return itemLoc && itemLoc.toLowerCase() === location.toLowerCase();
      });

      // Filter Expenses by location
      const expenses = (rawExpenses || []).filter(exp => {
        if (location === 'all') return true;
        return exp.location && exp.location.toLowerCase() === location.toLowerCase();
      });

      // Calculate Sales metrics within active range & previous range
      let totalRevenue = 0;
      let previousRevenue = 0;
      let totalSalesCount = 0;
      let totalUnitsSold = 0;
      let totalCOGS = 0;

      const paymentMap = new Map<string, { count: number; amount: number }>();
      const recentSales: RecentSaleItem[] = [];

      sales.forEach((sale: any) => {
        const saleDateStr = sale.sale_date;
        if (!saleDateStr) return;
        const saleDate = safeParseDate(saleDateStr);
        if (!saleDate) return;
        const amount = Number(sale.total_amount || 0);
        const qty = Number(sale.quantity || 1);
        const itemId = sale.item_id ? String(sale.item_id) : "";
        const cachedCost = itemId && costCache[itemId] ? costCache[itemId] : 0;
        const unitCost = Number(sale.actual_purchase_price || cachedCost || 0);

        // Check if in active interval
        if (isWithinInterval(saleDate, { start: startDate, end: endDate })) {
          totalRevenue += amount;
          totalSalesCount += 1;
          totalUnitsSold += qty;
          totalCOGS += unitCost * qty;

          // Payment status aggregation
          const rawStatus = (sale.payment_status || 'Paid').trim();
          const currentPm = paymentMap.get(rawStatus) || { count: 0, amount: 0 };
          paymentMap.set(rawStatus, {
            count: currentPm.count + 1,
            amount: currentPm.amount + amount
          });
        }

        // Check if in previous interval for growth comparison
        if (isWithinInterval(saleDate, { start: prevStartDate, end: prevEndDate })) {
          previousRevenue += amount;
        }

        // Collect top recent sales (overall most recent)
        if (recentSales.length < 8) {
          const resolved = resolveSaleItemDisplay(sale, "Unspecified item", "");
          recentSales.push({
            id: sale.id,
            itemName: resolved.itemName,
            quantity: qty,
            totalAmount: amount,
            paymentStatus: sale.payment_status || "Paid",
            saleDate: saleDateStr,
            location: resolved.location || undefined,
            notes: resolved.notes
          });
        }
      });

      // Calculate revenue growth percentage
      let revenueGrowthPct: number | null = null;
      if (previousRevenue > 0) {
        revenueGrowthPct = Math.round(((totalRevenue - previousRevenue) / previousRevenue) * 100);
      } else if (totalRevenue > 0) {
        revenueGrowthPct = 100;
      }

      const averageOrderValue = totalSalesCount > 0 ? totalRevenue / totalSalesCount : 0;
      const grossProfit = totalRevenue - totalCOGS;

      // Expenses in active interval
      let totalExpenses = 0;
      expenses.forEach(exp => {
        if (!exp.expense_date) return;
        const expDate = safeParseDate(exp.expense_date);
        if (expDate && isWithinInterval(expDate, { start: startDate, end: endDate })) {
          totalExpenses += Number(exp.amount || 0);
        }
      });

      const netProfit = grossProfit - totalExpenses;
      const profitMarginPct = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;

      // Compute 30-day sales velocity per item for runway forecasting
      const item30dUnitsSold = new Map<number, number>();
      (rawSales || []).forEach((sale: any) => {
        if (!sale.sale_date || !sale.item_id) return;
        const sDate = safeParseDate(sale.sale_date);
        if (sDate && sDate >= thirtyDaysAgo) {
          const prev = item30dUnitsSold.get(sale.item_id) || 0;
          item30dUnitsSold.set(sale.item_id, prev + Number(sale.quantity || 0));
        }
      });

      // Inventory valuation & low stock items with Runway Intelligence
      let inventoryValuation = 0;
      let totalStockUnits = 0;
      const totalSkus = inventory.length;
      let outOfStockCount = 0;
      let criticalRunwayCount = 0;
      let warningRunwayCount = 0;
      let healthyRunwayCount = 0;
      const lowStockItems: LowStockItem[] = [];

      inventory.forEach(item => {
        const qty = Number(item.Quantity || 0);
        const price = Number(item.Price || 0);
        const lineTotal = item.Total !== null && item.Total !== undefined ? Number(item.Total) : price * qty;
        
        inventoryValuation += lineTotal;
        totalStockUnits += qty;

        const sold30d = item30dUnitsSold.get(item.id) || 0;
        const dailyBurnRate = sold30d / 30;
        const runwayDays = dailyBurnRate > 0 ? Math.round(qty / dailyBurnRate) : (qty === 0 ? 0 : null);
        const recommendedReorder = qty <= 5 ? Math.max(10, Math.ceil(dailyBurnRate * 30 * 1.5)) : 0;

        if (qty <= 0) {
          outOfStockCount++;
          criticalRunwayCount++;
        } else if (runwayDays !== null && runwayDays <= 7) {
          criticalRunwayCount++;
        } else if ((runwayDays !== null && runwayDays <= 14) || qty <= 5) {
          warningRunwayCount++;
        } else {
          healthyRunwayCount++;
        }

        if (qty <= 5 || (runwayDays !== null && runwayDays <= 7)) {
          lowStockItems.push({
            id: item.id,
            description: item["Item Description"] || "Unnamed product",
            quantity: qty,
            price: price,
            location: item.location || "Default",
            unitsSold30d: sold30d,
            runwayDays,
            recommendedReorder
          });
        }
      });

      // Sort low stock items so 0 qty comes first, then lowest runway days
      lowStockItems.sort((a, b) => {
        if (a.quantity <= 0 && b.quantity > 0) return -1;
        if (b.quantity <= 0 && a.quantity > 0) return 1;
        const aRunway = a.runwayDays ?? 999;
        const bRunway = b.runwayDays ?? 999;
        return aRunway - bRunway || a.quantity - b.quantity;
      });

      // Invoices
      const totalInvoicesCount = (rawInvoices || []).length;
      let totalInvoicedAmount = 0;
      const recentInvoices: RecentInvoiceItem[] = [];

      (rawInvoices || []).forEach((inv, index) => {
        totalInvoicedAmount += Number(inv.total_amount || 0);
        if (index < 6) {
          recentInvoices.push({
            id: inv.id,
            invoiceNumber: inv.invoice_number || `INV-${inv.id}`,
            customerName: inv.customer_name || "Guest Customer",
            totalAmount: Number(inv.total_amount || 0),
            invoiceDate: inv.invoice_date || inv.created_at,
            dueDate: inv.due_date
          });
        }
      });

      // Pending installations count (optionally filtered by location)
      const filteredInstallations = (pendingInstallations || []).filter(item => {
        if (location === 'all') return true;
        return item.location?.toLowerCase() === location.toLowerCase();
      });

      // Format payment breakdown list
      const paymentBreakdown: PaymentStatusBreakdown[] = Array.from(paymentMap.entries()).map(
        ([status, val]) => ({
          status,
          count: val.count,
          amount: val.amount
        })
      );

      // Chart Data Generation
      const chartPointsMap = new Map<string, { revenue: number; expenses: number; profit: number }>();

      if (timeRange === 'today') {
        // Hourly buckets for today (24 hours)
        for (let h = 0; h < 24; h += 3) {
          const label = `${h.toString().padStart(2, '0')}:00`;
          chartPointsMap.set(label, { revenue: 0, expenses: 0, profit: 0 });
        }
        sales.forEach((s: any) => {
          if (!s.sale_date) return;
          const d = safeParseDate(s.sale_date);
          if (d && isWithinInterval(d, { start: startDate, end: endDate })) {
            const h = Math.floor(d.getHours() / 3) * 3;
            const label = `${h.toString().padStart(2, '0')}:00`;
            const entry = chartPointsMap.get(label) || { revenue: 0, expenses: 0, profit: 0 };
            entry.revenue += Number(s.total_amount || 0);
            chartPointsMap.set(label, entry);
          }
        });
      } else {
        // Daily buckets
        const numDays = timeRange === '7d' ? 7 : timeRange === 'month' ? 30 : 30;
        for (let i = numDays - 1; i >= 0; i--) {
          const dateStr = format(subDays(now, i), 'MMM dd');
          chartPointsMap.set(dateStr, { revenue: 0, expenses: 0, profit: 0 });
        }

        sales.forEach((s: any) => {
          if (!s.sale_date) return;
          const d = safeParseDate(s.sale_date);
          if (d && isWithinInterval(d, { start: startDate, end: endDate })) {
            const dateStr = format(d, 'MMM dd');
            if (chartPointsMap.has(dateStr)) {
              const entry = chartPointsMap.get(dateStr)!;
              const amt = Number(s.total_amount || 0);
              entry.revenue += amt;
            }
          }
        });

        expenses.forEach((e: any) => {
          if (!e.expense_date) return;
          const d = safeParseDate(e.expense_date);
          if (d && isWithinInterval(d, { start: startDate, end: endDate })) {
            const dateStr = format(d, 'MMM dd');
            if (chartPointsMap.has(dateStr)) {
              const entry = chartPointsMap.get(dateStr)!;
              const amt = Number(e.amount || 0);
              entry.expenses += amt;
            }
          }
        });

        // Compute profit for each day
        chartPointsMap.forEach((val) => {
          val.profit = val.revenue - val.expenses;
        });
      }

      const chartData: ChartDataPoint[] = Array.from(chartPointsMap.entries()).map(([date, vals]) => ({
        date,
        revenue: Math.round(vals.revenue),
        expenses: Math.round(vals.expenses),
        profit: Math.round(vals.profit)
      }));

      const queryDurationMs = Math.round(performance.now() - startTime);

      return {
        totalRevenue,
        previousRevenue,
        revenueGrowthPct,
        totalSalesCount,
        totalUnitsSold,
        averageOrderValue,
        netProfit,
        grossProfit,
        profitMarginPct,
        totalExpenses,
        inventoryValuation,
        totalStockUnits,
        totalSkus,
        lowStockItems: lowStockItems.slice(0, 10),
        outOfStockCount,
        availableLocations,
        totalInvoicesCount,
        totalInvoicedAmount,
        recentInvoices,
        recentSales,
        pendingInstallationsCount: filteredInstallations.length,
        paymentBreakdown,
        chartData,
        stockRunwaySummary: {
          criticalCount: criticalRunwayCount,
          warningCount: warningRunwayCount,
          healthyCount: healthyRunwayCount
        },
        queryDurationMs
      };
    },
    enabled: !!session,
    staleTime: 1000 * 60 * 5,
    refetchInterval: false,
  });
};
