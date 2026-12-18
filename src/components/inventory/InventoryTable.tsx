import { useState, useMemo } from "react";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InventoryTableActions } from "./table/InventoryTableActions";
import { InventoryItem } from "@/utils/inventoryUtils";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { formatCurrency } from "@/utils/formatters";
import { StatusBadge, getStockStatus } from "@/components/ui/status-badge";
import { InventoryImageCell } from "./InventoryImageCell";
import { InventoryMobileCard } from "./table/InventoryMobileCard";
import { InventoryMobileRow } from "./table/InventoryMobileRow";
import { InventoryItemEditDialog } from "./table/InventoryItemEditDialog";
import { InventoryItemSelector } from "./table/InventoryItemSelector";
import { DataTableShell, DataTableColumnDef, useColumnVisibility } from "@/components/shared";
import { broadcastSync } from "@/lib/realtimeSync";
import { cn } from "@/lib/utils";
import {
  LayoutGrid,
  List,
  ArrowUpDown,
  Trash2,
  Edit2,
  Check,
  Minus,
  MoreHorizontal,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export interface InventoryTableProps {
  items: InventoryItem[];
  onPriceEdit: (item: InventoryItem, newPrice: number) => Promise<void>;
  onQuantityEdit: (item: InventoryItem, newQuantity: number) => Promise<void>;
  onDescriptionEdit: (item: InventoryItem, newDescription: string) => Promise<void>;
  onDelete: (item: InventoryItem) => Promise<void>;
}

const INVENTORY_COLUMNS: DataTableColumnDef[] = [
  { id: "description", label: "Item Description", defaultVisible: true, locked: true },
  { id: "status", label: "Status", defaultVisible: true },
  { id: "qty", label: "Qty", defaultVisible: true },
  { id: "price", label: "Unit Price", defaultVisible: true },
  { id: "total", label: "Line Value", defaultVisible: false },
];

export function InventoryTable({
  items,
  onPriceEdit,
  onQuantityEdit,
  onDescriptionEdit,
  onDelete,
}: InventoryTableProps) {
  const [editingPrice, setEditingPrice] = useState<{ [key: string]: boolean }>({});
  const [editingQuantity, setEditingQuantity] = useState<{ [key: string]: boolean }>({});
  const [editingDescription, setEditingDescription] = useState<{ [key: string]: boolean }>({});
  const [selectedItems, setSelectedItems] = useState<number[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [mobileViewMode, setMobileViewMode] = useState<"cards" | "compact">("cards");
  const [sortBy, setSortBy] = useState<string>("default");
  const [activeEditItem, setActiveEditItem] = useState<InventoryItem | null>(null);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<InventoryItem | null>(null);

  const { visibleMap, toggleColumn } = useColumnVisibility(
    "si_inventory_visible_columns",
    INVENTORY_COLUMNS
  );

  const sortedItems = useMemo(() => {
    if (sortBy === "default") return items;

    const list = [...items];
    switch (sortBy) {
      case "name-asc":
        return list.sort((a, b) =>
          (a["Item Description"] || "").localeCompare(b["Item Description"] || "")
        );
      case "name-desc":
        return list.sort((a, b) =>
          (b["Item Description"] || "").localeCompare(a["Item Description"] || "")
        );
      case "price-desc":
        return list.sort((a, b) => (b.Price || 0) - (a.Price || 0));
      case "price-asc":
        return list.sort((a, b) => (a.Price || 0) - (b.Price || 0));
      case "qty-asc":
        return list.sort((a, b) => (a.Quantity || 0) - (b.Quantity || 0));
      case "qty-desc":
        return list.sort((a, b) => (b.Quantity || 0) - (a.Quantity || 0));
      default:
        return list;
    }
  }, [items, sortBy]);

  const handleSelectAll = (checked: boolean) => {
    setSelectedItems(checked ? items.map((item) => item.id) : []);
  };

  const toggleSelectItem = (itemId: number) => {
    setSelectedItems((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleBulkDelete = async (): Promise<void> => {
    if (selectedItems.length === 0) return;

    setIsDeleting(true);
    try {
      const location = items.find((item) => item.id === selectedItems[0])?.location;
      if (!location) {
        throw new Error("Could not determine location for bulk delete");
      }

      const { error } = await supabase
        .from("inventory list")
        .delete()
        .in("id", selectedItems)
        .eq("location", location);

      if (error) throw error;

      toast.success(`Successfully deleted ${selectedItems.length} items`);
      setSelectedItems([]);
      setShowBulkDeleteConfirm(false);
      broadcastSync(["inventory", "activity"]);
    } catch (err) {
      console.error("Error performing bulk delete:", err);
      toast.error("Failed to delete selected items");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveFromDialog = async (
    item: InventoryItem,
    updates: { description: string; price: number; quantity: number }
  ) => {
    if (updates.description !== item["Item Description"]) {
      await onDescriptionEdit(item, updates.description);
    }
    if (updates.price !== item.Price) {
      await onPriceEdit(item, updates.price);
    }
    if (updates.quantity !== item.Quantity) {
      await onQuantityEdit(item, updates.quantity);
    }
  };

  const allSelected = items.length > 0 && selectedItems.length === items.length;

  return (
    <div className="space-y-4 relative">
      {/* Desktop Selection Bar */}
      {selectedItems.length > 0 && (
        <div className="hidden md:flex items-center justify-between bg-brand-tint/25 dark:bg-primary/10 px-4 py-3 rounded-xl border border-primary/40">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-foreground tabular-nums">
              {selectedItems.length} item{selectedItems.length > 1 ? "s" : ""} selected
            </span>
            <span aria-hidden="true" className="text-muted-foreground">·</span>
            <button
              type="button"
              onClick={() => handleSelectAll(true)}
              className="text-brand-deep dark:text-primary hover:underline font-medium"
            >
              Select all ({items.length})
            </button>
            <span aria-hidden="true" className="text-muted-foreground">·</span>
            <button
              type="button"
              onClick={() => handleSelectAll(false)}
              className="text-muted-foreground hover:text-foreground hover:underline"
            >
              Clear selection
            </button>
          </div>
          <InventoryTableActions
            selectedItems={selectedItems}
            onBulkDelete={handleBulkDelete}
            isDeleting={isDeleting}
          />
        </div>
      )}

      {/* Mobile Controls Bar */}
      <div className="md:hidden flex items-center justify-between gap-2 bg-card border border-border rounded-xl p-2.5">
        <button
          type="button"
          onClick={() => handleSelectAll(!allSelected)}
          className="flex items-center gap-2 text-xs font-medium text-foreground py-1.5 px-2 rounded-lg hover:bg-accent/60 min-h-[44px] min-w-0"
        >
          <span
            className={cn(
              "h-4 w-4 rounded-full flex items-center justify-center border shrink-0",
              allSelected
                ? "bg-primary border-primary text-primary-foreground"
                : selectedItems.length > 0
                  ? "bg-brand-tint/50 border-primary text-brand-deep"
                  : "border-border bg-background"
            )}
          >
            {allSelected ? (
              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
            ) : selectedItems.length > 0 ? (
              <Minus className="h-2.5 w-2.5 stroke-[2.5]" />
            ) : null}
          </span>
          <span className="truncate font-semibold">
            {selectedItems.length > 0
              ? `${selectedItems.length} selected`
              : `All (${items.length})`}
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="h-10 text-xs px-2.5 gap-1 bg-background border-border w-[118px]">
              <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent align="end" className="text-xs">
              <SelectItem value="default">Default Order</SelectItem>
              <SelectItem value="name-asc">Name (A-Z)</SelectItem>
              <SelectItem value="name-desc">Name (Z-A)</SelectItem>
              <SelectItem value="price-desc">Price: High to Low</SelectItem>
              <SelectItem value="price-asc">Price: Low to High</SelectItem>
              <SelectItem value="qty-asc">Qty: Low Stock First</SelectItem>
              <SelectItem value="qty-desc">Qty: High to Low</SelectItem>
            </SelectContent>
          </Select>

          <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40 shrink-0">
            <button
              type="button"
              onClick={() => setMobileViewMode("cards")}
              className={`p-2 rounded-md text-xs transition-colors ${
                mobileViewMode === "cards"
                  ? "bg-card text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              aria-label="Card view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileViewMode("compact")}
              className={`p-2 rounded-md text-xs transition-colors ${
                mobileViewMode === "compact"
                  ? "bg-card text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              aria-label="Compact list view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Items List */}
      <div
        className={`md:hidden space-y-2.5 ${
          selectedItems.length > 0 ? "pb-28" : "pb-8"
        }`}
      >
        {sortedItems.map((item) => {
          const isSelected = selectedItems.includes(item.id);
          if (mobileViewMode === "compact") {
            return (
              <InventoryMobileRow
                key={item.id}
                item={item}
                isSelected={isSelected}
                onToggleSelect={toggleSelectItem}
                onQuantityEdit={onQuantityEdit}
                onDelete={onDelete}
                onOpenEditDialog={setActiveEditItem}
              />
            );
          }

          return (
            <InventoryMobileCard
              key={item.id}
              item={item}
              isSelected={isSelected}
              onToggleSelect={toggleSelectItem}
              onPriceEdit={onPriceEdit}
              onQuantityEdit={onQuantityEdit}
              onDescriptionEdit={onDescriptionEdit}
              onDelete={onDelete}
              onOpenEditDialog={setActiveEditItem}
            />
          );
        })}
      </div>

      {/* Mobile Selection Floating Bar */}
      {selectedItems.length > 0 && (
        <div className="md:hidden fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-4 right-4 z-40 bg-card border border-primary/40 shadow-md rounded-xl p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-foreground tabular-nums">
              {selectedItems.length} selected
            </span>
            <button
              type="button"
              onClick={() => handleSelectAll(false)}
              className="text-brand-deep dark:text-primary underline ml-1"
            >
              Clear
            </button>
          </div>

          <Button
            variant="destructive"
            size="sm"
            className="min-h-[40px] text-xs font-semibold px-3.5"
            onClick={() => setShowBulkDeleteConfirm(true)}
            disabled={isDeleting}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            Delete ({selectedItems.length})
          </Button>
        </div>
      )}

      {/* Desktop Data Table inside DataTableShell */}
      <div className="hidden md:block">
        <DataTableShell
          summary={`${sortedItems.length} product${sortedItems.length === 1 ? "" : "s"}`}
          columns={INVENTORY_COLUMNS}
          visibleColumns={visibleMap}
          onToggleColumn={toggleColumn}
          headerRight={
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="h-8 text-xs w-[150px] bg-card">
                <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground mr-1.5" />
                <SelectValue placeholder="Sort order" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="default">Default Order</SelectItem>
                <SelectItem value="name-asc">Name (A-Z)</SelectItem>
                <SelectItem value="name-desc">Name (Z-A)</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="qty-asc">Qty: Low Stock First</SelectItem>
                <SelectItem value="qty-desc">Qty: High to Low</SelectItem>
              </SelectContent>
            </Select>
          }
        >
          <div className="max-h-[68vh] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="w-10 h-11 px-3 text-center">
                    <InventoryItemSelector
                      checked={allSelected}
                      indeterminate={!allSelected && selectedItems.length > 0}
                      onToggle={() => handleSelectAll(!allSelected)}
                      ariaLabel={
                        allSelected ? "Deselect all items" : "Select all items"
                      }
                      size="sm"
                    />
                  </TableHead>
                  <TableHead className="h-11">Item Description</TableHead>
                  {visibleMap.status && (
                    <TableHead className="h-11 w-32 text-center">Status</TableHead>
                  )}
                  {visibleMap.qty && (
                    <TableHead className="h-11 w-24 text-right">Qty</TableHead>
                  )}
                  {visibleMap.price && (
                    <TableHead className="h-11 w-32 text-right">
                      Unit Price
                    </TableHead>
                  )}
                  {visibleMap.total && (
                    <TableHead className="h-11 w-36 text-right">
                      Line Value
                    </TableHead>
                  )}
                  <TableHead className="h-11 w-16 text-right pr-4">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {sortedItems.map((item) => {
                  const isSelected = selectedItems.includes(item.id);
                  const lineValue = (item.Price || 0) * (item.Quantity || 0);

                  return (
                    <TableRow
                      key={item.id}
                      className={cn(
                        "group select-none transition-colors border-b border-border",
                        isSelected
                          ? "bg-brand-tint/30 dark:bg-primary/15"
                          : "hover:bg-accent/50"
                      )}
                      aria-pressed={isSelected}
                    >
                      <TableCell className="w-10 px-3 py-3 text-center">
                        <InventoryItemSelector
                          checked={isSelected}
                          onToggle={() => toggleSelectItem(item.id)}
                          ariaLabel={
                            isSelected
                              ? `Deselect ${item["Item Description"]}`
                              : `Select ${item["Item Description"]}`
                          }
                          size="sm"
                        />
                      </TableCell>

                      <TableCell className="py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <InventoryImageCell item={item} />
                          {editingDescription[item.id] ? (
                            <input
                              type="text"
                              defaultValue={item["Item Description"]}
                              className="w-full px-2 py-1 text-sm border border-input rounded bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                              onBlur={(e) => {
                                const newDescription = e.target.value.trim();
                                if (
                                  newDescription &&
                                  newDescription !== item["Item Description"]
                                ) {
                                  onDescriptionEdit(item, newDescription);
                                }
                                setEditingDescription((prev) => ({
                                  ...prev,
                                  [item.id]: false,
                                }));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") e.currentTarget.blur();
                                else if (e.key === "Escape") {
                                  setEditingDescription((prev) => ({
                                    ...prev,
                                    [item.id]: false,
                                  }));
                                }
                              }}
                              autoFocus
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingDescription((prev) => ({
                                  ...prev,
                                  [item.id]: true,
                                }))
                              }
                              className="text-left font-medium text-sm text-foreground hover:text-brand-deep dark:hover:text-primary px-1.5 py-0.5 rounded transition-colors w-full truncate"
                              title="Click to rename"
                            >
                              {item["Item Description"]}
                            </button>
                          )}
                        </div>
                      </TableCell>

                      {visibleMap.status && (
                        <TableCell className="py-3 text-center">
                          <StatusBadge
                            status={getStockStatus(item.Quantity || 0)}
                            size="sm"
                          />
                        </TableCell>
                      )}

                      {visibleMap.qty && (
                        <TableCell className="py-3 text-right">
                          {editingQuantity[item.id] ? (
                            <input
                              type="number"
                              min="0"
                              step="1"
                              defaultValue={item.Quantity?.toString() || "0"}
                              className="w-20 px-2 py-1 text-sm font-mono tabular-nums border border-input rounded bg-background text-foreground text-right"
                              onBlur={(e) => {
                                const newQuantity = parseInt(e.target.value) || 0;
                                if (newQuantity !== item.Quantity) {
                                  onQuantityEdit(item, newQuantity);
                                }
                                setEditingQuantity((prev) => ({
                                  ...prev,
                                  [item.id]: false,
                                }));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") e.currentTarget.blur();
                                else if (e.key === "Escape") {
                                  setEditingQuantity((prev) => ({
                                    ...prev,
                                    [item.id]: false,
                                  }));
                                }
                              }}
                              autoFocus
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingQuantity((prev) => ({
                                  ...prev,
                                  [item.id]: true,
                                }))
                              }
                              className="inline-flex items-center justify-end text-right font-mono tabular-nums text-sm font-medium hover:text-brand-deep dark:hover:text-primary px-2 py-1 rounded transition-colors w-full"
                              title="Click to edit quantity"
                            >
                              {item.Quantity || 0}
                            </button>
                          )}
                        </TableCell>
                      )}

                      {visibleMap.price && (
                        <TableCell className="py-3 text-right">
                          {editingPrice[item.id] ? (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              defaultValue={item.Price?.toString() || "0"}
                              className="w-24 px-2 py-1 text-sm font-mono tabular-nums border border-input rounded bg-background text-foreground text-right"
                              onBlur={(e) => {
                                const newPrice = parseFloat(e.target.value) || 0;
                                if (newPrice !== item.Price) {
                                  onPriceEdit(item, newPrice);
                                }
                                setEditingPrice((prev) => ({
                                  ...prev,
                                  [item.id]: false,
                                }));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") e.currentTarget.blur();
                                else if (e.key === "Escape") {
                                  setEditingPrice((prev) => ({
                                    ...prev,
                                    [item.id]: false,
                                  }));
                                }
                              }}
                              autoFocus
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingPrice((prev) => ({
                                  ...prev,
                                  [item.id]: true,
                                }))
                              }
                              className="inline-flex items-center justify-end text-right font-mono tabular-nums text-sm font-semibold text-foreground hover:text-brand-deep dark:hover:text-primary px-2 py-1 rounded transition-colors w-full"
                              title="Click to edit unit price"
                            >
                              {item.Price ? formatCurrency(item.Price) : "—"}
                            </button>
                          )}
                        </TableCell>
                      )}

                      {visibleMap.total && (
                        <TableCell className="py-3 text-right font-mono tabular-nums text-sm text-muted-foreground">
                          {formatCurrency(lineValue)}
                        </TableCell>
                      )}

                      <TableCell className="py-3 text-right pr-4">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              aria-label={`Actions for ${item["Item Description"]}`}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem
                              onClick={() => setActiveEditItem(item)}
                            >
                              <Edit2 className="mr-2 h-3.5 w-3.5" />
                              <span>Edit Details</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setItemToDelete(item)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-3.5 w-3.5" />
                              <span>Delete Item</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </DataTableShell>
      </div>

      <InventoryItemEditDialog
        item={activeEditItem}
        open={!!activeEditItem}
        onOpenChange={(open) => {
          if (!open) setActiveEditItem(null);
        }}
        onSave={handleSaveFromDialog}
        onDelete={onDelete}
      />

      <AlertDialog
        open={showBulkDeleteConfirm}
        onOpenChange={setShowBulkDeleteConfirm}
      >
        <AlertDialogContent className="max-w-sm rounded-xl p-5">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold">
              Delete {selectedItems.length} items?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Are you sure you want to permanently delete {selectedItems.length}{" "}
              selected items from inventory? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row items-center justify-end gap-2 pt-2">
            <AlertDialogCancel className="mt-0">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete Items"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!itemToDelete}
        onOpenChange={(open) => !open && setItemToDelete(null)}
      >
        <AlertDialogContent className="max-w-sm rounded-xl p-5">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold">
              Delete Item?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Remove &quot;{itemToDelete?.["Item Description"]}&quot; from
              inventory?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row items-center justify-end gap-2 pt-2">
            <AlertDialogCancel className="mt-0">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (itemToDelete) {
                  await onDelete(itemToDelete);
                  setItemToDelete(null);
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Item
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
