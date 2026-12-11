import { Button } from "@/components/ui/button";
import { AddSaleForm } from "@/components/sales/AddSaleForm";
import { BulkSaleUploadModal } from "@/components/sales/BulkSaleUploadModal";
import { SalesExportModal } from "@/components/sales/SalesExportModal";
import { SalesViewToggle, SalesViewMode } from "@/components/sales/SalesViewToggle";
import { SalesGraphicalView } from "@/components/sales/SalesGraphicalView";
import { SalesTableView } from "@/components/sales/SalesTableView";
import { SalesSummaryTable } from "@/components/sales/SalesSummaryTable";
import { SalesLoadingState } from "@/components/sales/SalesLoadingState";
import { SalesExecutiveCards } from "@/components/sales/SalesExecutiveCards";
import { SalesFilterToolbar } from "@/components/sales/SalesFilterToolbar";
import { ChartFilters } from "@/components/sales/SalesChartFilters";
import { PageHeader } from "@/components/shared";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Plus, Upload, FileSpreadsheet } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Navigate } from "react-router-dom";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { Sale } from "@/components/sales/types";
import { MobileFAB } from "@/components/MobileFAB";
import { DateRange } from "react-day-picker";
import { startOfDay, endOfDay, isWithinInterval } from "date-fns";
import { resolveSaleItemDisplay } from "@/utils/salesItemResolver";
import { safeParseDate } from "@/utils/dateParsing";
import { dedupeRowsById } from "@/utils/supabasePagination";

