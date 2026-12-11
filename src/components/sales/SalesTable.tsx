import { Table, TableBody } from "@/components/ui/table";
import { useState, useMemo, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SalesTableHeader, SortField, SortDirection } from "./table/SalesTableHeader";
import { SalesTableRow } from "./table/SalesTableRow";
import { SalesEmptyState } from "./SalesEmptyState";
import { MobileSaleCard } from "./MobileSaleCard";
import { UpdatePaymentModal } from "./UpdatePaymentModal";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sale } from "./types";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { isAdminUser } from "@/utils/roles";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { safeParseDate, toSafeSaleDateISO } from "@/utils/dateParsing";
import {
  DataTableShell,
  useColumnVisibility,
  type DataTableColumnDef,
} from "@/components/shared";

interface SalesTableProps {
  sales: Sale[];
  hasFilters?: boolean;
  onClearFilters?: () => void;
}

const SALES_COLUMNS: DataTableColumnDef[] = [
  { id: "sale_date", label: "Date", locked: true },
  { id: "item_name", label: "Item", locked: true },
  { id: "location", label: "Branch", defaultVisible: false },
  { id: "quantity", label: "Qty", locked: true },
  { id: "sale_price", label: "Unit Price", defaultVisible: false },
  { id: "total_amount", label: "Total", locked: true },
  { id: "payment_status", label: "Status", locked: true },
  { id: "notes", label: "Notes", defaultVisible: false },
];

