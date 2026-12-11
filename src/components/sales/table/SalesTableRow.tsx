import { useState } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Trash2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  CheckCircle2,
  MoreHorizontal,
} from "lucide-react";
import { SalesDateCell } from "./SalesDateCell";
import { SalesPriceCell } from "./SalesPriceCell";
import { PaymentStatusBadge } from "../PaymentStatusBadge";
import { Sale } from "../types";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface SalesTableRowProps {
  sale: Sale;
  visibleColumns?: Record<string, boolean>;
  canEditDates: boolean;
  isAdmin: boolean;
  formatCurrency: (amount: number) => string;
  onDateUpdate: (saleId: string, date: Date) => void;
  onPriceUpdate: (saleId: string, price: number) => void;
  onDelete: (saleId: string) => void;
  onUpdatePayment?: (sale: Sale) => void;
  onMarkAsPaid?: (sale: Sale) => void;
}

export function SalesTableRow({
  sale,
  visibleColumns,
  canEditDates,
  isAdmin,
  formatCurrency,
  onDateUpdate,
  onPriceUpdate,
  onDelete,
  onUpdatePayment,
  onMarkAsPaid,
}: SalesTableRowProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  const show = (id: string, fallback = true) =>
    visibleColumns ? visibleColumns[id] ?? fallback : fallback;

  const handleConfirmDelete = () => {
    onDelete(sale.id);
    setDeleteOpen(false);
  };

  const hasLongNotes = sale.notes && sale.notes.length > 30;
  const truncatedNotes = hasLongNotes ? `${sale.notes!.substring(0, 30)}...` : sale.notes;

  return (
    <>
      <TableRow className="group hover:bg-muted/40 transition-colors">
        <TableCell className="py-3">
          <SalesDateCell
            date={sale.sale_date}
            isAdmin={canEditDates}
            onDateUpdate={(date) => onDateUpdate(sale.id, date)}
          />
        </TableCell>

        <TableCell className="font-medium text-foreground py-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="truncate max-w-[260px]">{sale.item_name}</span>
            {sale.is_custom && (
              <span className="text-xs font-normal text-muted-foreground shrink-0">
                · Custom
              </span>
            )}
          </div>
          {!show("location", false) && sale.location && (
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              {sale.location}
            </span>
          )}
        </TableCell>

        {show("location", false) && (
          <TableCell className="text-muted-foreground py-3">{sale.location}</TableCell>
        )}

        <TableCell className="text-right font-mono tabular-nums py-3 text-foreground">
          {sale.quantity.toLocaleString()}
        </TableCell>

        {show("sale_price", false) && (
          <TableCell className="text-right font-mono tabular-nums py-3">
            <SalesPriceCell
              price={sale.sale_price}
              isAdmin={isAdmin}
              formatCurrency={formatCurrency}
              onPriceUpdate={(price) => onPriceUpdate(sale.id, price)}
            />
          </TableCell>
        )}

        <TableCell className="text-right font-mono tabular-nums font-semibold text-foreground py-3">
          {formatCurrency(sale.total_amount)}
        </TableCell>

        <TableCell className="py-3">
          <button
            type="button"
            onClick={() => onUpdatePayment?.(sale)}
            className="cursor-pointer hover:opacity-80 transition-opacity"
            title="Click to update payment status"
          >
            <PaymentStatusBadge status={sale.payment_status} />
          </button>
        </TableCell>

        {show("notes", false) && (
          <TableCell className="max-w-[180px] py-3">
            {sale.notes ? (
              hasLongNotes ? (
                <Popover open={notesOpen} onOpenChange={setNotesOpen}>
                  <PopoverTrigger asChild>
                    <button className="flex items-center gap-1 text-left text-sm text-muted-foreground hover:text-foreground transition-colors">
                      <span className="truncate">{truncatedNotes}</span>
                      {notesOpen ? (
                        <ChevronUp className="h-3 w-3 shrink-0" />
                      ) : (
                        <ChevronDown className="h-3 w-3 shrink-0" />
                      )}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-3" align="start">
                    <p className="text-sm">{sale.notes}</p>
                  </PopoverContent>
                </Popover>
              ) : (
                <span className="text-muted-foreground">{sale.notes}</span>
              )
            ) : (
              <span className="text-muted-foreground/50">—</span>
            )}
          </TableCell>
        )}

        <TableCell className="w-12 text-right py-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 min-h-0 text-muted-foreground hover:text-foreground"
                aria-label={`Actions for ${sale.item_name}`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => onUpdatePayment?.(sale)}>
                <CreditCard className="mr-2 h-4 w-4 text-primary" />
                <span>Update Payment</span>
              </DropdownMenuItem>
              {sale.payment_status !== "paid" && onMarkAsPaid && (
                <DropdownMenuItem onClick={() => onMarkAsPaid(sale)}>
                  <CheckCircle2 className="mr-2 h-4 w-4 text-success" />
                  <span>Mark Fully Paid</span>
                </DropdownMenuItem>
              )}
              {isAdmin && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setDeleteOpen(true)}
                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    <span>Delete Sale</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      </TableRow>

      {isAdmin && (
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Sale</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this sale record for {sale.item_name}? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
