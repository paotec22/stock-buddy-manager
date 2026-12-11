import { useState } from "react";
import { MonthlyExpensesTable } from "@/components/reports/MonthlyExpensesTable";
import { InstallationsTable } from "@/components/reports/InstallationsTable";
import { LocationPerformanceTable } from "@/components/reports/LocationPerformanceTable";
import { ActivityTimeline } from "@/components/reports/ActivityTimeline";
import { ExpenseTrendChart } from "@/components/reports/ExpenseTrendChart";
import { ExpenseCategoryChart } from "@/components/reports/ExpenseCategoryChart";
import { ReportsOverviewKpis } from "@/components/reports/ReportsOverviewKpis";
import { ReportsDateRangePicker } from "@/components/reports/ReportsDateRangePicker";
import { ReportsFilterSheet } from "@/components/reports/ReportsFilterSheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RefreshCw, BarChart3, Receipt, Wrench, MapPin, Activity, ArrowRight, Printer } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { PageHeader, PageToolbar } from "@/components/shared";
import { toast } from "sonner";

const Reports = () => {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [expensesCollapsed, setExpensesCollapsed] = useState(false);
  const [installationsCollapsed, setInstallationsCollapsed] = useState(false);
  const [dateFrom, setDateFrom] = useState<Date>();
  const [dateTo, setDateTo] = useState<Date>();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['monthly-expenses'] }),
        queryClient.invalidateQueries({ queryKey: ['installations'] }),
        queryClient.invalidateQueries({ queryKey: ['location-sales'] }),
        queryClient.invalidateQueries({ queryKey: ['activity-logs'] }),
        queryClient.invalidateQueries({ queryKey: ['expense-trends'] }),
        queryClient.invalidateQueries({ queryKey: ['expense-categories'] }),
        queryClient.invalidateQueries({ queryKey: ['kpi-expenses'] }),
        queryClient.invalidateQueries({ queryKey: ['kpi-installations'] }),
        queryClient.invalidateQueries({ queryKey: ['kpi-sales'] }),
      ]);
      toast.success("Reports refreshed");
    } catch {
      toast.error("Failed to refresh reports");
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const handleDateRangeChange = (from?: Date, to?: Date) => {
    setDateFrom(from);
    setDateTo(to);
  };

  const clearDates = () => {
    setDateFrom(undefined);
    setDateTo(undefined);
  };

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "user"]}>
    <div className="space-y-6 pb-20 sm:pb-12 max-w-7xl mx-auto">
      <PageHeader
        title="Reports & Analytics"
        description="Financial trends, expense breakdown, branch metrics, and installation records"
        primaryAction={{
          label: "Print Report",
          icon: <Printer className="h-4 w-4" />,
          onClick: () => window.print(),
        }}
        secondaryActions={[
          {
            label: isRefreshing ? "Refreshing..." : "Refresh Data",
            icon: <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />,
            onClick: handleRefresh,
            disabled: isRefreshing,
          },
        ]}
      />

      <PageToolbar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search across reports..."
        filters={
          <>
            <div className="hidden sm:block">
              <ReportsDateRangePicker
                dateFrom={dateFrom}
                dateTo={dateTo}
                onDateRangeChange={handleDateRangeChange}
              />
            </div>
            <div className="sm:hidden">
              <ReportsFilterSheet
                dateFrom={dateFrom}
                dateTo={dateTo}
                onDateFromChange={setDateFrom}
                onDateToChange={setDateTo}
                onClearDates={clearDates}
              />
            </div>
          </>
        }
      />

      {/* Tabs Navigation - Scrollable on mobile, grid on desktop */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
        <div className="overflow-x-auto no-scrollbar -mx-1 px-1">
          <TabsList className="flex sm:grid sm:grid-cols-5 w-max sm:w-full min-w-full h-11 p-1 bg-secondary rounded-xl border border-border gap-1">
            <TabsTrigger 
              value="overview" 
              className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium py-2 px-3 sm:px-2 rounded-lg whitespace-nowrap min-h-[36px]"
            >
              <BarChart3 className="h-4 w-4 shrink-0" />
              <span>Overview</span>
            </TabsTrigger>
            <TabsTrigger 
              value="expenses" 
              className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium py-2 px-3 sm:px-2 rounded-lg whitespace-nowrap min-h-[36px]"
            >
              <Receipt className="h-4 w-4 shrink-0" />
              <span>Expenses</span>
            </TabsTrigger>
            <TabsTrigger 
              value="installations" 
              className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium py-2 px-3 sm:px-2 rounded-lg whitespace-nowrap min-h-[36px]"
            >
              <Wrench className="h-4 w-4 shrink-0" />
              <span>Installations</span>
            </TabsTrigger>
            <TabsTrigger 
              value="locations" 
              className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium py-2 px-3 sm:px-2 rounded-lg whitespace-nowrap min-h-[36px]"
            >
              <MapPin className="h-4 w-4 shrink-0" />
              <span>Branches</span>
            </TabsTrigger>
            <TabsTrigger 
              value="activity" 
              className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium py-2 px-3 sm:px-2 rounded-lg whitespace-nowrap min-h-[36px]"
            >
              <Activity className="h-4 w-4 shrink-0" />
              <span>Activity</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6 focus-visible:outline-none">
          {/* Executive KPIs */}
          <ReportsOverviewKpis dateFrom={dateFrom} dateTo={dateTo} />

          {/* Charts Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-6">
            <ExpenseTrendChart dateFrom={dateFrom} dateTo={dateTo} />
            <ExpenseCategoryChart dateFrom={dateFrom} dateTo={dateTo} />
          </div>

          {/* Branch Performance Snapshot */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Operating Branches
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("locations")}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Full Branch Report
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <LocationPerformanceTable searchTerm={searchTerm} />
          </div>

          {/* Detailed Monthly Expenses Accordion */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Expense Records
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("expenses")}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Manage All Expenses
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <MonthlyExpensesTable 
              searchTerm={searchTerm} 
              isCollapsed={expensesCollapsed}
              onToggleCollapse={() => setExpensesCollapsed(!expensesCollapsed)}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateFromChange={setDateFrom}
              onDateToChange={setDateTo}
              onClearDates={clearDates}
            />
          </div>
        </TabsContent>

        {/* EXPENSES TAB */}
        <TabsContent value="expenses" className="space-y-4 sm:space-y-6 focus-visible:outline-none">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-6">
            <ExpenseTrendChart dateFrom={dateFrom} dateTo={dateTo} />
            <ExpenseCategoryChart dateFrom={dateFrom} dateTo={dateTo} />
          </div>

          <MonthlyExpensesTable 
            searchTerm={searchTerm} 
            isCollapsed={expensesCollapsed}
            onToggleCollapse={() => setExpensesCollapsed(!expensesCollapsed)}
            dateFrom={dateFrom}
            dateTo={dateTo}
            onDateFromChange={setDateFrom}
            onDateToChange={setDateTo}
            onClearDates={clearDates}
          />
        </TabsContent>

        {/* INSTALLATIONS TAB */}
        <TabsContent value="installations" className="space-y-4 sm:space-y-6 focus-visible:outline-none">
          <InstallationsTable 
            searchTerm={searchTerm} 
            isCollapsed={installationsCollapsed}
            onToggleCollapse={() => setInstallationsCollapsed(!installationsCollapsed)}
            dateFrom={dateFrom}
            dateTo={dateTo}
            onDateFromChange={setDateFrom}
            onDateToChange={setDateTo}
            onClearDates={clearDates}
          />
        </TabsContent>

        {/* LOCATIONS TAB */}
        <TabsContent value="locations" className="space-y-4 sm:space-y-6 focus-visible:outline-none">
          <LocationPerformanceTable searchTerm={searchTerm} />
        </TabsContent>

        {/* ACTIVITY TAB */}
        <TabsContent value="activity" className="space-y-4 sm:space-y-6 focus-visible:outline-none">
          <div className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-5 shadow-xs">
            <ActivityTimeline searchTerm={searchTerm} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
    </RoleProtectedRoute>
  );
};

export default Reports;
