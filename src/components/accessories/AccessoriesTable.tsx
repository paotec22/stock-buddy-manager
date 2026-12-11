import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AccessoryItem } from "@/types/accessories";
import { formatCurrency } from "@/utils/formatters";
import {
  DataTableShell,
  DataTableColumnDef,
  useColumnVisibility,
  EmptyState,
} from "@/components/shared";
import {
  Pencil,
  Trash2,
  Plus,
  Minus,
  Wrench,
  HelpCircle,
  MoreHorizontal,
} from "lucide-react";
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
import { cn } from "@/lib/utils";

interface AccessoriesTableProps {
  items: AccessoryItem[];
  onEdit: (item: AccessoryItem) => void;
  onDelete: (id: string | number, name: string) => Promise<void>;
  onAdjustQuantity: (id: string | number, delta: number) => Promise<unknown>;
}

const ACCESSORY_COLUMNS: DataTableColumnDef[] = [
  { id: "name", label: "Part Name & Specs", defaultVisible: true, locked: true },
  { id: "category", label: "Category", defaultVisible: true },
  { id: "compatible", label: "Compatible Equipment", defaultVisible: false },
  { id: "stock", label: "Stock (Units)", defaultVisible: true },
  { id: "price", label: "Price", defaultVisible: true },
  { id: "location", label: "Location", defaultVisible: false },
];

