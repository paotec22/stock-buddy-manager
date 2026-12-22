import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useDashboardData,
  DashboardTimeRange,
} from "@/hooks/useDashboardData";
import { formatCurrency } from "@/utils/formatters";
import { currencies } from "@/components/invoice/CurrencyChanger";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useUserRole } from "@/hooks/useUserRole";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Package,
  Boxes,
  FileSpreadsheet,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  ShoppingCart,
  Wrench,
  Activity,
  PieChart,
  Wallet,
  Building2,
  CheckCircle2,
  Eye,
  Download,
  Zap,
  Calendar,
} from "lucide-react";
import { QuickExportHubModal } from "@/components/dashboard/QuickExportHubModal";
import { CelebrationBanner } from "@/components/celebrations/CelebrationBanner";
import {
  PageHeader,
  StatCard,
  StatCardGrid,
  ErrorState,
  EmptyState,
} from "@/components/shared";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format } from "date-fns";

const RANGE_LABELS: Record<DashboardTimeRange, string> = {
  today: "Today",
  "7d": "Last 7 Days",
  "30d": "Last 30 Days",
  month: "This Month",
  all: "All Time",
};

const Dashboard = () => {
  const [timeRange, setTimeRange] = useState<DashboardTimeRange>("30d");
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get("export") === "true") {
      setExportModalOpen(true);
      setSearchParams({}, { replace: true });
    } else if (searchParams.get("speed") === "true") {
      window.dispatchEvent(new CustomEvent("open-speed-health-modal"));
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { isInventoryManager } = useUserRole();

  const { data, isLoading, isFetching, error, refetch } = useDashboardData({
    timeRange,
    location: selectedLocation,
  });

  const { displayName, hasCustomName } = useUserProfile();

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  if (error) {
    return (
      <div className="py-8">
        <ErrorState
          title="Unable to Load Dashboard"
          description="We encountered an issue retrieving your operational metrics. Please check your connection and try again."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const secondaryActions = [
    {
      label: "Record Sale",
      icon: <ShoppingCart className="h-4 w-4" />,
      onClick: () => navigate("/sales"),
      hidden: isInventoryManager,
    },
    {
      label: "Manage Stock",
      icon: <Boxes className="h-4 w-4" />,
      onClick: () => navigate("/inventory"),
    },
    {
      label: "Log Expense",
      icon: <Wallet className="h-4 w-4" />,
      onClick: () => navigate("/expenses"),
      hidden: isInventoryManager,
    },
    {
      label: "Profit Analysis",
      icon: <PieChart className="h-4 w-4" />,
      onClick: () => navigate("/profit-analysis"),
      hidden: isInventoryManager,
    },
    {
      label: "Product Catalogue",
      icon: <Eye className="h-4 w-4" />,
      onClick: () => navigate("/catalogue"),
    },
    {
      label: "Quick Export Hub",
      icon: <Download className="h-4 w-4" />,
      onClick: () => setExportModalOpen(true),
      separatorBefore: true,
    },
    {
      label: "Speed & Health Pulse",
      icon: <Zap className="h-4 w-4" />,
      onClick: () => window.dispatchEvent(new CustomEvent("open-speed-health-modal")),
    },
    {
      label: isFetching ? "Refreshing..." : "Refresh Metrics",
      icon: <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />,
      onClick: () => refetch(),
      disabled: isFetching,
    },
  ];

  const hasLowStock = (data?.lowStockItems || []).length > 0;
  const hasPendingInstallations = (data?.pendingInstallationsCount || 0) > 0;

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in pb-4">
      {/* Seasonal celebration greeting (compact, dismissible) */}
      <CelebrationBanner variant="dashboard" userName={displayName} />

      {/* 1. UNIFIED HEADER */}
      <PageHeader
        title={`${greeting}, ${displayName}`}
        meta={
          <span className="inline-flex items-center gap-2 capitalize">
            <span>{format(new Date(), "EEEE, MMM d, yyyy")}</span>
            {!hasCustomName && (
              <>
                <span aria-hidden="true">·</span>
                <Link
                  to="/settings"
                  className="text-brand-deep dark:text-primary hover:underline font-medium normal-case"
                >
                  Set display name
                </Link>
              </>
            )}
          </span>
        }
        description="Key financial totals, revenue trajectory, and urgent inventory or payment items."
        extraActions={
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={selectedLocation} onValueChange={setSelectedLocation}>
              <SelectTrigger
                className="h-10 w-36 bg-card border-border text-xs font-medium"
                aria-label="Filter by location"
              >
                <Building2 className="h-3.5 w-3.5 text-muted-foreground mr-1.5 shrink-0" />
                <SelectValue placeholder="All Locations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                {(data?.availableLocations || []).map((loc) => (
                  <SelectItem key={loc} value={loc}>
                    {loc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={timeRange}
              onValueChange={(v) => setTimeRange(v as DashboardTimeRange)}
            >
              <SelectTrigger
                className="h-10 w-36 bg-card border-border text-xs font-medium"
                aria-label="Select time range"
              >
                <Calendar className="h-3.5 w-3.5 text-muted-foreground mr-1.5 shrink-0" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(RANGE_LABELS) as DashboardTimeRange[]).map((range) => (
                  <SelectItem key={range} value={range}>
                    {RANGE_LABELS[range]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
        primaryAction={
          !isInventoryManager
            ? {
                label: "Create Invoice",
                icon: <FileSpreadsheet className="h-4 w-4" />,
                onClick: () => navigate("/create-invoice"),
              }
            : {
                label: "Manage Stock",
                icon: <Boxes className="h-4 w-4" />,
                onClick: () => navigate("/inventory"),
              }
        }
        secondaryActions={secondaryActions}
      />

      {/* 2. KEY NUMBERS (MAX 4 KPI CARDS) */}
      <StatCardGrid columns={4}>
        <StatCard
          label="Total Sales Revenue"
          value={
            isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              formatCurrency(data?.totalRevenue || 0, currencies[0])
            )
          }
          icon={<DollarSign className="h-4 w-4" />}
          tone={
            data?.revenueGrowthPct !== null &&
            data?.revenueGrowthPct !== undefined &&
            data.revenueGrowthPct < 0
              ? "destructive"
              : "brand"
          }
          meta={
            isLoading ? (
              <Skeleton className="h-3.5 w-24" />
            ) : (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                {data?.revenueGrowthPct !== null &&
                  data?.revenueGrowthPct !== undefined && (
                    <span
                      className={
                        data.revenueGrowthPct >= 0
                          ? "inline-flex items-center text-success font-semibold"
                          : "inline-flex items-center text-destructive font-semibold"
                      }
                    >
                      {data.revenueGrowthPct >= 0 ? (
                        <TrendingUp className="h-3 w-3 mr-0.5" />
                      ) : (
                        <TrendingDown className="h-3 w-3 mr-0.5" />
                      )}
                      {data.revenueGrowthPct >= 0
                        ? `+${data.revenueGrowthPct}%`
                        : `${data.revenueGrowthPct}%`}
                    </span>
                  )}
                <span className="text-muted-foreground">
                  {data?.totalSalesCount || 0}{" "}
                  {data?.totalSalesCount === 1 ? "sale" : "sales"} ·{" "}
                  {data?.totalUnitsSold || 0} units
                </span>
              </span>
            )
          }
        />

        {!isInventoryManager ? (
          <StatCard
            label="Net Estimated Profit"
            value={
              isLoading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                formatCurrency(data?.netProfit || 0, currencies[0])
              )
            }
            icon={<Activity className="h-4 w-4" />}
            tone={(data?.netProfit || 0) >= 0 ? "success" : "destructive"}
            meta={
              isLoading ? (
                <Skeleton className="h-3.5 w-24" />
              ) : (
                `${data?.profitMarginPct || 0}% margin after COGS & expenses`
              )
            }
          />
        ) : (
          <StatCard
            label="Total Units in Stock"
            value={
              isLoading ? (
                <Skeleton className="h-7 w-24" />
              ) : (
                data?.totalStockUnits?.toLocaleString() || 0
              )
            }
            icon={<Boxes className="h-4 w-4" />}
            tone="brand"
            meta="Physical items across shelves"
          />
        )}

        <StatCard
          label="Inventory Valuation"
          value={
            isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              formatCurrency(data?.inventoryValuation || 0, currencies[0])
            )
          }
          icon={<Package className="h-4 w-4" />}
          tone="neutral"
          meta={
            isLoading ? (
              <Skeleton className="h-3.5 w-24" />
            ) : (
              `${data?.totalSkus || 0} SKUs · ${data?.totalStockUnits?.toLocaleString() || 0} units`
            )
          }
        />

        <StatCard
          label={!isInventoryManager ? "Operating Expenses" : "Active Invoices"}
          value={
            isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : !isInventoryManager ? (
              formatCurrency(data?.totalExpenses || 0, currencies[0])
            ) : (
              `${data?.totalInvoicesCount || 0} Invoices`
            )
          }
          icon={
            !isInventoryManager ? (
              <Wallet className="h-4 w-4" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )
          }
          tone="neutral"
          meta={
            isLoading ? (
              <Skeleton className="h-3.5 w-24" />
            ) : !isInventoryManager ? (
              `${RANGE_LABELS[timeRange]} expenditure`
            ) : (
              `${formatCurrency(data?.totalInvoicedAmount || 0, currencies[0])} billed`
            )
          }
        />
      </StatCardGrid>

      {/* 3. TREND CHART + NEEDS ATTENTION */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12 items-start">
        {/* Main Chart (8 columns) */}
        <Card className="lg:col-span-8">
          <CardHeader className="p-3.5 sm:p-4 pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="text-base font-semibold">
                Revenue &amp; Cost Trajectory
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Sales revenue compared against operating expenditures ({RANGE_LABELS[timeRange]})
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 shrink-0 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--chart-1))]" />
                Revenue
              </span>
              {!isInventoryManager && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--chart-3))]" />
                  Expenses
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-3.5 sm:p-4 pt-2">
            {isLoading ? (
              <Skeleton className="h-[220px] sm:h-[245px] w-full rounded-lg" />
            ) : (data?.chartData || []).length === 0 ? (
              <div className="h-[220px] sm:h-[245px] flex flex-col items-center justify-center text-muted-foreground text-sm">
                <Activity className="h-7 w-7 mb-2 opacity-40" />
                <span>No transactions recorded for this timeframe</span>
              </div>
            ) : (
              <div className="h-[220px] sm:h-[245px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data?.chartData || []}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.42} />
                        <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0.04} />
                      </linearGradient>
                      <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--chart-3))" stopOpacity={0.34} />
                        <stop offset="95%" stopColor="hsl(var(--chart-3))" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis
                      dataKey="date"
                      stroke="hsl(var(--muted-foreground))"
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      stroke="hsl(var(--muted-foreground))"
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => {
                        if (value >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}M`;
                        if (value >= 1_000) return `₦${(value / 1_000).toFixed(0)}k`;
                        return `₦${value}`;
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderRadius: "8px",
                        border: "1px solid hsl(var(--border))",
                        fontSize: "12px",
                        color: "hsl(var(--foreground))",
                        boxShadow: "0 4px 12px rgb(0 0 0 / 0.14)",
                      }}
                      labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600, marginBottom: 4 }}
                      itemStyle={{ fontWeight: 600 }}
                      formatter={(val: number, name: string) => [
                        formatCurrency(val, currencies[0]),
                        name === "revenue"
                          ? "Sales Revenue"
                          : name === "expenses"
                            ? "Expenses"
                            : "Net Profit",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="revenue"
                      stroke="hsl(var(--chart-1))"
                      strokeWidth={2.75}
                      fillOpacity={1}
                      fill="url(#revenueGradient)"
                      activeDot={{ r: 5, fill: "hsl(var(--chart-1))", stroke: "hsl(var(--card))", strokeWidth: 2 }}
                    />
                    {!isInventoryManager && (
                      <Area
                        type="monotone"
                        dataKey="expenses"
                        name="expenses"
                        stroke="hsl(var(--chart-3))"
                        strokeWidth={2.25}
                        strokeDasharray="5 4"
                        fillOpacity={1}
                        fill="url(#expenseGradient)"
                        activeDot={{ r: 5, fill: "hsl(var(--chart-3))", stroke: "hsl(var(--card))", strokeWidth: 2 }}
                      />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Needs Attention Panel (4 columns): Runway + Pending Installations + Collections */}
        <Card className="lg:col-span-4">
          <CardHeader className="p-3.5 sm:p-4 pb-2.5 flex flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="text-base font-semibold">
                Needs Attention
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Stock runway, pending tasks &amp; collection status
              </CardDescription>
            </div>
            {(data?.stockRunwaySummary?.criticalCount || 0) > 0 && (
              <span className="inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold bg-destructive/15 text-destructive tabular-nums">
                {data?.stockRunwaySummary.criticalCount} Critical
              </span>
            )}
          </CardHeader>

          <CardContent className="p-3.5 sm:p-4 pt-1 space-y-4">
            {/* Pending Installation Alert — Solid #F5A623 Amber fill with #0F172A Dark Ink text */}
            {hasPendingInstallations && (
              <div className="p-3.5 rounded-lg bg-warning text-warning-foreground flex items-start gap-3">
                <Wrench className="h-4 w-4 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0 text-xs">
                  <p className="font-semibold">
                    {data?.pendingInstallationsCount} pending installation
                    {data?.pendingInstallationsCount === 1 ? "" : "s"}
                  </p>
                  <p className="mt-0.5 opacity-90">
                    Scheduling or technician sign-off needed.
                  </p>
                  <Link
                    to="/expenses"
                    className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline mt-1.5"
                  >
                    <span>Review queue</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            )}

            {/* Critical Stock Runway List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-foreground" />
                  <span>Stock Runway</span>
                </span>
                <Link
                  to="/inventory"
                  className="text-xs font-medium text-brand-deep dark:text-primary hover:underline"
                >
                  View stock
                </Link>
              </div>

              {isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !hasLowStock ? (
                <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-3 text-xs text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                  <span>All tracked items have healthy stock coverage.</span>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {(data?.lowStockItems || []).slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">
                          {item.description}
                        </p>
                        <p className="text-muted-foreground tabular-nums mt-0.5">
                          {item.location}
                          {item.runwayDays !== null &&
                            item.runwayDays !== undefined &&
                            ` · ${item.runwayDays === 0 ? "Depleted" : `~${item.runwayDays}d left`}`}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold tabular-nums ${
                          item.quantity <= 0
                            ? "bg-destructive/15 text-destructive"
                            : "bg-warning text-warning-foreground"
                        }`}
                      >
                        {item.quantity <= 0 ? "Out" : `${item.quantity} left`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment Collection Summary */}
            <div className="space-y-2.5 pt-3 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Payment Collections
                </span>
                <Link
                  to="/sales"
                  className="text-xs font-medium text-brand-deep dark:text-primary hover:underline"
                >
                  Sales log
                </Link>
              </div>

              {isLoading ? (
                <Skeleton className="h-14 w-full" />
              ) : (data?.paymentBreakdown || []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No payment records in selected period.
                </p>
              ) : (
                <div className="space-y-2">
                  {data?.paymentBreakdown.map((item) => {
                    const totalAmt = data.totalRevenue || 1;
                    const pct = Math.min(
                      100,
                      Math.round((item.amount / totalAmt) * 100)
                    );
                    const isPaid = item.status.toLowerCase().includes("paid");
                    const isPartial = item.status.toLowerCase().includes("partial");

                    return (
                      <div key={item.status} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-foreground">
                            {item.status} ({item.count})
                          </span>
                          <span className="font-mono text-muted-foreground tabular-nums">
                            {pct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isPaid
                                ? "bg-success"
                                : isPartial
                                  ? "bg-warning"
                                  : "bg-destructive"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 4. RECENT ACTIVITY (INVOICES & SALES IN ONE TABBED PANEL) */}
      <Card>
        <Tabs defaultValue="sales" className="w-full">
          <CardHeader className="p-3.5 sm:p-4 pb-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 space-y-0 border-b border-border">
            <div>
              <CardTitle className="text-base font-semibold">
                Recent Activity
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Latest recorded sales transactions and issued customer invoices
              </CardDescription>
            </div>
            <TabsList className="w-full sm:w-auto">
              <TabsTrigger value="sales" className="flex-1 sm:flex-initial">
                Recent Sales
              </TabsTrigger>
              <TabsTrigger value="invoices" className="flex-1 sm:flex-initial">
                Recent Invoices
              </TabsTrigger>
            </TabsList>
          </CardHeader>

          <CardContent className="p-3.5 sm:p-4">
            <TabsContent value="sales" className="mt-0 space-y-3">
              {isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : (data?.recentSales || []).length === 0 ? (
                <EmptyState
                  icon={<ShoppingCart className="h-5 w-5" />}
                  title="No sales logged yet"
                  description="Sales entered in the Sales workspace will appear here."
                  actionLabel={!isInventoryManager ? "Go to Sales" : undefined}
                  onAction={!isInventoryManager ? () => navigate("/sales") : undefined}
                />
              ) : (
                <>
                  <div className="divide-y divide-border">
                    {data?.recentSales.map((sale) => (
                      <div
                        key={sale.id}
                        className="flex items-center justify-between py-3 first:pt-0 last:pb-0 text-sm gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">
                            {sale.itemName}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                            Qty {sale.quantity} ·{" "}
                            <span className="capitalize">{sale.paymentStatus}</span>
                            {sale.saleDate &&
                              ` · ${format(new Date(sale.saleDate), "MMM d, h:mm a")}`}
                          </p>
                        </div>
                        <p className="font-semibold font-mono text-success tabular-nums shrink-0">
                          +{formatCurrency(sale.totalAmount, currencies[0])}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="pt-3 border-t border-border flex justify-end">
                    <Button asChild variant="link" size="sm" className="px-0">
                      <Link to="/sales">
                        Open full sales history
                        <ArrowRight className="h-3.5 w-3.5 ml-1" />
                      </Link>
                    </Button>
                  </div>
                </>
              )}
            </TabsContent>

            <TabsContent value="invoices" className="mt-0 space-y-3">
              {isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : (data?.recentInvoices || []).length === 0 ? (
                <EmptyState
                  icon={<FileSpreadsheet className="h-5 w-5" />}
                  title="No invoices issued yet"
                  description="Generate your first customer invoice with PDF download."
                  actionLabel="Create Invoice"
                  onAction={() => navigate("/create-invoice")}
                />
              ) : (
                <>
                  <div className="divide-y divide-border">
                    {data?.recentInvoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between py-3 first:pt-0 last:pb-0 text-sm gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold font-mono text-foreground tabular-nums">
                            {inv.invoiceNumber}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {inv.customerName}
                            {inv.invoiceDate &&
                              ` · ${format(new Date(inv.invoiceDate), "MMM d, yyyy")}`}
                          </p>
                        </div>
                        <p className="font-semibold font-mono text-foreground tabular-nums shrink-0">
                          {formatCurrency(inv.totalAmount, currencies[0])}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="pt-3 border-t border-border flex justify-end">
                    <Button asChild variant="link" size="sm" className="px-0">
                      <Link to="/create-invoice">
                        Open invoice generator
                        <ArrowRight className="h-3.5 w-3.5 ml-1" />
                      </Link>
                    </Button>
                  </div>
                </>
              )}
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>

      <QuickExportHubModal
        open={exportModalOpen}
        onOpenChange={setExportModalOpen}
        currencySymbol={currencies[0]?.symbol || "₦"}
      />
    </div>
  );
};

export default Dashboard;
