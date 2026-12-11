import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/AuthProvider";
import { useUserRole } from "@/hooks/useUserRole";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Download, Upload, Lock, Crown, Loader2 } from "lucide-react";

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ?? "https://itycbazttpidqlgmmrot.supabase.co";
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0eWNiYXp0dHBpZHFsZ21tcm90Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzUwNTU3MDEsImV4cCI6MjA1MDYzMTcwMX0.S5Pa5PcYBQiOdJbDvTR_cAHKIfM8uGq-OVONyhpws9o";

export const DatabaseManagementSection = () => {
  const { session } = useAuth();
  const { isSuperAdmin } = useUserRole();
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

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
      toast.error("Permission denied: Only the Super Admin (paotec22) can replace database data");
      event.target.value = "";
      return;
    }

    setIsImporting(true);
    try {
      const fileContent = await file.text();
      const importData = JSON.parse(fileContent);

      const response = await fetch(`${SUPABASE_URL}/functions/v1/database-operations`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "import",
          data: importData,
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "Import failed");
      }

      toast.success("Database restored and imported successfully!");
    } catch (error) {
      console.error("Import error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to import database");
    } finally {
      setIsImporting(false);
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
            Download a full JSON snapshot of your current inventory list, sales records, and business expenses.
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

      {/* Import / Overwrite Section - Super Admin Only */}
      <Card className={!isSuperAdmin ? "opacity-90 border-muted" : ""}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Upload className="h-4 w-4 text-primary" />
              <span>Import &amp; Replace Database</span>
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
            Restore system records from a JSON file. This operation permanently replaces existing database records.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert className="border-warning/50 bg-warning/15 text-foreground">
            <AlertTriangle className="h-4 w-4 text-foreground" />
            <AlertTitle className="text-xs font-bold uppercase tracking-wider text-foreground">
              Destructive Database Operation
            </AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground">
              Importing data will replace all existing sales, inventory, and expense records.
              {!isSuperAdmin && " Only the designated Super Admin (paotec22) can perform this action."}
            </AlertDescription>
          </Alert>

          <div>
            <Label htmlFor="import-file" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Choose Backup JSON File
            </Label>
            <Input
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
                <span>Locked: Only the Super Admin (paotec22) can replace or overwrite database tables.</span>
              </p>
            )}
            {isImporting && (
              <p className="text-xs text-primary mt-2 flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Importing data into database... Please wait.</span>
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
