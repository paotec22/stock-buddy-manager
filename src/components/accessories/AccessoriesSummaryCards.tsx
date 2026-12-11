import { AccessoryItem } from "@/types/accessories";
import { StatCard, StatCardGrid } from "@/components/shared";
import { Layers, PackageCheck, HelpCircle, AlertTriangle } from "lucide-react";

interface AccessoriesSummaryCardsProps {
  items: AccessoryItem[];
  selectedLocation: string;
  onFilterUnpriced?: () => void;
  onFilterLowStock?: () => void;
  activeFilter?: string | null;
}

export function AccessoriesSummaryCards({
  items,
  selectedLocation,
  onFilterUnpriced,
  onFilterLowStock,
  activeFilter,
}: AccessoriesSummaryCardsProps) {
  const totalParts = items.length;
  const totalUnits = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );

  const unpricedItems = items.filter(
    (item) =>
      item.price === null || item.price === undefined || Number(item.price) <= 0
  );

  const lowStockItems = items.filter(
    (item) => (Number(item.quantity) || 0) > 0 && (Number(item.quantity) || 0) < 5
  );
  const outOfStockItems = items.filter(
    (item) => (Number(item.quantity) || 0) === 0
  );
  const needRestock = lowStockItems.length + outOfStockItems.length;

  return (
    <StatCardGrid columns={4}>
      <StatCard
        label="Spare Part Types"
        value={totalParts}
        icon={<Layers className="h-4 w-4" />}
        tone="brand"
        meta={
          selectedLocation === "All Locations"
            ? "Across all branches"
            : `In ${selectedLocation} branch`
        }
      />

      <StatCard
        label="Total Units in Stock"
        value={totalUnits}
        icon={<PackageCheck className="h-4 w-4" />}
        tone="success"
        meta={
          outOfStockItems.length > 0
            ? `${outOfStockItems.length} out of stock`
            : "All parts in stock"
        }
      />

      <StatCard
        label="Unpriced Spares"
        value={unpricedItems.length}
        icon={<HelpCircle className="h-4 w-4" />}
        tone={unpricedItems.length > 0 ? "warning" : "neutral"}
        active={activeFilter === "unpriced"}
        onClick={onFilterUnpriced}
        meta={
          activeFilter === "unpriced"
            ? "Filter active (click to reset)"
            : "Variable / quoted on request"
        }
      />

      <StatCard
        label="Low Stock Alert"
        value={needRestock}
        icon={<AlertTriangle className="h-4 w-4" />}
        tone={needRestock > 0 ? "destructive" : "neutral"}
        active={activeFilter === "low_stock"}
        onClick={onFilterLowStock}
        meta={
          activeFilter === "low_stock"
            ? "Filter active (click to reset)"
            : "Fewer than 5 units left"
        }
      />
    </StatCardGrid>
  );
}
