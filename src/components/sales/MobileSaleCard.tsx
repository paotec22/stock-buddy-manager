import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Trash2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Package,
  Calendar as CalendarIcon,
  Pencil,
  Check,
  X,
  CreditCard,
  CheckCircle2,
  MoreHorizontal,
} from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";
import { PaymentStatusBadge } from "./PaymentStatusBadge";
import { Sale } from "./types";
import { safeParseDate } from "@/utils/dateParsing";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface MobileSaleCardProps {
  sale: Sale;
  isAdmin: boolean;
  canEditDates?: boolean;
  formatCurrency: (amount: number) => string;
  onDelete: (saleId: string) => void;
  onDateUpdate?: (saleId: string, newDate: Date) => void;
  onPriceUpdate?: (saleId: string, newPrice: number) => void;
  onUpdatePayment?: (sale: Sale) => void;
  onMarkAsPaid?: (sale: Sale) => void;
}

export function MobileSaleCard({
  sale,
  isAdmin,
  canEditDates = false,
  formatCurrency,
  onDelete,
  onDateUpdate,
  onPriceUpdate,
  onUpdatePayment,
  onMarkAsPaid,
}: MobileSaleCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isEditingPrice, setIsEditingPrice] = useState(false);
  const [editPrice, setEditPrice] = useState(sale.sale_price.toString());
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const handleConfirmDelete = () => {
    onDelete(sale.id);
    setDeleteOpen(false);
  };

  const handlePriceSave = () => {
    const newPrice = parseFloat(editPrice);
    if (!isNaN(newPrice) && newPrice >= 0 && onPriceUpdate) {
      onPriceUpdate(sale.id, newPrice);
    }
    setIsEditingPrice(false);
  };

  const handlePriceCancel = () => {
    setEditPrice(sale.sale_price.toString());
    setIsEditingPrice(false);
  };

  const handleDateSelect = (date: Date | undefined) => {
    if (date && onDateUpdate) {
      onDateUpdate(sale.id, date);
      setDatePickerOpen(false);
    }
  };

  return (
    <>
      <Card className="overflow-hidden border-border">
        <CardContent className="p-4">
          {/* Header Row */}
          <div className="flex justify-between items-start gap-2 mb-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <h3 className="font-semibold text-foreground truncate">{sale.item_name}</h3>
                {sale.is_custom && (
                  <span className="text-xs font-normal text-muted-foreground shrink-0">
                    · Custom
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                <CalendarIcon className="h-3 w-3 shrink-0" />
                {(() => {
                  const parsedSaleDate = safeParseDate(sale.sale_date);
                  const formattedLabel = parsedSaleDate
                    ? format(parsedSaleDate, "MMM dd, yyyy")
                    : sale.sale_date || "—";

                  return canEditDates && onDateUpdate ? (
                    <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                      <PopoverTrigger asChild>
                        <button className="hover:text-foreground underline-offset-2 hover:underline transition-colors">
                          {formattedLabel}
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={parsedSaleDate || undefined}
                          onSelect={handleDateSelect}
                          initialFocus
                          className="pointer-events-auto"
                        />
                      </PopoverContent>
                    </Popover>
                  ) : (
                    <span>{formattedLabel}</span>
                  );
                })()}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 ml-2 shrink-0">
              <span className="font-bold font-mono text-sm sm:text-base text-foreground tabular-nums">
                {formatCurrency(sale.total_amount)}
              </span>
              <button
                type="button"
                onClick={() => onUpdatePayment?.(sale)}
                className="cursor-pointer"
                title="Update payment status"
              >
                <PaymentStatusBadge status={sale.payment_status} />
              </button>
            </div>
          </div>

          {/* Quick Info */}
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              <span>{sale.location}</span>
            </div>
            <div className="flex items-center gap-1">
              <Package className="h-3 w-3" />
              <span>Qty: {sale.quantity}</span>
            </div>
            <div className="flex items-center gap-1">
              {canEditDates && onPriceUpdate ? (
                isEditingPrice ? (
                  <div className="flex items-center gap-1">
                    <span>@</span>
                    <Input
                      type="number"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="h-9 w-24 text-xs px-2 font-mono tabular-nums"
                      min="0"
                      step="0.01"
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-9 w-9"
                      onClick={handlePriceSave}
                      aria-label="Save price"
                    >
                      <Check className="h-4 w-4 text-success" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-9 w-9"
                      onClick={handlePriceCancel}
                      aria-label="Cancel price edit"
                    >
                      <X className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingPrice(true)}
                    className="flex items-center gap-1 hover:text-foreground transition-colors font-mono tabular-nums"
                  >
                    @ {formatCurrency(sale.sale_price)}
                    <Pencil className="h-3 w-3 ml-1" />
                  </button>
                )
              ) : (
                <span className="font-mono tabular-nums">@ {formatCurrency(sale.sale_price)}</span>
              )}
            </div>
          </div>

          {/* Payment info for part-paid */}
          {sale.payment_status === "part_paid" && (
            <div className="mt-2 text-xs text-muted-foreground font-mono tabular-nums">
              Paid: {formatCurrency(sale.amount_paid)} · Balance:{" "}
              {formatCurrency(sale.total_amount - sale.amount_paid)}
            </div>
          )}

          {/* Expandable Notes Section */}
          {sale.notes && (
            <div className="mt-3 pt-2.5 border-t border-border/70">
              <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors w-full py-1"
              >
                {expanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
                <span>Notes</span>
              </button>
              {expanded && (
                <p className="mt-1.5 text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-lg">
                  {sale.notes}
                </p>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="mt-3 pt-3 border-t border-border/70 flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onUpdatePayment?.(sale)}
              className="h-11 rounded-lg text-xs font-semibold flex-1"
            >
              <CreditCard className="h-3.5 w-3.5 mr-1.5 text-primary" />
              <span>Update Payment</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-lg shrink-0"
                  aria-label="More sale actions"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {sale.payment_status !== "paid" && onMarkAsPaid && (
                  <DropdownMenuItem onClick={() => onMarkAsPaid(sale)}>
                    <CheckCircle2 className="mr-2 h-4 w-4 text-success" />
                    <span>Mark Fully Paid</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => onUpdatePayment?.(sale)}>
                  <CreditCard className="mr-2 h-4 w-4 text-primary" />
                  <span>Edit Payment &amp; Notes</span>
                </DropdownMenuItem>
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
          </div>
        </CardContent>
      </Card>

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
