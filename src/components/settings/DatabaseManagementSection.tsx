import { useState, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/AuthProvider";
import { useUserRole } from "@/hooks/useUserRole";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { AlertTriangle, Download, Upload, Lock, Crown, Loader2, ShieldCheck } from "lucide-react";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase";

export const DatabaseManagementSection = () => {
  const { session } = useAuth();
  const { isSuperAdmin } = useUserRole();
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [pendingReplaceData, setPendingReplaceData] = useState<unknown | null>(null);
  const [replaceDialogOpen, setReplaceDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const executeImport = async (importData: unknown, mode: "merge" | "replace") => {
    if (!session?.access_token) return;
    setIsImporting(true);
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/database-operations`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "import",
          mode,
          ...(mode === "replace" ? { confirmReplace: true } : {}),
          data: importData,
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "Import failed");
      }

      const countsText = payload?.counts
        ? Object.entries(payload.counts as Record<string, number>)
            .map(([table, count]) => `${table}: ${count}`)
            .join(", ")
        : "";

      toast.success(
        mode === "merge"
          ? `Backup merged safely${countsText ? ` (${countsText})` : ""}.`
          : `Database replaced successfully${countsText ? ` (${countsText})` : ""}.`
      );
    } catch (error) {
      console.error("Import error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to import database");
    } finally {
      setIsImporting(false);
      setPendingReplaceData(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleExport = async () => {
    if (!session?.access_token) {
      toast.error("Please sign in to export a database backup");
      return;
    }

    setIsExporting(true);
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/database-operations`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "export" }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "Export failed");
      }

      const blob = new Blob([JSON.stringify(payload.data, null, 2)], { type: "application/json" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `database-backup-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("Database backup exported successfully!");
    } catch (error) {
      console.error("Export error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to export database");
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!isSuperAdmin || !session?.access_token) {
      toast.error("Permission denied: Only a Super Admin can import database backups");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Backup file must be 10MB or smaller.");
      event.target.value = "";
      return;
    }

    try {
      const fileContent = await file.text();
      const importData = JSON.parse(fileContent);

      if (importMode === "replace") {
        setPendingReplaceData(importData);
        setReplaceDialogOpen(true);
        return;
      }

      await executeImport(importData, "merge");
    } catch (error) {
      console.error("Import parse error:", error);
      toast.error(error instanceof Error ? error.message : "Could not read backup JSON file");
      event.target.value = "";
    }
  };

  return (
    <div className="space-y-5">
      {/* Export Section - Available to all admins */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" />
            <span>Export Database Backup</span>
          </CardTitle>
          <CardDescription>
            Download a full JSON snapshot of inventory, sales, expenses, purchases, and reconciliation records.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            onClick={handleExport}
            disabled={isExporting}
            className="w-full sm:w-auto font-semibold gap-2"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Exporting Database...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Download Database Backup (JSON)</span>
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Import / Restore Section - Super Admin Only */}
      <Card className={!isSuperAdmin ? "opacity-90 border-muted" : ""}>
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-base flex items-center gap-2">
              <Upload className="h-4 w-4 text-primary" />
              <span>Import / Restore Backup</span>
            </CardTitle>
            {isSuperAdmin ? (
              <Badge className="bg-[#F5A623] text-[#0F172A] border border-[#F5A623] gap-1 text-[10px] font-semibold">
                <Crown className="h-3 w-3 text-[#0F172A]" />
                <span>Super Admin Authorized</span>
              </Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground gap-1 text-[10px]">
                <Lock className="h-3 w-3" />
                <span>Super Admin Only</span>
              </Badge>
            )}
          </div>
          <CardDescription>
            Safely merge records by ID (recommended default) or explicitly perform a full table replace.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!isSuperAdmin || isImporting}
              onClick={() => setImportMode("merge")}
              className={`rounded-lg border p-3 text-left transition-colors ${
                importMode === "merge"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-success" />
                <span>Safe Merge (Recommended)</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Upserts matching IDs and adds new rows without deleting existing data.
              </p>
            </button>

            <button
              type="button"
              disabled={!isSuperAdmin || isImporting}
              onClick={() => setImportMode("replace")}
              className={`rounded-lg border p-3 text-left transition-colors ${
                importMode === "replace"
                  ? "border-destructive bg-destructive/5"
                  : "border-border hover:border-destructive/40"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                <span>Full Replace (Destructive)</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Replaces captured rows in tables present in the JSON file after confirmation.
              </p>
            </button>
          </div>

          {importMode === "replace" && (
            <Alert className="border-warning/50 bg-warning/15 text-foreground">
              <AlertTriangle className="h-4 w-4 text-foreground" />
              <AlertTitle className="text-xs font-bold uppercase tracking-wider text-foreground">
                Destructive Replace Mode Selected
              </AlertTitle>
              <AlertDescription className="text-xs text-muted-foreground">
                You will be asked to confirm before replacing existing records included in the uploaded backup file.
              </AlertDescription>
            </Alert>
          )}

          <div>
            <Label htmlFor="import-file" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Choose Backup JSON File
            </Label>
            <Input
              ref={fileInputRef}
              id="import-file"
              type="file"
              accept=".json"
              onChange={handleImport}
              disabled={isImporting || !isSuperAdmin}
              className="mt-1.5 cursor-pointer disabled:cursor-not-allowed"
            />
            {!isSuperAdmin && (
              <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
                <Lock className="h-3 w-3" />
                <span>Locked: Only a Super Admin can import or restore database backups.</span>
              </p>
            )}
            {isImporting && (
              <p className="text-xs text-primary mt-2 flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>
                  {importMode === "merge" ? "Merging backup safely..." : "Replacing database tables..."}
                </span>
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={replaceDialogOpen}
        onOpenChange={(open) => {
          setReplaceDialogOpen(open);
          if (!open && !isImporting) {
            setPendingReplaceData(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Full Database Replace</AlertDialogTitle>
            <AlertDialogDescription>
              This will replace existing records for every table included in your backup file.
              A snapshot is captured for rollback if validation fails, or you can cancel and switch to Safe Merge.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setReplaceDialogOpen(false);
                if (pendingReplaceData) {
                  void executeImport(pendingReplaceData, "replace");
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Replace Existing Records
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
