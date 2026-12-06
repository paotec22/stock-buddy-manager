import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { parseSalesCsv, type ParsedSaleUploadRow } from "@/utils/csvImport";
import { downloadCsvFile } from "@/utils/csvExport";
import { formatCurrency } from "@/utils/formatters";
import { isSystemSentinelInventoryItem } from "@/utils/salesItemResolver";
import { recordSale } from "./useSaleFormValidation";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";

interface BulkSaleUploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDataUpload: () => void;
}

export function BulkSaleUploadModal({ open, onOpenChange, onDataUpload }: BulkSaleUploadModalProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [parsedSales, setParsedSales] = useState<ParsedSaleUploadRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: inventoryItems = [] } = useQuery({
    queryKey: ["bulk-sales-inventory-lookup"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("inventory list")
        .select('id, "Item Description", Price, Quantity, location');
      if (error) throw error;
      return (data || []).filter(
        (item) => !isSystemSentinelInventoryItem(item["Item Description"])
      );
    },
    enabled: open,
  });

  const resetState = () => {
    setParsedSales([]);
    setParseError(null);
    setFileName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    try {
      const text = await file.text();
      const rows = parseSalesCsv(text, inventoryItems);
      setParsedSales(rows);
      setParseError(null);
    } catch (err) {
      setParsedSales([]);
      setParseError(err instanceof Error ? err.message : "Failed to parse sales CSV file.");
    }
  };

  const handleDownloadSample = () => {
    downloadCsvFile(
      "sales_upload_template.csv",
      [
        ["Smart WiFi Switch 2-Gang", 2, 25000, new Date().toISOString().slice(0, 10), "paid", "Walk-in customer"],
      ],
      ["Item Description", "quantity", "sale_price", "sale_date", "payment_status", "notes"]
    );
  };

  const handleConfirmUpload = async () => {
    if (parsedSales.length === 0) {
      toast.error(parseError || "Please choose a valid sales CSV file.");
      return;
    }

    setIsUploading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please login to record sales");
        return;
      }

      let recorded = 0;
      for (const row of parsedSales) {
        const matchedItem = row.item_id
          ? inventoryItems.find((it) => it.id === row.item_id)
          : null;

        await recordSale(
          user.id,
          row.item_id ? String(row.item_id) : null,
          row.quantity,
          row.sale_price,
          matchedItem,
          row.notes ?? undefined,
          row.payment_status,
          row.amount_paid,
          null,
          null,
          {
            isCustom: row.is_custom,
            customItemName: row.is_custom ? row.item_label : undefined,
            location: row.location,
            saleDate: row.sale_date,
          }
        );
        recorded++;
      }

      toast.success(`Recorded ${recorded} sale${recorded === 1 ? "" : "s"} successfully.`);
      resetState();
      onDataUpload();
      onOpenChange(false);
    } catch (error) {
      console.error("Error recording bulk sales:", error);
      toast.error(error instanceof Error ? error.message : "Failed to record sales from CSV");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isUploading) {
          resetState();
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Upload Sales CSV
          </DialogTitle>
          <DialogDescription>
            Include <span className="font-medium text-foreground">item_id</span> or{" "}
            <span className="font-medium text-foreground">Item Description</span>, plus{" "}
            <span className="font-medium text-foreground">quantity</span> and optional{" "}
            <span className="font-medium text-foreground">sale_price, sale_date, payment_status, notes</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 overflow-y-auto pr-1">
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
            <Input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              disabled={isUploading}
              className="cursor-pointer flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadSample}
              className="gap-1.5 shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Template CSV
            </Button>
          </div>

          {fileName && !parseError && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {fileName}: {parsedSales.length} sale{parsedSales.length === 1 ? "" : "s"} ready to record
              </span>
            </div>
          )}

          {parseError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">{parseError}</AlertDescription>
            </Alert>
          )}

          {parsedSales.length > 0 && (
            <div className="max-h-64 overflow-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedSales.map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs font-medium">
                        {row.item_label}
                        {row.is_custom && (
                          <span className="ml-1.5 text-[10px] text-amber-600">(Custom)</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{row.quantity}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">
                        {formatCurrency(row.sale_price)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-semibold tabular-nums">
                        {formatCurrency(row.total_amount)}
                      </TableCell>
                      <TableCell className="text-xs capitalize">{row.payment_status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isUploading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirmUpload}
            disabled={isUploading || parsedSales.length === 0}
            className="gap-1.5"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Recording...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Record Sales {parsedSales.length > 0 ? `(${parsedSales.length})` : ""}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}