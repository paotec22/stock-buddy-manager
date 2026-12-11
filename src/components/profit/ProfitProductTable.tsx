import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTableShell, useColumnVisibility, type DataTableColumnDef } from "@/components/shared";
import { formatCurrency } from "@/utils/formatters";
import {
  Search,
  Pencil,
  PlusCircle,
  ArrowUpDown,
  CheckCircle2,
} from "lucide-react";
import type { ProductProfitRow } from "@/utils/profitUtils";

interface ProfitProductTableProps {
  products: ProductProfitRow[];
  activeTab: string;
  onActiveTabChange: (tab: string) => void;
  onEditCost: (product: ProductProfitRow) => void;
}

type SortField =
  | "itemName"
  | "totalQuantity"
  | "avgSalePrice"
  | "unitCost"
  | "totalRevenue"
  | "totalCost"
  | "totalGrossProfit"
  | "marginPct";

const PROFIT_COLUMNS: DataTableColumnDef[] = [
  { id: "product", label: "Product", locked: true },
  { id: "qty", label: "Qty Sold", defaultVisible: true },
  { id: "avg_price", label: "Avg Sale Price", defaultVisible: false },
  { id: "unit_cost", label: "Unit Cost", defaultVisible: true },
  { id: "profit_unit", label: "Profit / Unit", defaultVisible: false },
  { id: "revenue", label: "Total Revenue", defaultVisible: true },
  { id: "profit", label: "Total Profit", defaultVisible: true },
  { id: "margin", label: "Margin %", defaultVisible: true },
  { id: "status", label: "Cost Status", defaultVisible: false },
];

