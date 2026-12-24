import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { downloadCsvFile } from "@/utils/csvExport";
import { toast } from "sonner";
import { format } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ShoppingBag,
  TrendingUp,
  DollarSign,
  Plus,
  FileSpreadsheet,
  Boxes,
  Truck,
  Database,
  Loader2,
  Trash2,
} from "lucide-react";
import { formatCurrency } from "@/utils/formatters";
import { MobileFAB } from "@/components/MobileFAB";
import {
  PageHeader,
  PageToolbar,
  StatCard,
  StatCardGrid,
  DataTableShell,
  EmptyState,
  useColumnVisibility,
  type DataTableColumnDef,
} from "@/components/shared";
import {
  DEFAULT_ORGANIZATION,
  getOrganizationBranchNames,
} from "@/config/organization";
import {
  FINANCE_MIGRATION_FILE,
  RPC_MIGRATION_FILE,
  fetchCompanyAccounts,
  fetchStockPurchases,
  getFriendlyFinanceError,
  recordStockPurchaseAtomic,
  deleteStockPurchase,
  type StockPurchaseRecord,
} from "@/services/financeTables";
import { broadcastSync } from "@/lib/realtimeSync";
import { useUserRole } from "@/hooks/useUserRole";

export type { StockPurchaseRecord };

const BRANCH_NAMES = getOrganizationBranchNames();

const PURCHASE_COLUMNS: DataTableColumnDef[] = [
  { id: "date", label: "Date", locked: true },
  { id: "vendor", label: "Vendor", locked: true },
  { id: "item", label: "Item", locked: true },
  { id: "location", label: "Location", defaultVisible: false },
  { id: "unit_cost", label: "Unit Cost", defaultVisible: false },
  { id: "qty", label: "Qty", locked: true },
  { id: "total_cost", label: "Total Spend", locked: true },
  { id: "retail_price", label: "Retail Price", defaultVisible: false },
  { id: "margin", label: "Margin", locked: true },
  { id: "ref_account", label: "Ref & Account", defaultVisible: false },
];

