import { useState } from "react";
import { InventoryItem } from "@/utils/inventoryUtils";
import { formatCurrency } from "@/utils/formatters";
import { getStockStatus, StockStatus } from "@/components/ui/status-badge";
import { StatCard, StatCardGrid } from "@/components/shared";
import { Package, AlertTriangle, Eye, EyeOff, CheckCircle2, XCircle } from "lucide-react";

interface InventoryGrandTotalProps {
  items: InventoryItem[];
  selectedLocation: string;
  onStatusClick?: (status: StockStatus) => void;
  selectedStatus?: StockStatus | null;
}

export function InventoryGrandTotal({
  items,
  selectedLocation,
  onStatusClick,
  selectedStatus,
}: InventoryGrandTotalProps) {
  const [showValue, setShowValue] = useState(false);

  if (items.length === 0) return null;

  const grandTotal = items.reduce(
    (sum, item) => sum + (item.Price || 0) * (item.Quantity || 0),
    0
  );

  let inStock = 0;
  let lowStock = 0;
  let outOfStock = 0;

  items.forEach((item) => {
    const status = getStockStatus(item.Quantity || 0);
    if (status === "in-stock") inStock++;
    else if (status === "low-stock") lowStock++;
    else if (status === "out-of-stock") outOfStock++;
  });

  return (
    <StatCardGrid columns={4}>
      <StatCard
        label="Branch Valuation"
        value={
          <button
            type="button"
            onClick={() => setShowValue((prev) => !prev)}
            className="inline-flex items-center gap-2 text-left hover:opacity-80 transition-opacity"
            title={showValue ? "Hide valuation" : "Show valuation"}
          >
            <span>{showValue ? formatCurrency(grandTotal) : "••••••••"}</span>
            {showValue ? (
              <EyeOff className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Eye className="h-4 w-4 text-brand-deep dark:text-primary" />
            )}
          </button>
        }
        icon={<Package className="h-4 w-4" />}
        tone="brand"
        meta={`${items.length} SKUs in ${selectedLocation}`}
      />

      <StatCard
        label="Healthy Stock"
        value={inStock}
        icon={<CheckCircle2 className="h-4 w-4" />}
        tone="success"
        active={selectedStatus === "in-stock"}
        onClick={() => onStatusClick?.("in-stock")}
        meta={selectedStatus === "in-stock" ? "Filter active (click to reset)" : "Click to filter in-stock"}
      />

      <StatCard
        label="Low Stock"
        value={lowStock}
        icon={<AlertTriangle className="h-4 w-4" />}
        tone={lowStock > 0 ? "warning" : "neutral"}
        active={selectedStatus === "low-stock"}
        onClick={() => onStatusClick?.("low-stock")}
        meta={lowStock > 0 ? `${lowStock} need reorder` : "No items below threshold"}
      />

      <StatCard
        label="Out of Stock"
        value={outOfStock}
        icon={<XCircle className="h-4 w-4" />}
        tone={outOfStock > 0 ? "destructive" : "neutral"}
        active={selectedStatus === "out-of-stock"}
        onClick={() => onStatusClick?.("out-of-stock")}
        meta={outOfStock > 0 ? "Click to filter depleted items" : "Zero stockouts"}
      />
    </StatCardGrid>
  );
}