export function SalesTable({ sales, hasFilters = false, onClearFilters }: SalesTableProps) {
  const { session } = useAuth();
  const [sortField, setSortField] = useState<SortField>("sale_date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [paymentSale, setPaymentSale] = useState<Sale | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();

  const { visibleMap: visibleColumns, toggleColumn } = useColumnVisibility(
    "si_sales_visible_columns",
    SALES_COLUMNS
  );

  // Reset to page 1 when sales list changes
  useEffect(() => {
    setCurrentPage(1);
  }, [sales.length]);

  const { data: userRole } = useQuery({
    queryKey: ["userRole", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return null;

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .maybeSingle();

      return profile?.role;
    },
    enabled: !!session?.user?.id,
  });

  const isAdmin = isAdminUser(session?.user?.email, userRole);
  const canEditDates = isAdmin || userRole === "uploader";

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const sortedSales = useMemo(() => {
    return [...sales].sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case "sale_date": {
          const timeA = safeParseDate(a.sale_date)?.getTime() || 0;
          const timeB = safeParseDate(b.sale_date)?.getTime() || 0;
          comparison = timeA - timeB;
          break;
        }
        case "item_name":
          comparison = a.item_name.localeCompare(b.item_name);
          break;
        case "location":
          comparison = a.location.localeCompare(b.location);
          break;
        case "quantity":
          comparison = a.quantity - b.quantity;
          break;
        case "sale_price":
          comparison = a.sale_price - b.sale_price;
          break;
        case "total_amount":
          comparison = a.total_amount - b.total_amount;
          break;
        case "payment_status":
          comparison = a.payment_status.localeCompare(b.payment_status);
          break;
      }

      if (comparison === 0) {
        comparison = String(a.id).localeCompare(String(b.id), undefined, { numeric: true });
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [sales, sortField, sortDirection]);

  const handleDateUpdate = async (saleId: string, newDate: Date) => {
    try {
      const { error } = await supabase
        .from("sales")
        .update({ sale_date: toSafeSaleDateISO(newDate) })
        .eq("id", saleId);

      if (error) throw error;
      toast.success("Sale date updated successfully");
      queryClient.invalidateQueries({ queryKey: ["sales"] });
    } catch (error) {
      console.error("Error updating sale date:", error);
      toast.error("Failed to update sale date");
    }
  };

  const handlePriceUpdate = async (saleId: string, newPrice: number) => {
    try {
      const sale = sales.find((s) => s.id === saleId);
      if (!sale) return;

      const newTotalAmount = newPrice * sale.quantity;

      const { error } = await supabase
        .from("sales")
        .update({
          sale_price: newPrice,
          total_amount: newTotalAmount,
        })
        .eq("id", saleId);

      if (error) throw error;
      toast.success("Sale price updated successfully");
      queryClient.invalidateQueries({ queryKey: ["sales"] });
    } catch (error) {
      console.error("Error updating sale price:", error);
      toast.error("Failed to update sale price");
    }
  };

  const handleDelete = async (saleId: string) => {
    if (!isAdmin) {
      toast.error("Only admins can delete sales");
      return;
    }

    try {
      const { error } = await supabase.from("sales").delete().eq("id", saleId);

      if (error) throw error;

      toast.success("Sale deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["sales"] });
    } catch (error) {
      console.error("Error deleting sale:", error);
      toast.error("Failed to delete sale");
    }
  };

  const handleMarkAsPaid = async (sale: Sale) => {
    try {
      const { error } = await supabase
        .from("sales")
        .update({
          payment_status: "paid",
          amount_paid: sale.total_amount,
        })
        .eq("id", sale.id);

      if (error) throw error;

      toast.success(`Recorded payment as Fully Paid for "${sale.item_name}"`);
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["profit-analysis"] });
    } catch (err: any) {
      console.error("Error marking sale as paid:", err);
      toast.error(err.message || "Failed to record payment");
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
    }).format(amount);
  };

  if (sales.length === 0) {
    return <SalesEmptyState hasFilters={hasFilters} onClearFilters={onClearFilters} />;
  }

  const totalPages = Math.max(1, Math.ceil(sortedSales.length / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, sortedSales.length);
  const paginatedSales = sortedSales.slice(startIndex, endIndex);

  if (isMobile) {
    return (
      <>
        <div className="space-y-3 animate-fade-in">
          {paginatedSales.map((sale) => (
            <MobileSaleCard
              key={sale.id}
              sale={sale}
              isAdmin={isAdmin}
              canEditDates={canEditDates}
              formatCurrency={formatCurrency}
              onDelete={handleDelete}
              onDateUpdate={handleDateUpdate}
              onPriceUpdate={handlePriceUpdate}
              onUpdatePayment={setPaymentSale}
              onMarkAsPaid={handleMarkAsPaid}
            />
          ))}
        </div>

        {/* Mobile Pagination */}
        {sortedSales.length > 0 && (
          <div className="flex flex-col gap-2.5 pt-3 text-xs text-muted-foreground border-t border-border mt-3">
            <div className="flex items-center justify-between">
              <span>
                Showing{" "}
                <strong className="text-foreground font-mono tabular-nums">
                  {startIndex + 1}–{endIndex}
                </strong>{" "}
                of{" "}
                <strong className="text-foreground font-mono tabular-nums">
                  {sortedSales.length}
                </strong>
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Rows:</span>
                <Select
                  value={pageSize.toString()}
                  onValueChange={(val) => {
                    setPageSize(Number(val));
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="h-10 w-[72px] text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-1.5 pt-1 pb-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 w-11 p-0"
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage(1)}
                  title="First page"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 px-3 text-xs gap-1"
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Prev</span>
                </Button>

                <span className="text-xs font-mono font-medium px-2.5 tabular-nums">
                  {validCurrentPage} / {totalPages}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 px-3 text-xs gap-1"
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 w-11 p-0"
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  title="Last page"
                >
                  <ChevronsRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        )}

        <UpdatePaymentModal
          open={!!paymentSale}
          onOpenChange={(open) => !open && setPaymentSale(null)}
          sale={paymentSale}
        />
      </>
    );
  }

  return (
    <>
      <DataTableShell
        title="Transactions Ledger"
        summary={`${sortedSales.length.toLocaleString()} records`}
        columns={SALES_COLUMNS}
        visibleColumns={visibleColumns}
        onToggleColumn={toggleColumn}
        footer={
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span>Showing</span>
              <span className="font-semibold text-foreground font-mono tabular-nums">
                {sortedSales.length > 0 ? startIndex + 1 : 0}
              </span>
              <span>to</span>
              <span className="font-semibold text-foreground font-mono tabular-nums">
                {endIndex}
              </span>
              <span>of</span>
              <span className="font-semibold text-foreground font-mono tabular-nums">
                {sortedSales.length}
              </span>
              <span>transactions</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Rows per page:</span>
                <Select
                  value={pageSize.toString()}
                  onValueChange={(val) => {
                    setPageSize(Number(val));
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="h-8 min-h-0 w-[68px] text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 min-h-0 w-8 p-0"
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage(1)}
                  title="First page"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 min-h-0 w-8 p-0"
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  title="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>

                <span className="text-xs px-2 font-mono tabular-nums">
                  Page {validCurrentPage} of {totalPages}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 min-h-0 w-8 p-0"
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  title="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 min-h-0 w-8 p-0"
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  title="Last page"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        }
      >
        <Table>
          <SalesTableHeader
            visibleColumns={visibleColumns}
            sortField={sortField}
            sortDirection={sortDirection}
            onSort={handleSort}
          />
          <TableBody>
            {paginatedSales.map((sale) => (
              <SalesTableRow
                key={sale.id}
                sale={sale}
                visibleColumns={visibleColumns}
                canEditDates={canEditDates}
                isAdmin={isAdmin}
                formatCurrency={formatCurrency}
                onDateUpdate={handleDateUpdate}
                onPriceUpdate={handlePriceUpdate}
                onDelete={handleDelete}
                onUpdatePayment={setPaymentSale}
                onMarkAsPaid={handleMarkAsPaid}
              />
            ))}
          </TableBody>
        </Table>
      </DataTableShell>

      <UpdatePaymentModal
        open={!!paymentSale}
        onOpenChange={(open) => !open && setPaymentSale(null)}
        sale={paymentSale}
      />
    </>
  );
}