export default function Purchases() {
  const queryClient = useQueryClient();
  const { isAdmin, isInventoryManager, isUploader } = useUserRole();
  const canUpdateRetailPrice = isAdmin || isInventoryManager || isUploader;

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [selectedVendorFilter, setSelectedVendorFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("history");

  const { visibleMap: visibleColumns, toggleColumn } = useColumnVisibility(
    "si_purchases_visible_columns",
    PURCHASE_COLUMNS
  );

  // New Purchase Modal state
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [vendorName, setVendorName] = useState("");
  const [itemName, setItemName] = useState("");
  const [selectedInventoryId, setSelectedInventoryId] = useState<string>("");
  const [unitCost, setUnitCost] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [retailPrice, setRetailPrice] = useState("");
  const [paymentAccount, setPaymentAccount] = useState("");
  const [invoiceRef, setInvoiceRef] = useState("");
  const [location, setLocation] = useState(DEFAULT_ORGANIZATION.defaultBranch);
  const [purchaseDate, setPurchaseDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [updateRetailPrice, setUpdateRetailPrice] = useState(false);

  // 1. Fetch Inventory for item picker
  const { data: inventoryList = [] } = useQuery({
    queryKey: ["inventoryForPurchases"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("inventory list")
        .select(`id, "Item Description", Price, Quantity, location`)
        .order("Item Description", { ascending: true });

      if (error) {
        console.error("Error fetching inventory for purchases:", error);
        return [];
      }
      return data || [];
    },
  });

  // 2. Fetch live Company Accounts for payment dropdown
  const { data: accountsResult } = useQuery({
    queryKey: ["companyAccounts"],
    queryFn: fetchCompanyAccounts,
  });
  const companyAccounts = accountsResult?.rows ?? [];

  // 3. Fetch live Stock Purchases from Supabase
  const {
    data: purchasesResult,
    isLoading: isLoadingPurchases,
    isError: isPurchasesError,
    error: purchasesError,
  } = useQuery({
    queryKey: ["stockPurchases"],
    queryFn: fetchStockPurchases,
  });

  const purchases = useMemo(() => purchasesResult?.rows ?? [], [purchasesResult?.rows]);
  const migrationRequired = Boolean(purchasesResult?.migrationRequired);

  // Unique vendors list
  const vendorsList = useMemo(() => {
    const set = new Set<string>();
    purchases.forEach((p) => set.add(p.vendor_name));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [purchases]);

  // Aggregate Metrics
  const totalPurchaseSpend = useMemo(
    () => purchases.reduce((acc, p) => acc + p.total_cost, 0),
    [purchases]
  );

  const totalItemsProcured = useMemo(
    () => purchases.reduce((acc, p) => acc + p.quantity, 0),
    [purchases]
  );

  const averageGrossMarginPct = useMemo(() => {
    if (purchases.length === 0) return 0;
    const margins = purchases.map((p) => {
      if (!p.retail_price || p.retail_price === 0) return 0;
      return ((p.retail_price - p.unit_cost_price) / p.retail_price) * 100;
    });
    const sum = margins.reduce((a, b) => a + b, 0);
    return Math.round(sum / purchases.length);
  }, [purchases]);

  // Vendor Spend Breakdown
  const vendorSpendLeaderboard = useMemo(() => {
    const map: Record<string, { totalSpend: number; count: number; itemsCount: number }> = {};
    purchases.forEach((p) => {
      if (!map[p.vendor_name]) {
        map[p.vendor_name] = { totalSpend: 0, count: 0, itemsCount: 0 };
      }
      map[p.vendor_name].totalSpend += p.total_cost;
      map[p.vendor_name].count += 1;
      map[p.vendor_name].itemsCount += p.quantity;
    });

    return Object.entries(map)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.totalSpend - a.totalSpend);
  }, [purchases]);

  // Filtered Purchases
  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        p.vendor_name.toLowerCase().includes(q) ||
        p.item_name.toLowerCase().includes(q) ||
        p.invoice_ref.toLowerCase().includes(q);
      const matchesLocation = selectedLocation === "all" || p.location === selectedLocation;
      const matchesVendor = selectedVendorFilter === "all" || p.vendor_name === selectedVendorFilter;
      return matchesSearch && matchesLocation && matchesVendor;
    });
  }, [purchases, searchQuery, selectedLocation, selectedVendorFilter]);

  const selectedInventoryItem = useMemo(
    () =>
      selectedInventoryId
        ? inventoryList.find((i: any) => i.id.toString() === selectedInventoryId) ?? null
        : null,
    [inventoryList, selectedInventoryId]
  );

  const handleInventorySelect = (invIdStr: string) => {
    setSelectedInventoryId(invIdStr);
    setUpdateRetailPrice(false);
    const item = inventoryList.find((i: any) => i.id.toString() === invIdStr);
    if (item) {
      setItemName(item["Item Description"]);
      if (item.Price) setRetailPrice(item.Price.toString());
      if (item.location) setLocation(item.location);
    }
  };

  const handleAddPurchase = async () => {
    const trimmedVendor = vendorName.trim();
    const trimmedItem = itemName.trim();
    const unitCostNum = parseFloat(unitCost);
    const qtyNum = parseInt(quantity, 10);

    if (!trimmedVendor || !trimmedItem || !Number.isFinite(unitCostNum) || unitCostNum < 0 || !Number.isFinite(qtyNum) || qtyNum <= 0) {
      toast.error("Please enter a valid vendor, item description, unit cost, and positive quantity.");
      return;
    }

    const totalCostNum = unitCostNum * qtyNum;
    const retailPriceNum = Math.max(0, parseFloat(retailPrice) || 0);
    const linkedInventoryId = selectedInventoryId ? parseInt(selectedInventoryId, 10) : null;

    setIsSaving(true);
    try {
      const result = await recordStockPurchaseAtomic(
        {
          vendor_name: trimmedVendor,
          item_name: trimmedItem,
          inventory_id: linkedInventoryId,
          unit_cost_price: unitCostNum,
          quantity: qtyNum,
          total_cost: totalCostNum,
          retail_price: retailPriceNum,
          payment_account: paymentAccount.trim() || "Bank Transfer",
          invoice_ref: invoiceRef.trim() || `INV-SUP-${Date.now().toString().slice(-5)}`,
          location,
          purchase_date: purchaseDate,
        },
        {
          updateRetailPrice: Boolean(
            linkedInventoryId && canUpdateRetailPrice && updateRetailPrice && retailPriceNum > 0
          ),
        }
      );

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["stockPurchases"] }),
        queryClient.invalidateQueries({ queryKey: ["inventoryForPurchases"] }),
        ...(result.inventoryRestocked
          ? [
              queryClient.invalidateQueries({ queryKey: ["inventory"] }),
              queryClient.invalidateQueries({ queryKey: ["dashboard-metrics"] }),
            ]
          : []),
      ]);
      broadcastSync(result.inventoryRestocked ? ["purchases", "inventory"] : ["purchases"], {
        queryClient,
      });

      if (result.inventoryRestocked) {
        const stockNote =
          result.newQuantity !== null
            ? `Showroom stock updated to ${result.newQuantity} units`
            : `Showroom stock increased by +${qtyNum}`;
        toast.success(
          result.priceUpdated
            ? `Purchase saved. ${stockNote} and retail price updated.`
            : `Purchase saved. ${stockNote}.`
        );
      } else if (result.usedFallback && linkedInventoryId) {
        toast.warning(
          `Purchase saved, but automatic stock restock requires running ${RPC_MIGRATION_FILE} in Supabase.`
        );
      } else {
        toast.success("Stock purchase saved to database.");
      }

      setIsPurchaseModalOpen(false);
      setVendorName("");
      setItemName("");
      setSelectedInventoryId("");
      setUnitCost("");
      setQuantity("1");
      setRetailPrice("");
      setInvoiceRef("");
      setPaymentAccount("");
      setUpdateRetailPrice(false);
    } catch (err) {
      toast.error(getFriendlyFinanceError(err, "Could not save stock purchase."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePurchase = async (purchaseId: string) => {
    try {
      await deleteStockPurchase(purchaseId);
      await queryClient.invalidateQueries({ queryKey: ["stockPurchases"] });
      broadcastSync(["purchases"], { queryClient });
      toast.success("Purchase record deleted.");
    } catch (err) {
      toast.error(getFriendlyFinanceError(err, "Could not delete purchase record."));
    }
  };

  const handleExportCSV = () => {
    if (filteredPurchases.length === 0) {
      toast.info("No purchase rows to export.");
      return;
    }
    const headers = [
      "Date",
      "Vendor / Supplier",
      "Item Description",
      "Unit Cost",
      "Qty",
      "Total Spend",
      "Retail Price",
      "Account",
      "Invoice Ref",
      "Location",
    ];
    const rows = filteredPurchases.map((p) => [
      p.purchase_date,
      p.vendor_name,
      p.item_name,
      p.unit_cost_price,
      p.quantity,
      p.total_cost,
      p.retail_price,
      p.payment_account,
      p.invoice_ref,
      p.location,
    ]);

    downloadCsvFile(
      `Stock_Purchases_Report_${format(new Date(), "yyyy-MM-dd")}.csv`,
      rows,
      headers
    );
    toast.success("Purchase report exported to CSV!");
  };

  const activeFilterCount =
    (selectedLocation !== "all" ? 1 : 0) + (selectedVendorFilter !== "all" ? 1 : 0);

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "user"]}>
      <div className="space-y-6 pb-24 sm:pb-12">
        <PageHeader
          title="Stock Purchases"
          meta={`${purchases.length} ${purchases.length === 1 ? "order" : "orders"}`}
          description="Log vendor stock bills, track procurement spend, and monitor markup margins."
          primaryAction={{
            label: "Record Purchase",
            icon: <Plus className="h-4 w-4" />,
            onClick: () => setIsPurchaseModalOpen(true),
          }}
          secondaryActions={[
            {
              label: "Export Purchases CSV",
              icon: <FileSpreadsheet className="h-4 w-4" />,
              onClick: handleExportCSV,
            },
          ]}
        />

        {migrationRequired && (
          <Alert className="border-warning/60 bg-warning/10 text-foreground">
            <Database className="h-4 w-4 text-foreground" />
            <AlertTitle className="text-xs font-bold uppercase tracking-wider">
              Database Migration Required
            </AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground mt-1">
              The <code>purchases</code> table is not created yet. Run{" "}
              <code>{FINANCE_MIGRATION_FILE}</code> in your Supabase Dashboard SQL Editor to
              enable live purchase tracking across all devices.
            </AlertDescription>
          </Alert>
        )}

        {isPurchasesError && (
          <Alert variant="destructive">
            <AlertTitle className="text-xs font-bold uppercase tracking-wider">
              Unable to load purchases
            </AlertTitle>
            <AlertDescription className="text-xs">
              {getFriendlyFinanceError(purchasesError, "Please check your connection and try again.")}
            </AlertDescription>
          </Alert>
        )}

        {/* KPI Cards */}
        <StatCardGrid columns={4}>
          <StatCard
            label="Total Spend"
            value={formatCurrency(totalPurchaseSpend)}
            meta="Across supplier orders"
            icon={<DollarSign className="h-4 w-4" />}
            tone="brand"
          />
          <StatCard
            label="Units Procured"
            value={`${totalItemsProcured.toLocaleString()} units`}
            meta="Physical stock acquired"
            icon={<Boxes className="h-4 w-4" />}
            tone="neutral"
          />
          <StatCard
            label="Avg Retail Margin"
            value={`${averageGrossMarginPct}%`}
            meta="Cost vs selling price"
            icon={<TrendingUp className="h-4 w-4" />}
            tone="success"
          />
          <StatCard
            label="Active Vendors"
            value={`${vendorsList.length}`}
            meta="Inventory suppliers"
            icon={<Truck className="h-4 w-4" />}
            tone="neutral"
          />
        </StatCardGrid>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="bg-muted/70 p-1 rounded-lg">
            <TabsTrigger value="history" className="text-xs font-semibold px-4">
              Purchase Log
            </TabsTrigger>
            <TabsTrigger value="vendors" className="text-xs font-semibold px-4">
              Top Vendors ({vendorSpendLeaderboard.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="history" className="space-y-4">
            <PageToolbar
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search vendor, item, or reference..."
              filters={
                <div className="hidden md:flex items-center gap-2">
                  <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                    <SelectTrigger className="h-9 min-h-0 w-[140px] text-sm bg-background">
                      <SelectValue placeholder="All Branches" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Locations</SelectItem>
                      {BRANCH_NAMES.map((branch) => (
                        <SelectItem key={branch} value={branch}>
                          {branch}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              }
              activeFilterCount={activeFilterCount}
              onClearFilters={() => {
                setSearchQuery("");
                setSelectedLocation("all");
                setSelectedVendorFilter("all");
              }}
              filterTitle="Filter Purchases"
              advancedFilters={
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Supplier / Vendor
                    </Label>
                    <Select
                      value={selectedVendorFilter}
                      onValueChange={setSelectedVendorFilter}
                    >
                      <SelectTrigger className="h-11 text-sm bg-background">
                        <SelectValue placeholder="All Vendors" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Vendors</SelectItem>
                        {vendorsList.map((vendor) => (
                          <SelectItem key={vendor} value={vendor}>
                            {vendor}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5 md:hidden">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Branch Location
                    </Label>
                    <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                      <SelectTrigger className="h-11 text-sm bg-background">
                        <SelectValue placeholder="All Locations" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Locations</SelectItem>
                        {BRANCH_NAMES.map((branch) => (
                          <SelectItem key={branch} value={branch}>
                            {branch}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              }
            />

            {isLoadingPurchases ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading purchase records...</span>
              </div>
            ) : filteredPurchases.length === 0 ? (
              <EmptyState
                icon={<ShoppingBag className="h-5 w-5" />}
                title={purchases.length === 0 ? "No purchases recorded yet" : "No matching purchases"}
                description={
                  purchases.length === 0
                    ? "Record your first supplier invoice to start tracking procurement spend and margins."
                    : "Try clearing your search or filters, or record a new vendor bill."
                }
                actionLabel="Record Purchase"
                onAction={() => setIsPurchaseModalOpen(true)}
              />
            ) : (
              <DataTableShell
                title="Purchase History"
                summary={`${filteredPurchases.length.toLocaleString()} orders`}
                columns={PURCHASE_COLUMNS}
                visibleColumns={visibleColumns}
                onToggleColumn={toggleColumn}
              >
                <Table>
                  <TableHeader className="sticky top-0 bg-card z-10 border-b border-border">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Date
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Vendor
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Item
                      </TableHead>
                      {visibleColumns.location && (
                        <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Location
                        </TableHead>
                      )}
                      {visibleColumns.unit_cost && (
                        <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Unit Cost
                        </TableHead>
                      )}
                      <TableHead className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Qty
                      </TableHead>
                      <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Total Spend
                      </TableHead>
                      {visibleColumns.retail_price && (
                        <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Retail Price
                        </TableHead>
                      )}
                      <TableHead className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Margin
                      </TableHead>
                      {visibleColumns.ref_account && (
                        <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Ref &amp; Account
                        </TableHead>
                      )}
                      {isAdmin && (
                        <TableHead className="w-10 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPurchases.map((purchase) => {
                      const margin =
                        purchase.retail_price > 0
                          ? Math.round(
                              ((purchase.retail_price - purchase.unit_cost_price) /
                                purchase.retail_price) *
                                100
                            )
                          : 0;
                      return (
                        <TableRow key={purchase.id} className="hover:bg-muted/40 transition-colors">
                          <TableCell className="py-3 text-xs whitespace-nowrap font-mono text-muted-foreground">
                            {purchase.purchase_date}
                          </TableCell>
                          <TableCell className="py-3 text-sm font-medium text-foreground">
                            {purchase.vendor_name}
                          </TableCell>
                          <TableCell className="py-3 text-sm text-foreground">
                            {purchase.item_name}
                            {!visibleColumns.location && (
                              <span className="text-[11px] text-muted-foreground block">
                                {purchase.location}
                              </span>
                            )}
                          </TableCell>
                          {visibleColumns.location && (
                            <TableCell className="py-3 text-xs">
                              <Badge variant="outline">{purchase.location}</Badge>
                            </TableCell>
                          )}
                          {visibleColumns.unit_cost && (
                            <TableCell className="py-3 text-xs font-mono text-right tabular-nums">
                              {formatCurrency(purchase.unit_cost_price)}
                            </TableCell>
                          )}
                          <TableCell className="py-3 text-xs font-mono font-semibold text-center tabular-nums">
                            {purchase.quantity}
                          </TableCell>
                          <TableCell className="py-3 text-sm font-mono font-semibold text-right text-foreground whitespace-nowrap tabular-nums">
                            {formatCurrency(purchase.total_cost)}
                          </TableCell>
                          {visibleColumns.retail_price && (
                            <TableCell className="py-3 text-xs font-mono text-right text-success tabular-nums">
                              {purchase.retail_price > 0
                                ? formatCurrency(purchase.retail_price)
                                : "N/A"}
                            </TableCell>
                          )}
                          <TableCell className="py-3 text-center">
                            <Badge className="bg-success/15 text-success border border-success/25 hover:bg-success/20 text-[11px] font-mono">
                              {margin}%
                            </Badge>
                          </TableCell>
                          {visibleColumns.ref_account && (
                            <TableCell className="py-3 text-xs text-muted-foreground">
                              <div className="font-mono text-[11px]">{purchase.invoice_ref}</div>
                              <div className="text-[11px]">{purchase.payment_account}</div>
                            </TableCell>
                          )}
                          {isAdmin && (
                            <TableCell className="py-3 text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                aria-label="Delete purchase"
                                onClick={() => handleDeletePurchase(purchase.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </DataTableShell>
            )}
          </TabsContent>

          <TabsContent value="vendors">
            <Card className="p-4 sm:p-5 border-border">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                  <Truck className="h-4 w-4 text-primary" />
                  Supplier Spend Breakdown
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Procurement volume and total spend ranked by supplier.
                </p>
              </div>
              {vendorSpendLeaderboard.length === 0 ? (
                <EmptyState
                  icon={<Truck className="h-5 w-5" />}
                  title="No supplier stats yet"
                  description="Record stock purchases to see vendor spend rankings here."
                  actionLabel="Record Purchase"
                  onAction={() => setIsPurchaseModalOpen(true)}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {vendorSpendLeaderboard.map((v, i) => (
                    <div
                      key={v.name}
                      className="p-3.5 border border-border rounded-xl bg-card space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Rank #{i + 1}
                          </span>
                          <h3 className="font-semibold text-foreground text-sm mt-0.5">{v.name}</h3>
                        </div>
                        <Badge variant="outline" className="text-xs font-mono">
                          {v.count} {v.count === 1 ? "order" : "orders"}
                        </Badge>
                      </div>
                      <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">
                          {v.itemsCount.toLocaleString()} units
                        </span>
                        <span className="font-bold font-mono text-sm text-brand-deep dark:text-primary tabular-nums">
                          {formatCurrency(v.totalSpend)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>

        {/* Record Purchase Modal */}
        <Dialog open={isPurchaseModalOpen} onOpenChange={setIsPurchaseModalOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Record Stock Purchase</DialogTitle>
              <DialogDescription>
                Log inventory acquisitions to track supplier spend and cost price history.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <Label className="text-xs font-medium text-muted-foreground">
                  Supplier / Vendor Name
                </Label>
                <Input
                  placeholder="e.g. Lagos Solar Wholesalers Ltd"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="text-xs font-medium text-muted-foreground">
                  Select Showroom Item (Optional)
                </Label>
                <Select value={selectedInventoryId} onValueChange={handleInventorySelect}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Choose existing inventory item" />
                  </SelectTrigger>
                  <SelectContent>
                    {inventoryList.map((item: any) => (
                      <SelectItem key={item.id} value={item.id.toString()}>
                        {item["Item Description"]} ({item.location})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedInventoryItem && (
                  <div className="mt-2 rounded-lg border border-border bg-muted/40 p-2.5 space-y-2 text-xs">
                    <p className="text-muted-foreground">
                      Stock on hand:{" "}
                      <span className="font-semibold text-foreground tabular-nums">
                        {Number(selectedInventoryItem.Quantity || 0)}
                      </span>
                      {" → "}
                      <span className="font-semibold text-success tabular-nums">
                        {Number(selectedInventoryItem.Quantity || 0) +
                          Math.max(0, parseInt(quantity, 10) || 0)}{" "}
                        units
                      </span>{" "}
                      after saving.
                    </p>
                    {canUpdateRetailPrice && (
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <Checkbox
                          checked={updateRetailPrice}
                          onCheckedChange={(checked) => setUpdateRetailPrice(Boolean(checked))}
                        />
                        <span className="text-foreground">
                          Also update showroom retail price to{" "}
                          {formatCurrency(Math.max(0, parseFloat(retailPrice) || 0))}
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </div>

              <div>
                <Label className="text-xs font-medium text-muted-foreground">
                  Item Description / Name
                </Label>
                <Input
                  placeholder="e.g. 5KVA Inverter Battery Pack"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs font-medium text-muted-foreground">
                    Unit Cost ({DEFAULT_ORGANIZATION.defaultCurrency.symbol})
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="320000"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-muted-foreground">Qty</Label>
                  <Input
                    type="number"
                    min="1"
                    placeholder="10"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-muted-foreground">
                    Retail Price ({DEFAULT_ORGANIZATION.defaultCurrency.symbol})
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="450000"
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="p-3 bg-muted/50 rounded-lg flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">Calculated Total Spend:</span>
                <span className="font-bold font-mono text-sm text-brand-deep dark:text-primary">
                  {formatCurrency((parseFloat(unitCost) || 0) * (parseInt(quantity, 10) || 0))}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium text-muted-foreground">
                    Payment Account
                  </Label>
                  {companyAccounts.length > 0 ? (
                    <Select value={paymentAccount} onValueChange={setPaymentAccount}>
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Choose account" />
                      </SelectTrigger>
                      <SelectContent>
                        {companyAccounts.map((acc) => (
                          <SelectItem key={acc.id} value={acc.name}>
                            {acc.name}
                          </SelectItem>
                        ))}
                        <SelectItem value="Cash">Cash</SelectItem>
                        <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      placeholder="e.g. Bank Transfer, Cash"
                      value={paymentAccount}
                      onChange={(e) => setPaymentAccount(e.target.value)}
                      className="mt-1"
                    />
                  )}
                </div>
                <div>
                  <Label className="text-xs font-medium text-muted-foreground">Location</Label>
                  <Select value={location} onValueChange={setLocation}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BRANCH_NAMES.map((branch) => (
                        <SelectItem key={branch} value={branch}>
                          {branch}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium text-muted-foreground">
                    Supplier Invoice Ref
                  </Label>
                  <Input
                    placeholder="e.g. LSW-2026-091"
                    value={invoiceRef}
                    onChange={(e) => setInvoiceRef(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-muted-foreground">
                    Purchase Date
                  </Label>
                  <Input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsPurchaseModalOpen(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={handleAddPurchase} disabled={isSaving || migrationRequired}>
                {isSaving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                Save Stock Purchase
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <MobileFAB
          primaryAction={{
            label: "Record Purchase",
            icon: Plus,
            onClick: () => setIsPurchaseModalOpen(true),
            shortcut: "⌘⇧N",
          }}
        />
      </div>
    </RoleProtectedRoute>
  );
}