const Sales = () => {
  const [showAddSale, setShowAddSale] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [currentView, setCurrentView] = useState<SalesViewMode>("transactions");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);

  const [chartFilters, setChartFilters] = useState<ChartFilters>({
    chartType: "bar",
    timePeriod: "year",
    location: "all",
  });

  const { session, loading } = useAuth();

  const { data: sales = [], isLoading, refetch } = useQuery({
    queryKey: ["sales"],
    queryFn: async () => {
      // Supabase / PostgREST limits single queries to 1000 rows.
      // Fetch page 0 with exact count, then fetch any remaining pages concurrently.
      const PAGE_SIZE = 1000;
      const selectCols = `
        id,
        quantity,
        sale_price,
        total_amount,
        sale_date,
        item_id,
        notes,
        payment_status,
        amount_paid,
        "inventory list" (
          "Item Description",
          location
        )
      `;

      const { data: firstPage, count, error: firstError } = await supabase
        .from("sales")
        .select(selectCols, { count: "exact" })
        .order("sale_date", { ascending: false })
        .order("id", { ascending: false })
        .range(0, PAGE_SIZE - 1);

      if (firstError) throw firstError;

      let allSalesRaw: any[] = firstPage || [];
      const totalCount = count ?? allSalesRaw.length;

      if (totalCount > PAGE_SIZE) {
        const pagePromises = [];
        for (let from = PAGE_SIZE; from < totalCount; from += PAGE_SIZE) {
          pagePromises.push(
            supabase
              .from("sales")
              .select(selectCols)
              .order("sale_date", { ascending: false })
              .order("id", { ascending: false })
              .range(from, from + PAGE_SIZE - 1)
          );
        }

        const results = await Promise.all(pagePromises);
        for (const res of results) {
          if (res.error) throw res.error;
          if (res.data) {
            allSalesRaw = allSalesRaw.concat(res.data);
          }
        }
      }

      const uniqueSalesRaw = dedupeRowsById(allSalesRaw);

      return uniqueSalesRaw.map((sale: any) => {
        const resolved = resolveSaleItemDisplay(sale, "Unknown Item", "Unknown Location");
        const quantity = Number(sale.quantity ?? 0);
        const salePrice = Number(sale.sale_price ?? 0);
        const totalAmount =
          sale.total_amount !== null && sale.total_amount !== undefined
            ? Number(sale.total_amount)
            : quantity * salePrice;
        return {
          id: sale.id,
          quantity,
          sale_price: salePrice,
          total_amount: Number.isFinite(totalAmount) ? totalAmount : quantity * salePrice,
          sale_date: sale.sale_date,
          item_name: resolved.itemName,
          location: resolved.location,
          notes: resolved.notes,
          raw_notes: resolved.rawNotes,
          is_custom: resolved.isCustomItem,
          payment_status: sale.payment_status || "paid",
          amount_paid: Number(sale.amount_paid ?? 0),
        };
      }) as Sale[];
    },
    enabled: !!session,
  });

  // Extract unique locations from all sales
  const locations = useMemo(() => {
    return Array.from(new Set(sales.map((s) => s.location).filter(Boolean))).sort();
  }, [sales]);

  // Apply unified filter criteria
  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchName = sale.item_name.toLowerCase().includes(term);
        const matchNotes = sale.notes ? sale.notes.toLowerCase().includes(term) : false;
        if (!matchName && !matchNotes) return false;
      }

      if (selectedLocation !== "all" && sale.location !== selectedLocation) {
        return false;
      }

      if (paymentStatus !== "all" && sale.payment_status !== paymentStatus) {
        return false;
      }

      if (dateRange?.from) {
        const saleDate = safeParseDate(sale.sale_date);
        if (!saleDate) return false;
        const from = startOfDay(dateRange.from);
        const to = dateRange.to ? endOfDay(dateRange.to) : endOfDay(dateRange.from);
        if (!isWithinInterval(saleDate, { start: from, end: to })) {
          return false;
        }
      }

      return true;
    });
  }, [sales, searchTerm, selectedLocation, paymentStatus, dateRange]);

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      selectedLocation !== "all" ||
      paymentStatus !== "all" ||
      dateRange?.from
  );

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedLocation("all");
    setPaymentStatus("all");
    setDateRange(undefined);
  };

  if (loading) return <SalesLoadingState />;

  if (!session) {
    return <Navigate to="/" replace />;
  }

  if (isLoading) return <SalesLoadingState />;

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "user"]}>
      <div className="space-y-6 animate-fade-in pb-24 sm:pb-10">
        <PageHeader
          title="Sales Operations"
          meta={`${sales.length.toLocaleString()} ${sales.length === 1 ? "record" : "records"}`}
          description="Track transactions, customer receivables, and branch performance across all years."
          primaryAction={{
            label: "Record Sale",
            icon: <Plus className="h-4 w-4" />,
            onClick: () => setShowAddSale(true),
          }}
          secondaryActions={[
            {
              label: "Bulk Upload CSV",
              icon: <Upload className="h-4 w-4" />,
              onClick: () => setShowBulkUpload(true),
            },
            {
              label: "Export Sales CSV",
              icon: <FileSpreadsheet className="h-4 w-4" />,
              onClick: () => setShowExport(true),
            },
          ]}
        >
          <SalesViewToggle currentView={currentView} onViewChange={setCurrentView} />
        </PageHeader>

        {/* Executive KPI Summary Cards */}
        <SalesExecutiveCards
          sales={filteredSales}
          totalSalesCount={sales.length}
          hasActiveFilters={hasActiveFilters}
        />

        {/* Unified Filter Toolbar */}
        <SalesFilterToolbar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          selectedLocation={selectedLocation}
          onLocationChange={setSelectedLocation}
          locations={locations}
          paymentStatus={paymentStatus}
          onPaymentStatusChange={setPaymentStatus}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          onResetFilters={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
        />

        {/* Interactive Main View */}
        {currentView === "transactions" && (
          <SalesTableView
            sales={filteredSales}
            hasFilters={hasActiveFilters}
            onClearFilters={handleResetFilters}
            onSwitchView={setCurrentView}
          />
        )}

        {currentView === "monthly" && (
          <SalesSummaryTable
            sales={sales}
            filteredSales={filteredSales}
            hasActiveFilters={hasActiveFilters}
            onSwitchView={setCurrentView}
          />
        )}

        {currentView === "chart" && (
          <SalesGraphicalView
            sales={filteredSales}
            filters={chartFilters}
            onFiltersChange={setChartFilters}
          />
        )}

        {/* Modals */}
        <AddSaleForm
          open={showAddSale}
          onOpenChange={setShowAddSale}
          onSuccess={() => {
            refetch();
            setShowAddSale(false);
          }}
        />

        <BulkSaleUploadModal
          open={showBulkUpload}
          onOpenChange={setShowBulkUpload}
          onDataUpload={refetch}
        />

        <SalesExportModal
          open={showExport}
          onOpenChange={setShowExport}
          sales={filteredSales}
        />

        <MobileFAB
          primaryAction={{
            label: "Record Sale",
            icon: Plus,
            onClick: () => setShowAddSale(true),
            shortcut: "⌘⇧N",
          }}
          tourId="fab"
        />
      </div>
    </RoleProtectedRoute>
  );
};

export default Sales;
