import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { PageTransition } from "@/components/PageTransition";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Plus,
  ClipboardList,
  CheckCircle2,
  Clock,
  Loader2,
  Trash2,
  MoreHorizontal,
} from "lucide-react";
import { MobileFAB } from "@/components/MobileFAB";
import {
  PageHeader,
  StatCard,
  StatCardGrid,
  DataTableShell,
  EmptyState,
  LoadingState,
} from "@/components/shared";

interface InstallationRequest {
  id: number;
  product_name: string;
  price: number;
  installation_cost: number;
  expenses: number;
  location: string;
  status: "Not installed" | "Installed";
  notes: string | null;
  user_id: string;
  created_at: string;
  installed_at: string | null;
  sale_id: number | null;
}

interface InventoryItem {
  id: number;
  "Item Description": string;
  Price: number | null;
  location: string;
}

interface FormData {
  product_name: string;
  price: string;
  installation_cost: string;
  quantity: string;
  location: string;
  notes: string;
  selected_item_id: number | null;
}

const initialFormData: FormData = {
  product_name: "",
  price: "",
  installation_cost: "",
  quantity: "1",
  location: "",
  notes: "",
  selected_item_id: null,
};

function RequestContent() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmInstall, setConfirmInstall] = useState<InstallationRequest | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<InstallationRequest | null>(null);
  const [statusFilter, setStatusFilter] = useState<"Not installed" | "Installed">("Not installed");

  // Fetch inventory items for product selection
  const { data: inventoryItems = [] } = useQuery({
    queryKey: ["inventory-items-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("inventory list")
        .select('id, "Item Description", Price, location')
        .order("Item Description");

      if (error) throw error;
      return data as InventoryItem[];
    },
    enabled: !!session?.user?.id,
  });

  // Fetch installation requests
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["installation-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("installation_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as InstallationRequest[];
    },
    enabled: !!session?.user?.id,
  });

  // Add new request mutation
  const addRequest = useMutation({
    mutationFn: async (data: FormData) => {
      const { error } = await supabase.from("installation_requests").insert({
        product_name: data.product_name,
        price: parseFloat(data.price) || 0,
        installation_cost: parseFloat(data.installation_cost) || 0,
        expenses: parseInt(data.quantity) || 1,
        location: data.location,
        notes: data.notes || null,
        user_id: session!.user.id,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["installation-requests"] });
      toast.success("Installation request added");
      setFormData(initialFormData);
      setIsAddOpen(false);
    },
    onError: (error) => {
      console.error("Error adding request:", error);
      toast.error("Failed to add request");
    },
  });

  // Mark as installed mutation
  const markInstalled = useMutation({
    mutationFn: async (request: InstallationRequest) => {
      const totalAmount = request.price + request.installation_cost;

      const { data: sale, error: saleError } = await supabase
        .from("sales")
        .insert({
          item_id: null,
          quantity: 1,
          sale_price: totalAmount,
          total_amount: totalAmount,
          user_id: session!.user.id,
          notes: `Installation: ${request.product_name}`,
        })
        .select("id")
        .single();

      if (saleError) throw saleError;

      const { error: installError } = await supabase
        .from("installations")
        .insert({
          description: `${request.product_name} - ${request.location}`,
          amount: request.installation_cost,
          user_id: session!.user.id,
        });

      if (installError) throw installError;

      const { error: updateError } = await supabase
        .from("installation_requests")
        .update({
          status: "Installed",
          installed_at: new Date().toISOString(),
          sale_id: sale.id,
        })
        .eq("id", request.id);

      if (updateError) throw updateError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["installation-requests"] });
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      queryClient.invalidateQueries({ queryKey: ["installations"] });
      toast.success("Marked as installed and recorded in sales");
      setConfirmInstall(null);
    },
    onError: (error) => {
      console.error("Error marking as installed:", error);
      toast.error("Failed to mark as installed");
    },
  });

  // Delete request mutation
  const deleteRequest = useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase
        .from("installation_requests")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["installation-requests"] });
      toast.success("Request deleted");
      setConfirmDelete(null);
    },
    onError: (error) => {
      console.error("Error deleting request:", error);
      toast.error("Failed to delete request");
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.product_name.trim()) {
      toast.error("Product name is required");
      return;
    }
    if (!formData.location) {
      toast.error("Location is required");
      return;
    }

    setIsSubmitting(true);
    try {
      await addRequest.mutateAsync(formData);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const filteredRequests = requests.filter(
    (request) => request.status === statusFilter
  );

  const pendingCount = requests.filter((r) => r.status === "Not installed").length;
  const installedCount = requests.filter((r) => r.status === "Installed").length;

  return (
    <PageTransition className="space-y-6 pb-16">
      <PageHeader
        title="Stock Requests"
        description="Manage product installation requests and track deployment status"
        primaryAction={{
          label: "New Request",
          icon: <Plus className="h-4 w-4" />,
          onClick: () => setIsAddOpen(true),
        }}
      />

      {/* Stats Cards */}
      <StatCardGrid columns={3}>
        <StatCard
          label="Total Requests"
          value={requests.length}
          meta="All logged jobs"
          icon={<ClipboardList className="h-4 w-4" />}
          tone="neutral"
        />
        <StatCard
          label="Pending Installations"
          value={pendingCount}
          meta={pendingCount > 0 ? "Awaiting deployment" : "Queue clear"}
          icon={<Clock className="h-4 w-4" />}
          tone={pendingCount > 0 ? "warning" : "neutral"}
          active={statusFilter === "Not installed"}
          onClick={() => setStatusFilter("Not installed")}
        />
        <StatCard
          label="Completed"
          value={installedCount}
          meta="Installed & billed"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
          active={statusFilter === "Installed"}
          onClick={() => setStatusFilter("Installed")}
        />
      </StatCardGrid>

      {/* Status Filter Tabs */}
      <Tabs
        value={statusFilter}
        onValueChange={(v) => setStatusFilter(v as "Not installed" | "Installed")}
      >
        <TabsList className="grid grid-cols-2 w-full sm:w-auto h-10 p-1 bg-muted/60 border border-border rounded-xl">
          <TabsTrigger value="Not installed" className="text-xs sm:text-sm font-semibold tabular-nums">
            Pending ({pendingCount})
          </TabsTrigger>
          <TabsTrigger value="Installed" className="text-xs sm:text-sm font-semibold tabular-nums">
            Installed ({installedCount})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Requests Content */}
      {isLoading ? (
        <LoadingState label="Loading installation requests..." />
      ) : filteredRequests.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title={`No ${statusFilter.toLowerCase()} requests`}
          description={
            statusFilter === "Not installed"
              ? "Create a new request to track a product awaiting installation."
              : "Completed requests appear here once marked as installed."
          }
          actionLabel={statusFilter === "Not installed" ? "New Request" : undefined}
          onAction={statusFilter === "Not installed" ? () => setIsAddOpen(true) : undefined}
        />
      ) : (
        <DataTableShell
          title={statusFilter === "Not installed" ? "Pending Queue" : "Completed Installations"}
          summary={`${filteredRequests.length} request${filteredRequests.length === 1 ? "" : "s"}`}
        >
          {/* Mobile Card View (< sm) */}
          <div className="block sm:hidden divide-y divide-border p-4 space-y-3">
            {filteredRequests.map((request) => (
              <div key={request.id} className="pt-3 first:pt-0 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-sm text-foreground leading-tight">
                      {request.product_name}
                    </h4>
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground tabular-nums">
                      <span className="font-medium text-foreground">{request.location}</span>
                      <span>·</span>
                      <span>Qty: {request.expenses}</span>
                    </div>
                  </div>
                  <Badge
                    className={
                      request.status === "Installed"
                        ? "bg-success/15 text-success border border-success/25 font-semibold shrink-0"
                        : "bg-[#F5A623] text-[#0F172A] border-0 font-semibold shrink-0"
                    }
                  >
                    {request.status}
                  </Badge>
                </div>

                {request.notes && (
                  <p className="text-xs text-muted-foreground bg-secondary/40 p-2 rounded-lg">
                    {request.notes}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums pt-1">
                  <div>
                    <span className="text-muted-foreground block">Product Price</span>
                    <span className="font-semibold text-foreground">
                      {formatCurrency(request.price)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-muted-foreground block">Install Cost</span>
                    <span className="font-semibold text-brand-deep dark:text-primary">
                      {formatCurrency(request.installation_cost)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  {request.status === "Not installed" && (
                    <Button
                      size="sm"
                      onClick={() => setConfirmInstall(request)}
                      className="flex-1 min-h-[44px] px-3 font-semibold text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                      Mark Installed
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className={`min-h-[44px] px-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10 ${
                      request.status !== "Not installed" ? "w-full justify-center" : "shrink-0"
                    }`}
                    onClick={() => setConfirmDelete(request)}
                    aria-label="Delete request"
                  >
                    <Trash2 className="h-4 w-4 mr-1.5" />
                    <span>Delete</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View (>= sm) */}
          <div className="hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product Name</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Install Cost</TableHead>
                  <TableHead className="text-center">Qty</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRequests.map((request) => (
                  <TableRow key={request.id} className="hover:bg-muted/30">
                    <TableCell className="font-medium text-sm">
                      <div>
                        <span>{request.product_name}</span>
                        {request.notes && (
                          <p className="text-xs text-muted-foreground truncate max-w-[260px] mt-0.5">
                            {request.notes}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-sm">
                      {formatCurrency(request.price)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold text-sm text-foreground">
                      {formatCurrency(request.installation_cost)}
                    </TableCell>
                    <TableCell className="text-center font-mono tabular-nums text-sm">
                      {request.expenses}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {request.location}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          request.status === "Installed"
                            ? "bg-success/15 text-success hover:bg-success/20 border border-success/25 font-semibold"
                            : "bg-[#F5A623] hover:bg-[#F5A623] text-[#0F172A] border-0 font-semibold"
                        }
                      >
                        {request.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label="Request row actions"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {request.status === "Not installed" && (
                            <DropdownMenuItem
                              onClick={() => setConfirmInstall(request)}
                              className="cursor-pointer gap-2"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                              <span>Mark Installed</span>
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => setConfirmDelete(request)}
                            className="text-destructive focus:text-destructive cursor-pointer gap-2"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete Request</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DataTableShell>
      )}

      {/* Add Request Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Add Installation Request</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="product_name">Product Name *</Label>
              <Select
                value={formData.selected_item_id?.toString() || ""}
                onValueChange={(value) => {
                  const item = inventoryItems.find(
                    (i) => i.id.toString() === value
                  );
                  if (item) {
                    setFormData({
                      ...formData,
                      product_name: item["Item Description"],
                      price: item.Price ? item.Price.toString() : "",
                      location: item.location || "",
                      selected_item_id: item.id,
                    });
                  }
                }}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Select from inventory (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {inventoryItems.map((item) => (
                    <SelectItem key={item.id} value={item.id.toString()}>
                      {item["Item Description"]} ({item.location})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                id="product_name"
                placeholder="Or enter product name manually"
                value={formData.product_name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    product_name: e.target.value,
                    selected_item_id: null,
                  })
                }
                required
                className="rounded-xl mt-1.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="price">Price (NGN)</Label>
                <Input
                  id="price"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={formData.price}
                  onChange={(e) =>
                    setFormData({ ...formData, price: e.target.value })
                  }
                  className="rounded-xl font-mono tabular-nums"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="installation_cost">Install Cost (NGN)</Label>
                <Input
                  id="installation_cost"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={formData.installation_cost}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      installation_cost: e.target.value,
                    })
                  }
                  className="rounded-xl font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  value={formData.quantity}
                  onChange={(e) =>
                    setFormData({ ...formData, quantity: e.target.value })
                  }
                  className="rounded-xl font-mono tabular-nums"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location *</Label>
                <Select
                  value={formData.location}
                  onValueChange={(value) =>
                    setFormData({ ...formData, location: value })
                  }
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Select location" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Lagos">Lagos</SelectItem>
                    <SelectItem value="Abuja">Abuja</SelectItem>
                    <SelectItem value="Port Harcourt">Port Harcourt</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Additional notes or specifications..."
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
                className="rounded-xl resize-none"
                rows={3}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsAddOpen(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || addRequest.isPending}
                className="rounded-xl font-semibold"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Request"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialogs */}
      <AlertDialog
        open={!!confirmInstall}
        onOpenChange={() => setConfirmInstall(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Mark as Installed?</AlertDialogTitle>
            <AlertDialogDescription>
              This will record &quot;{confirmInstall?.product_name}&quot; as a sale with a total
              of{" "}
              {confirmInstall &&
                formatCurrency(
                  confirmInstall.price + confirmInstall.installation_cost
                )}
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <AlertDialogCancel className="min-h-[40px] rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmInstall && markInstalled.mutate(confirmInstall)}
              disabled={markInstalled.isPending}
              className="min-h-[40px] rounded-xl font-semibold"
            >
              {markInstalled.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Confirm Installation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!confirmDelete}
        onOpenChange={() => setConfirmDelete(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Request?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the request for &quot;{confirmDelete?.product_name}&quot;? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <AlertDialogCancel className="min-h-[40px] rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmDelete && deleteRequest.mutate(confirmDelete.id)}
              disabled={deleteRequest.isPending}
              className="min-h-[40px] rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 font-semibold"
            >
              {deleteRequest.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <MobileFAB
        primaryAction={{
          label: "New Request",
          icon: Plus,
          onClick: () => setIsAddOpen(true),
        }}
      />
    </PageTransition>
  );
}

export default function Request() {
  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader"]}>
      <RequestContent />
    </RoleProtectedRoute>
  );
}
