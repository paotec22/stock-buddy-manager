import { useState, useRef } from "react";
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
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import type { NewInventoryItem } from "@/utils/inventoryUtils";
import { parseInventoryCsv } from "@/utils/csvImport";
import { downloadCsvFile } from "@/utils/csvExport";
import { InventoryPreviewTable } from "./InventoryPreviewTable";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

interface BulkUploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDataUpload: () => void;
  defaultLocation?: string;
}

const LOCATIONS = ["Ikeja", "Cement", "Uyo"];

export function BulkUploadModal({
  open,
  onOpenChange,
  onDataUpload,
  defaultLocation = "Ikeja",
}: BulkUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState<string>("");
  const [fallbackLocation, setFallbackLocation] = useState<string>(defaultLocation);
  const [parsedItems, setParsedItems] = useState<NewInventoryItem[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetState = () => {
    setFile(null);
    setRawText("");
    setParsedItems([]);
    setWarnings([]);
    setParseError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const runParse = (text: string, branch: string) => {
    try {
      const result = parseInventoryCsv(text, branch);
      setParsedItems(result.items);
      setWarnings(result.warnings);
      setParseError(null);
    } catch (err) {
      setParsedItems([]);
      setWarnings([]);
      setParseError(err instanceof Error ? err.message : "Could not parse CSV file.");
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;

    if (selected.size > 5 * 1024 * 1024) {
      setFile(null);
      setRawText("");
      setParsedItems([]);
      setWarnings([]);
      setParseError("CSV file must be 5MB or smaller.");
      event.target.value = "";
      return;
    }

    setFile(selected);
    try {
      const text = await selected.text();
      setRawText(text);
      runParse(text, fallbackLocation);
    } catch {
      setParsedItems([]);
      setWarnings([]);
      setParseError("Failed to read the selected file. Please try exporting it again as UTF-8 CSV.");
    }
  };

  const handleBranchChange = (branch: string) => {
    setFallbackLocation(branch);
    if (rawText) {
      runParse(rawText, branch);
    }
  };

  const handleDownloadTemplate = () => {
    downloadCsvFile(
      "inventory_upload_template.csv",
      [
        ["Smart WiFi Switch 2-Gang", 25000, 10, fallbackLocation],
        ["Smart Door Lock Pro", 185000, 4, fallbackLocation],
      ],
      ["Item Description", "Price", "Quantity", "Location"]
    );
  };

  const handleUpload = async () => {
    if (parsedItems.length === 0) {
      toast.error(parseError || "Please choose a valid CSV file first.");
      return;
    }

    setUploading(true);
    let successCount = 0;

    try {
      for (const item of parsedItems) {
        const { error } = await supabase.rpc("upsert_inventory_item", {
          p_item_description: item["Item Description"],
          p_price: item.Price,
          p_quantity: item.Quantity,
          p_location: item.location,
        });

        if (error) {
          throw new Error(
            `Failed saving "${item["Item Description"]}" (${item.location}): ${error.message}`
          );
        }
        successCount++;
      }

      toast.success(
        `Uploaded ${successCount} inventory item${successCount === 1 ? "" : "s"} successfully.`
      );
      resetState();
      onDataUpload();
      onOpenChange(false);
    } catch (err) {
      console.error("Bulk inventory upload error:", err);
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to save uploaded inventory items."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !uploading) {
          resetState();
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Bulk Upload Inventory CSV
          </DialogTitle>
          <DialogDescription>
            Upload a CSV file with columns{" "}
            <span className="font-medium text-foreground">
              Item Description, Price, Quantity
            </span>{" "}
            (and optional <span className="font-medium text-foreground">Location</span>). Exported inventory reports are also accepted.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="inventory-csv-file" className="text-xs font-medium">
                CSV File
              </Label>
              <Input
                ref={fileInputRef}
                id="inventory-csv-file"
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                disabled={uploading}
                className="cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Default Branch</Label>
              <Select value={fallbackLocation} onValueChange={handleBranchChange} disabled={uploading}>
                <SelectTrigger>
                  <SelectValue placeholder="Branch" />
                </SelectTrigger>
                <SelectContent>
                  {LOCATIONS.map((loc) => (
                    <SelectItem key={loc} value={loc}>
                      {loc}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {file ? `Selected: ${file.name}` : "Supports UTF-8 CSV files exported from Excel, Google Sheets, or this app."}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDownloadTemplate}
              className="h-7 px-2 text-xs gap-1 text-primary"
            >
              <Download className="h-3.5 w-3.5" />
              Template CSV
            </Button>
          </div>

          {parseError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">{parseError}</AlertDescription>
            </Alert>
          )}

          {warnings.length > 0 && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs space-y-0.5">
                {warnings.slice(0, 3).map((w, i) => (
                  <div key={i}>{w}</div>
                ))}
                {warnings.length > 3 && <div>+{warnings.length - 3} more branch notices</div>}
              </AlertDescription>
            </Alert>
          )}

          {parsedItems.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  Ready to upload {parsedItems.length} item{parsedItems.length === 1 ? "" : "s"}
                </span>
              </div>
              <InventoryPreviewTable items={parsedItems} />
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleUpload}
            disabled={uploading || parsedItems.length === 0}
            className="gap-1.5"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Upload {parsedItems.length > 0 ? `(${parsedItems.length})` : ""}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
