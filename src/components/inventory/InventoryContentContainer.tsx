import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { InventoryItem } from "@/utils/inventoryUtils";
import { InventorySubNav } from "@/components/inventory/InventorySubNav";
import { AddInventoryForm } from "@/components/inventory/AddInventoryForm";
import { BulkUploadModal } from "@/components/inventory/BulkUploadModal";
import { InventoryTable } from "@/components/inventory/InventoryTable";
import { InventoryGrandTotal } from "./InventoryGrandTotal";
import { useOfflineInventoryOperations } from "@/hooks/useOfflineInventoryOperations";
import { StockStatus, getStockStatus } from "@/components/ui/status-badge";
import { exportInventoryReport } from "@/utils/inventoryExport";
import { InventoryExportModal } from "@/components/inventory/InventoryExportModal";
import { MobileFAB } from "@/components/MobileFAB";
import { PageHeader, PageToolbar, EmptyState } from "@/components/shared";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Plus, Upload, Download, Package, MapPin, WifiOff, CloudOff } from "lucide-react";
import { toast } from "sonner";

const LOCATIONS = ["Ikeja", "Cement", "Uyo"];

interface InventoryContentContainerProps {
  inventoryItems: InventoryItem[];
  selectedLocation: string;
  setSelectedLocation: (location: string) => void;
  refetch: () => void;
  isOffline?: boolean;
}

export function InventoryContentContainer({
  inventoryItems,
  selectedLocation,
  setSelectedLocation,
  refetch,
  isOffline = false,
}: InventoryContentContainerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StockStatus | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "add") {
      setShowAddForm(true);
      setSearchParams({}, { replace: true });
    } else if (action === "upload") {
      setShowBulkUpload(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const {
    handlePriceEdit,
    handleQuantityEdit,
    handleDescriptionEdit,
    handleDelete,
    pendingCount,
  } = useOfflineInventoryOperations(refetch);

  const handleStatusFilter = (status: StockStatus) => {
    setStatusFilter(statusFilter === status ? null : status);
  };

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const queryTokens = normalizedQuery
    ? normalizedQuery.split(/\s+/).filter(Boolean)
    : [];

  const filteredItems = inventoryItems.filter((item) => {
    const matchesSearch =
      queryTokens.length > 0
        ? (() => {
            const idMatch =
              String(item.id) === normalizedQuery ||
              `#${item.id}` === normalizedQuery;
            if (idMatch) return true;

            const haystack = [
              item["Item Description"] || "",
              ...(Array.isArray(item.features) ? item.features : []),
            ]
              .join(" ")
              .toLowerCase();

            return queryTokens.every((token) => haystack.includes(token));
          })()
        : true;

    const matchesStatus = statusFilter
      ? getStockStatus(item.Quantity || 0) === statusFilter
      : true;

    return matchesSearch && matchesStatus;
  });

  const activeFilterCount = statusFilter ? 1 : 0;

  return (
    <div className="space-y-6 fade-in pb-6">
      <PageHeader
        title="Inventory"
        meta={
          <span className="inline-flex items-center gap-2 flex-wrap">
            <span>
              {filteredItems.length !== inventoryItems.length
                ? `${filteredItems.length} of ${inventoryItems.length} items`
                : `${inventoryItems.length} items`}{" "}
              · {selectedLocation}
            </span>
            {isOffline && (
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold bg-warning text-warning-foreground">
                <WifiOff className="h-3 w-3" />
                Offline
              </span>
            )}
            {pendingCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold bg-warning text-warning-foreground">
                <CloudOff className="h-3 w-3" />
                {pendingCount} pending sync
              </span>
            )}
          </span>
        }
        description="Track branch stock counts, unit pricing, and reorder thresholds."
        primaryAction={{
          label: "Add Item",
          icon: <Plus className="h-4 w-4" />,
          onClick: () => setShowAddForm(true),
        }}
        secondaryActions={[
          {
            label: "Bulk Upload CSV",
            icon: <Upload className="h-4 w-4" />,
            onClick: () => setShowBulkUpload(true),
          },
          {
            label: "Export Report",
            icon: <Download className="h-4 w-4" />,
            onClick: () => setShowExportModal(true),
          },
        ]}
      >
        <InventorySubNav activeTab="inventory" />
      </PageHeader>

      <InventoryGrandTotal
        items={inventoryItems}
        selectedLocation={selectedLocation}
        onStatusClick={handleStatusFilter}
        selectedStatus={statusFilter}
      />

      <PageToolbar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search description, SKU, or specs..."
        filters={
          <Select value={selectedLocation} onValueChange={setSelectedLocation}>
            <SelectTrigger
              aria-label="Select branch location"
              className="w-full sm:w-40 h-10 bg-card border-border"
            >
              <MapPin className="h-3.5 w-3.5 text-muted-foreground mr-1.5 shrink-0" />
              <SelectValue placeholder="Location" />
            </SelectTrigger>
            <SelectContent>
              {LOCATIONS.map((location) => (
                <SelectItem key={location} value={location}>
                  {location}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        activeFilterCount={activeFilterCount}
        onClearFilters={() => setStatusFilter(null)}
        advancedFilters={
          <div className="space-y-3">
            <Label className="text-xs font-semibold text-foreground">
              Stock status
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: null, label: "All statuses" },
                  { id: "in-stock", label: "In Stock" },
                  { id: "low-stock", label: "Low Stock" },
                  { id: "out-of-stock", label: "Out of Stock" },
                ] as { id: StockStatus | null; label: string }[]
              ).map((opt) => (
                <Button
                  key={opt.label}
                  type="button"
                  variant={statusFilter === opt.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter(opt.id)}
                  className="justify-start"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>
        }
      />

      {filteredItems.length > 0 ? (
        <InventoryTable
          items={filteredItems}
          onPriceEdit={handlePriceEdit}
          onQuantityEdit={handleQuantityEdit}
          onDescriptionEdit={handleDescriptionEdit}
          onDelete={handleDelete}
        />
      ) : (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title={
            normalizedQuery
              ? `No matches for "${searchTerm.trim()}"`
              : statusFilter
                ? `No ${statusFilter.replace("-", " ")} items in ${selectedLocation}`
                : `No inventory items in ${selectedLocation} yet`
          }
          description={
            normalizedQuery || statusFilter
              ? "Try clearing your search or status filter."
              : "Add your first product or import a CSV spreadsheet to populate this branch."
          }
          actionLabel={
            normalizedQuery || statusFilter ? "Clear filters" : "Add Item"
          }
          onAction={() => {
            if (normalizedQuery || statusFilter) {
              setSearchTerm("");
              setStatusFilter(null);
            } else {
              setShowAddForm(true);
            }
          }}
        />
      )}

      <InventoryExportModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
        onExport={async (range) => {
          try {
            const count = await exportInventoryReport(
              filteredItems,
              selectedLocation,
              range
            );
            toast.success(`Exported ${count} item${count === 1 ? "" : "s"}`);
          } catch (e) {
            console.error(e);
            toast.error("Failed to export inventory");
          }
        }}
      />

      <AddInventoryForm open={showAddForm} onOpenChange={setShowAddForm} />

      <BulkUploadModal
        open={showBulkUpload}
        onOpenChange={setShowBulkUpload}
        defaultLocation={selectedLocation}
        onDataUpload={() => {
          refetch();
          setShowBulkUpload(false);
        }}
      />

      <MobileFAB
        primaryAction={{
          label: "Add Item",
          icon: Plus,
          onClick: () => setShowAddForm(true),
          shortcut: "⌘⇧N",
        }}
        tourId="fab"
      />
    </div>
  );
}
