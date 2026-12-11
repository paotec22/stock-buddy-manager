import { Package, Camera, TrendingUp, AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatCurrency } from "@/utils/formatters";
import { StatCard, StatCardGrid } from "@/components/shared";
import { StockFilter } from "./CatalogueTypes";

interface CatalogueStatsProps {
  total: number;
  withImages: number;
  inStockCount: number;
  lowStockCount: number;
  maxPrice: number;
  onlyWithImages: boolean;
  onToggleOnlyWithImages: () => void;
  stockFilter: StockFilter;
  onSetStockFilter: (filter: StockFilter) => void;
}

export function CatalogueStats({
  total,
  withImages,
  inStockCount,
  lowStockCount,
  maxPrice,
  onlyWithImages,
  onToggleOnlyWithImages,
  stockFilter,
  onSetStockFilter,
}: CatalogueStatsProps) {
  const photoPercentage = total > 0 ? Math.round((withImages / total) * 100) : 0;
  const inStockPercentage = total > 0 ? Math.round((inStockCount / total) * 100) : 0;

  return (
    <StatCardGrid columns={4} className="hidden md:grid print:hidden">
      <StatCard
        label="Total Inventory"
        value={total}
        meta="items listed"
        icon={<Package className="h-4 w-4" />}
        tone="brand"
        active={stockFilter === "all" && !onlyWithImages}
        onClick={() => {
          onSetStockFilter("all");
          if (onlyWithImages) onToggleOnlyWithImages();
        }}
      />

      <StatCard
        label="Available Stock"
        value={inStockCount}
        meta={`${inStockPercentage}% ready`}
        icon={<CheckCircle2 className="h-4 w-4" />}
        tone="success"
        active={stockFilter === "in_stock"}
        onClick={() =>
          onSetStockFilter(stockFilter === "in_stock" ? "all" : "in_stock")
        }
      />

      <StatCard
        label="Photo Coverage"
        value={withImages}
        meta={`${photoPercentage}% illustrated`}
        icon={<Camera className="h-4 w-4" />}
        tone="brand"
        active={onlyWithImages}
        onClick={onToggleOnlyWithImages}
      />

      <StatCard
        label={lowStockCount > 0 ? "Low Stock Alert" : "Top Value"}
        value={lowStockCount > 0 ? lowStockCount : formatCurrency(maxPrice)}
        meta={lowStockCount > 0 ? "needs restock" : "highest priced item"}
        icon={
          lowStockCount > 0 ? (
            <AlertTriangle className="h-4 w-4" />
          ) : (
            <TrendingUp className="h-4 w-4" />
          )
        }
        tone={lowStockCount > 0 ? "warning" : "neutral"}
        active={stockFilter === "low_stock"}
        onClick={() =>
          onSetStockFilter(stockFilter === "low_stock" ? "all" : "low_stock")
        }
      />
    </StatCardGrid>
  );
}