export function AccessoriesTable({
  items,
  onEdit,
  onDelete,
  onAdjustQuantity,
}: AccessoriesTableProps) {
  const [deleteItem, setDeleteItem] = useState<AccessoryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [adjustingId, setAdjustingId] = useState<string | number | null>(null);

  const { visibleMap, toggleColumn } = useColumnVisibility(
    "si_accessories_visible_columns",
    ACCESSORY_COLUMNS
  );

  const handleConfirmDelete = async () => {
    if (!deleteItem) return;
    setIsDeleting(true);
    try {
      await onDelete(deleteItem.id, deleteItem.name);
      setDeleteItem(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleQuantityClick = async (id: string | number, delta: number) => {
    setAdjustingId(id);
    try {
      await onAdjustQuantity(id, delta);
    } finally {
      setAdjustingId(null);
    }
  };

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Wrench className="h-5 w-5" />}
        title="No spare parts found"
        description="No accessories or spare parts match your current filter or location."
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Desktop Table View inside DataTableShell */}
      <div className="hidden md:block">
        <DataTableShell
          summary={`${items.length} spare part${items.length === 1 ? "" : "s"}`}
          columns={ACCESSORY_COLUMNS}
          visibleColumns={visibleMap}
          onToggleColumn={toggleColumn}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[260px]">Part Name &amp; Specs</TableHead>
                {visibleMap.category && <TableHead>Category</TableHead>}
                {visibleMap.compatible && (
                  <TableHead>Compatible Equipment</TableHead>
                )}
                {visibleMap.stock && (
                  <TableHead className="text-center">Stock (Units)</TableHead>
                )}
                {visibleMap.price && <TableHead>Price</TableHead>}
                {visibleMap.location && <TableHead>Location</TableHead>}
                <TableHead className="text-right w-16 pr-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const qty = Number(item.quantity) || 0;
                const isLowStock = qty > 0 && qty < 5;
                const isOutOfStock = qty === 0;
                const hasPrice =
                  item.price !== null &&
                  item.price !== undefined &&
                  Number(item.price) > 0;

                return (
                  <TableRow key={item.id} className="hover:bg-accent/50">
                    <TableCell className="align-top py-3">
                      <div className="font-medium text-sm text-foreground flex items-center gap-2">
                        <span>{item.name}</span>
                        {item.condition && item.condition !== "New" && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-warning text-warning-foreground font-semibold">
                            {item.condition}
                          </span>
                        )}
                      </div>
                      {(item.part_number || item.notes) && (
                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                          {item.part_number && (
                            <span className="font-mono">{item.part_number}</span>
                          )}
                          {item.part_number && item.notes && (
                            <span aria-hidden="true">·</span>
                          )}
                          {item.notes && (
                            <span
                              className="truncate max-w-[200px]"
                              title={item.notes}
                            >
                              {item.notes}
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>

                    {visibleMap.category && (
                      <TableCell className="align-top py-3 text-xs text-muted-foreground">
                        {item.category || "General"}
                      </TableCell>
                    )}

                    {visibleMap.compatible && (
                      <TableCell className="align-top py-3 text-xs text-foreground">
                        {item.compatible_with || (
                          <span className="text-muted-foreground">Universal</span>
                        )}
                      </TableCell>
                    )}

                    {visibleMap.stock && (
                      <TableCell className="align-top py-3 text-center">
                        <div className="inline-flex items-center gap-1 bg-muted/50 p-1 rounded-lg border border-border">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 rounded-md"
                            onClick={() => handleQuantityClick(item.id, -1)}
                            disabled={qty <= 0 || adjustingId === item.id}
                            title="Reduce stock by 1"
                          >
                            <Minus className="h-3 w-3" />
                          </Button>

                          <span
                            className={cn(
                              "px-2 min-w-[2.5rem] font-semibold text-sm font-mono tabular-nums",
                              isOutOfStock && "text-destructive",
                              !isOutOfStock && "text-foreground"
                            )}
                          >
                            {qty}{" "}
                            <span className="text-xs font-normal text-muted-foreground">
                              {item.unit || "pcs"}
                            </span>
                          </span>

                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 rounded-md"
                            onClick={() => handleQuantityClick(item.id, 1)}
                            disabled={adjustingId === item.id}
                            title="Increase stock by 1"
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>

                        {isOutOfStock && (
                          <div className="text-xs text-destructive font-medium mt-1">
                            Out of stock
                          </div>
                        )}
                        {isLowStock && (
                          <div className="mt-1">
                            <span className="inline-block rounded bg-warning px-1.5 py-0.5 text-xs font-semibold text-warning-foreground">
                              Low stock
                            </span>
                          </div>
                        )}
                      </TableCell>
                    )}

                    {visibleMap.price && (
                      <TableCell className="align-top py-3">
                        {hasPrice ? (
                          <div className="font-semibold text-sm font-mono tabular-nums text-foreground">
                            {formatCurrency(Number(item.price))}
                            <span className="text-xs font-sans font-normal text-muted-foreground ml-1">
                              /{item.unit || "unit"}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <HelpCircle className="h-3.5 w-3.5" />
                            Quoted / variable
                          </span>
                        )}
                      </TableCell>
                    )}

                    {visibleMap.location && (
                      <TableCell className="align-top py-3 text-xs text-foreground">
                        {item.location}
                      </TableCell>
                    )}

                    <TableCell className="align-top py-3 text-right pr-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            aria-label={`Actions for ${item.name}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem onClick={() => onEdit(item)}>
                            <Pencil className="mr-2 h-3.5 w-3.5" />
                            <span>Edit Spare Part</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteItem(item)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="mr-2 h-3.5 w-3.5" />
                            <span>Delete</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DataTableShell>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3 pb-16">
        {items.map((item) => {
          const qty = Number(item.quantity) || 0;
          const isLowStock = qty > 0 && qty < 5;
          const isOutOfStock = qty === 0;
          const hasPrice =
            item.price !== null &&
            item.price !== undefined &&
            Number(item.price) > 0;

          return (
            <div
              key={item.id}
              className="p-4 rounded-xl border border-border bg-card space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-semibold text-sm text-foreground">
                    {item.name}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {item.category} · {item.location}
                    {item.part_number && ` · ${item.part_number}`}
                  </p>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="min-h-[44px] min-w-[44px] text-muted-foreground"
                      aria-label={`Actions for ${item.name}`}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(item)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      <span>Edit</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setDeleteItem(item)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      <span>Delete</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {item.compatible_with && (
                <p className="text-xs text-muted-foreground">
                  Compatible: <span className="text-foreground">{item.compatible_with}</span>
                </p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-border">
                <div>
                  <span className="text-xs text-muted-foreground block">Price</span>
                  {hasPrice ? (
                    <span className="font-semibold text-sm font-mono tabular-nums text-foreground">
                      {formatCurrency(Number(item.price))}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      No fixed price
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-lg border border-border">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9 min-h-[40px] min-w-[40px]"
                    onClick={() => handleQuantityClick(item.id, -1)}
                    disabled={qty <= 0 || adjustingId === item.id}
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </Button>

                  <span
                    className={cn(
                      "px-2 min-w-[2.25rem] text-center font-semibold text-sm font-mono tabular-nums",
                      isOutOfStock && "text-destructive",
                      isLowStock && "rounded bg-warning text-warning-foreground py-0.5"
                    )}
                  >
                    {qty}
                  </span>

                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9 min-h-[40px] min-w-[40px]"
                    onClick={() => handleQuantityClick(item.id, 1)}
                    disabled={adjustingId === item.id}
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <AlertDialog
        open={!!deleteItem}
        onOpenChange={(open) => !open && setDeleteItem(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Spare Part</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove{" "}
              <strong className="text-foreground">{deleteItem?.name}</strong> from
              the accessories inventory? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete Spare Part"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