export function ProfitProductTable({
  products,
  activeTab,
  onActiveTabChange,
  onEditCost,
}: ProfitProductTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>("totalGrossProfit");
  const [sortAsc, setSortAsc] = useState(false);

  const { visibleMap, toggleColumn } = useColumnVisibility(
    "si_profit_visible_columns",
    PROFIT_COLUMNS
  );

  const uncostedCount = useMemo(
    () => products.filter((p) => !p.hasCost).length,
    [products]
  );
  const lowMarginCount = useMemo(
    () => products.filter((p) => p.hasCost && p.marginPct < 15).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    let list = products;

    if (activeTab === "needs_cost") {
      list = list.filter((p) => !p.hasCost);
    } else if (activeTab === "top_drivers") {
      list = list.filter((p) => p.hasCost && p.totalGrossProfit > 0);
    } else if (activeTab === "low_margin") {
      list = list.filter((p) => p.hasCost && p.marginPct < 15);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (p) =>
          p.itemName.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q)
      );
    }

    const sorted = [...list].sort((a, b) => {
      const valA: any = a[sortField];
      const valB: any = b[sortField];

      if (typeof valA === "string") {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? valA - valB : valB - valA;
    });

    return sorted;
  }, [products, activeTab, searchTerm, sortField, sortAsc]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs value={activeTab} onValueChange={onActiveTabChange} className="w-full sm:w-auto">
          <TabsList className="h-10 p-1 bg-secondary rounded-xl grid grid-cols-2 sm:flex sm:w-auto gap-1 border border-border">
            <TabsTrigger value="all" className="rounded-lg text-xs font-medium min-h-[32px]">
              All Products ({products.length})
            </TabsTrigger>
            <TabsTrigger value="needs_cost" className="rounded-lg text-xs font-medium min-h-[32px]">
              Needs Cost
              {uncostedCount > 0 && (
                <span className="ml-1.5 inline-flex items-center rounded bg-[#F5A623] px-1.5 py-0.5 text-[10px] font-bold text-[#0F172A] tabular-nums">
                  {uncostedCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="top_drivers"
              className="rounded-lg text-xs font-medium min-h-[32px] hidden sm:inline-flex"
            >
              Top Profit Drivers
            </TabsTrigger>
            <TabsTrigger
              value="low_margin"
              className="rounded-lg text-xs font-medium min-h-[32px] hidden sm:inline-flex"
            >
              Low Margin ({lowMarginCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-[260px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search product or location..."
            className="pl-9 h-10 bg-card border-border text-xs sm:text-sm"
          />
        </div>
      </div>

      <DataTableShell
        title="Product Profitability & Unit Economics"
        summary={`${filteredProducts.length} products`}
        columns={PROFIT_COLUMNS}
        visibleColumns={visibleMap}
        onToggleColumn={toggleColumn}
      >
        <table className="w-full text-xs sm:text-sm min-w-[720px]">
          <thead>
            <tr className="border-b border-border bg-secondary/90 text-muted-foreground text-xs font-semibold">
              <th
                onClick={() => handleSort("itemName")}
                className="text-left py-3 px-4 cursor-pointer hover:text-foreground"
              >
                <div className="flex items-center gap-1">
                  Product Description
                  <ArrowUpDown className="h-3 w-3 opacity-60" />
                </div>
              </th>
              {visibleMap.qty && (
                <th
                  onClick={() => handleSort("totalQuantity")}
                  className="text-right py-3 px-3 cursor-pointer hover:text-foreground"
                >
                  <div className="flex items-center justify-end gap-1">
                    Qty Sold
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </div>
                </th>
              )}
              {visibleMap.avg_price && (
                <th
                  onClick={() => handleSort("avgSalePrice")}
                  className="text-right py-3 px-3 cursor-pointer hover:text-foreground"
                >
                  <div className="flex items-center justify-end gap-1">
                    Avg Price
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </div>
                </th>
              )}
              {visibleMap.unit_cost && (
                <th
                  onClick={() => handleSort("unitCost")}
                  className="text-right py-3 px-3 cursor-pointer hover:text-foreground"
                >
                  <div className="flex items-center justify-end gap-1">
                    Unit Cost
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </div>
                </th>
              )}
              {visibleMap.profit_unit && (
                <th className="text-right py-3 px-3">Profit / Unit</th>
              )}
              {visibleMap.revenue && (
                <th
                  onClick={() => handleSort("totalRevenue")}
                  className="text-right py-3 px-3 cursor-pointer hover:text-foreground"
                >
                  <div className="flex items-center justify-end gap-1">
                    Total Revenue
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </div>
                </th>
              )}
              {visibleMap.profit && (
                <th
                  onClick={() => handleSort("totalGrossProfit")}
                  className="text-right py-3 px-3 cursor-pointer hover:text-foreground"
                >
                  <div className="flex items-center justify-end gap-1">
                    Total Profit
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </div>
                </th>
              )}
              {visibleMap.margin && (
                <th
                  onClick={() => handleSort("marginPct")}
                  className="text-center py-3 px-3 cursor-pointer hover:text-foreground"
                >
                  <div className="flex items-center justify-center gap-1">
                    Margin %
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </div>
                </th>
              )}
              {visibleMap.status && (
                <th className="text-center py-3 px-4">Cost Status</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-muted-foreground text-sm">
                  No products found matching your current filters.
                </td>
              </tr>
            ) : (
              filteredProducts.map((p) => {
                const isProfitable = p.totalGrossProfit >= 0;
                return (
                  <tr
                    key={p.key}
                    className="hover:bg-secondary/40 transition-colors group"
                  >
                    <td className="py-3 px-4 font-medium">
                      <div className="font-semibold text-foreground max-w-[260px] truncate">
                        {p.itemName}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                        <span>{p.location}</span>
                        {p.receivables > 0 && (
                          <span className="inline-flex items-center rounded bg-[#F5A623] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F172A] tabular-nums">
                            {formatCurrency(p.receivables)} unpaid
                          </span>
                        )}
                      </div>
                    </td>

                    {visibleMap.qty && (
                      <td className="py-3 px-3 text-right font-medium text-foreground tabular-nums">
                        {p.totalQuantity}
                      </td>
                    )}

                    {visibleMap.avg_price && (
                      <td className="py-3 px-3 text-right text-muted-foreground tabular-nums">
                        {formatCurrency(p.avgSalePrice)}
                      </td>
                    )}

                    {visibleMap.unit_cost && (
                      <td className="py-3 px-3 text-right">
                        {p.hasCost ? (
                          <button
                            type="button"
                            onClick={() => onEditCost(p)}
                            className="inline-flex items-center gap-1 font-medium text-brand-deep dark:text-primary hover:underline hover:bg-brand-tint/30 px-1.5 py-0.5 rounded transition-colors tabular-nums"
                            title="Click to edit unit cost"
                          >
                            <span>{formatCurrency(p.unitCost)}</span>
                            <Pencil className="h-3 w-3 opacity-60" />
                          </button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => onEditCost(p)}
                            className="h-8 text-xs bg-[#F5A623] hover:bg-[#F5A623]/90 text-[#0F172A] font-semibold px-2.5"
                          >
                            <PlusCircle className="h-3 w-3 mr-1" />
                            Set Cost
                          </Button>
                        )}
                      </td>
                    )}

                    {visibleMap.profit_unit && (
                      <td className="py-3 px-3 text-right tabular-nums">
                        {p.hasCost ? (
                          <span
                            className={
                              p.profitPerUnit >= 0
                                ? "text-success font-medium"
                                : "text-destructive font-medium"
                            }
                          >
                            {formatCurrency(p.profitPerUnit)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            Cost pending
                          </span>
                        )}
                      </td>
                    )}

                    {visibleMap.revenue && (
                      <td className="py-3 px-3 text-right font-medium text-foreground tabular-nums">
                        {formatCurrency(p.totalRevenue)}
                      </td>
                    )}

                    {visibleMap.profit && (
                      <td className="py-3 px-3 text-right tabular-nums">
                        {p.hasCost ? (
                          <span
                            className={`font-bold ${
                              isProfitable ? "text-success" : "text-destructive"
                            }`}
                          >
                            {formatCurrency(p.totalGrossProfit)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded bg-[#F5A623] px-1.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                            Pending Cost
                          </span>
                        )}
                      </td>
                    )}

                    {visibleMap.margin && (
                      <td className="py-3 px-3 text-center">
                        {p.hasCost ? (
                          <Badge
                            variant="outline"
                            className={`text-xs font-semibold tabular-nums ${
                              p.marginPct >= 30
                                ? "bg-success/10 text-success border-success/25"
                                : p.marginPct >= 15
                                  ? "bg-brand-tint/35 text-brand-deep dark:text-primary border-primary/25"
                                  : p.marginPct >= 0
                                    ? "bg-[#F5A623] text-[#0F172A] border-[#F5A623]"
                                    : "bg-destructive/10 text-destructive border-destructive/25"
                            }`}
                          >
                            {p.marginPct.toFixed(1)}%
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-xs bg-secondary text-muted-foreground border-border"
                          >
                            Uncalculated
                          </Badge>
                        )}
                      </td>
                    )}

                    {visibleMap.status && (
                      <td className="py-3 px-4 text-center">
                        {p.hasCost ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-xs text-success font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Costed
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onEditCost(p)}
                              className="h-7 w-7 opacity-70 hover:opacity-100"
                              title="Edit purchase cost"
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => onEditCost(p)}
                            className="h-8 text-xs bg-[#F5A623] hover:bg-[#F5A623]/90 text-[#0F172A] font-semibold px-2.5"
                          >
                            Set Cost
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
