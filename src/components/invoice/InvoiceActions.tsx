import { Button } from "@/components/ui/button";
import {
  Printer,
  Download,
  Save,
  History,
  RotateCcw,
  FileUp,
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface InvoiceActionsProps {
  onPrint: () => void;
  onDownload: () => void;
  onSave: () => void;
  onShowSavedInvoices: () => void;
  onImportPdf?: () => void;
  isSubmitting: boolean;
  onReset?: () => void;
  isPaidInFull?: boolean;
}

export const InvoiceActions = ({
  onPrint,
  onDownload,
  onSave,
  onShowSavedInvoices,
  onImportPdf,
  isSubmitting,
  onReset,
  isPaidInFull = false,
}: InvoiceActionsProps) => {
  return (
    <div className="flex items-center gap-2 print:hidden w-full sm:w-auto justify-end">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onDownload}
        disabled={isSubmitting}
        className="h-11 sm:h-9 px-3 text-xs sm:text-sm"
        title={isPaidInFull ? "Download Receipt PDF" : "Download Invoice PDF"}
      >
        <Download className="w-4 h-4 mr-1.5" />
        <span>PDF</span>
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 sm:h-9 px-3 text-xs sm:text-sm gap-1.5"
          >
            <MoreHorizontal className="w-4 h-4" />
            <span>More</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={onPrint} disabled={isSubmitting}>
            <Printer className="mr-2 h-4 w-4" />
            <span>{isPaidInFull ? "Print Receipt" : "Print Invoice"}</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onShowSavedInvoices}>
            <History className="mr-2 h-4 w-4 text-primary" />
            <span>Saved Invoices &amp; Receipts</span>
          </DropdownMenuItem>
          {onImportPdf && (
            <DropdownMenuItem onClick={onImportPdf} disabled={isSubmitting}>
              <FileUp className="mr-2 h-4 w-4 text-primary" />
              <span>Import from PDF</span>
            </DropdownMenuItem>
          )}
          {onReset && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={onReset}
                disabled={isSubmitting}
                className="text-destructive focus:text-destructive focus:bg-destructive/10"
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                <span>Reset Form</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Button
        type="button"
        onClick={onSave}
        disabled={isSubmitting}
        size="sm"
        className={`h-11 sm:h-9 px-4 text-xs sm:text-sm font-semibold flex-1 sm:flex-initial ${
          isPaidInFull
            ? "bg-success hover:bg-success/90 text-white"
            : "bg-primary hover:bg-brand-deep text-primary-foreground"
        }`}
      >
        <Save className="w-4 h-4 mr-1.5" />
        <span>
          {isSubmitting ? "Saving..." : isPaidInFull ? "Save Receipt" : "Save Invoice"}
        </span>
      </Button>
    </div>
  );
};
