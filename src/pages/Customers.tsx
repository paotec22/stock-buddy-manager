import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { broadcastSync } from "@/lib/realtimeSync";
import {
  Plus,
  Pencil,
  Trash2,
  Users,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  AlertCircle,
  MessageCircle,
  RefreshCw,
  Sparkles,
  LayoutGrid,
  List,
  Download,
  Receipt,
  ShoppingBag,
  ChevronRight,
  TrendingUp,
  UserCheck,
  CheckCircle2,
  Clock,
  MoreHorizontal,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { resolveSaleItemDisplay } from "@/utils/salesItemResolver";
import { downloadCsvFile } from "@/utils/csvExport";
import { fetchAllPaginatedRows } from "@/utils/supabasePagination";
import { safeParseDate } from "@/utils/dateParsing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { RemoveDebtDialog } from "@/components/customers/RemoveDebtDialog";
import { MobileFAB } from "@/components/MobileFAB";
import {
  PageHeader,
  PageToolbar,
  StatCard,
  StatCardGrid,
  DataTableShell,
  EmptyState,
  LoadingState,
  useColumnVisibility,
  type DataTableColumnDef,
} from "@/components/shared";

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CustomerStats {
  total_orders: number;
  total_invoices: number;
  total_spent: number;
  total_paid: number;
  outstanding: number;
  last_activity?: string;
}

export interface CustomerInvoice {
  id: number;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  total_amount: number;
  customer_name: string;
}

const emptyForm = {
  id: "" as string | null,
  name: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

const CUSTOMER_COLUMNS: DataTableColumnDef[] = [
  { id: "customer", label: "Customer", locked: true },
  { id: "contact", label: "Contact", locked: true },
  { id: "address", label: "Address", defaultVisible: false },
  { id: "orders", label: "Orders", defaultVisible: false },
  { id: "total_spent", label: "Total Spent", locked: true },
  { id: "outstanding", label: "Outstanding", locked: true },
];

export default function Customers() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "debt" | "high_value" | "recent">("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [debtTargetCustomer, setDebtTargetCustomer] = useState<Customer | null>(null);
  const [debtTargetStats, setDebtTargetStats] = useState<CustomerStats | null>(null);

  const { visibleMap: visibleColumns, toggleColumn } = useColumnVisibility(
    "si_customers_visible_columns",
    CUSTOMER_COLUMNS
  );

  const openRemoveDebt = (customer: Customer, stats?: CustomerStats | null) => {
    setDebtTargetCustomer(customer);
    setDebtTargetStats(stats || customerStatsMap[customer.id] || null);
    setDebtModalOpen(true);
  };

  // 1. Fetch Customers Directory
  const {
    data: customers = [],
    isLoading: customersLoading,
    refetch: refetchCustomers,
  } = useQuery({
    queryKey: ["customers", "list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .order("name", { ascending: true });
      if (error) {
        console.error("Error fetching customers:", error);
        throw error;
      }
      return (data ?? []) as Customer[];
    },
    enabled: !!session,
  });

  // 2. Fetch Sales Statistics by Customer (paginated across >1000 rows)
  const { data: salesStats = {} } = useQuery({
    queryKey: ["customers", "sales-aggregates"],
    queryFn: async () => {
      let data: any[] = [];
      try {
        data = await fetchAllPaginatedRows<any>((from, to) =>
          supabase
            .from("sales")
            .select("id, customer_id, total_amount, amount_paid, payment_status, sale_date")
            .not("customer_id", "is", null)
            .order("id", { ascending: true })
            .range(from, to)
        );
      } catch (error) {
        console.warn("Sales query for customers:", error);
        return {};
      }
      const map: Record<
        string,
        { orders: number; spent: number; paid: number; outstanding: number; lastDate: string }
      > = {};
      data.forEach((s: any) => {
        const id = s.customer_id as string;
        if (!map[id]) {
          map[id] = { orders: 0, spent: 0, paid: 0, outstanding: 0, lastDate: s.sale_date };
        }
        map[id].orders += 1;
        map[id].spent += Number(s.total_amount) || 0;
        map[id].paid +=
          s.payment_status === "paid"
            ? Number(s.total_amount) || 0
            : Number(s.amount_paid) || 0;
        map[id].outstanding = Math.max(0, map[id].spent - map[id].paid);
        const curTime = safeParseDate(s.sale_date)?.getTime() ?? 0;
        const lastTime = safeParseDate(map[id].lastDate)?.getTime() ?? 0;
        if (curTime > lastTime) {
          map[id].lastDate = s.sale_date;
        }
      });
      return map;
    },
    enabled: !!session,
  });

  // 3. Fetch Invoices by Customer
  const { data: invoicesData = [] } = useQuery({
    queryKey: ["customers", "invoices-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select(
          "id, customer_id, customer_name, customer_phone, customer_email, customer_address, total_amount, invoice_number, invoice_date, due_date"
        )
        .order("invoice_date", { ascending: false });
      if (error) {
        console.warn("Invoices query for customers:", error);
        return [];
      }
      return data ?? [];
    },
    enabled: !!session,
  });

  // Map Invoices to Customer IDs or Names
  const invoicesByCustomer = useMemo(() => {
    const map: Record<string, CustomerInvoice[]> = {};
    invoicesData.forEach((inv: any) => {
      const custId = inv.customer_id;
      const custName = (inv.customer_name || "").trim().toLowerCase();
      if (custId) {
        if (!map[custId]) map[custId] = [];
        map[custId].push(inv);
      }
      if (custName) {
        if (!map[custName]) map[custName] = [];
        map[custName].push(inv);
      }
    });
    return map;
  }, [invoicesData]);

  // Combined Customer Stats
  const customerStatsMap = useMemo(() => {
    const map: Record<string, CustomerStats> = {};
    customers.forEach((c) => {
      const s = salesStats[c.id];
      const invs =
        invoicesByCustomer[c.id] || invoicesByCustomer[c.name.trim().toLowerCase()] || [];
      const invoiceSpent = invs.reduce((sum, inv) => sum + (Number(inv.total_amount) || 0), 0);
      const totalSpent = (s?.spent || 0) + (s ? 0 : invoiceSpent);
      const totalPaid = s?.paid || 0;
      const outstanding = s ? s.outstanding : 0;

      map[c.id] = {
        total_orders: s?.orders || 0,
        total_invoices: invs.length,
        total_spent: totalSpent,
        total_paid: totalPaid,
        outstanding: outstanding,
        last_activity: s?.lastDate || invs[0]?.invoice_date || c.created_at,
      };
    });
    return map;
  }, [customers, salesStats, invoicesByCustomer]);

  // Fetch Selected Customer History
  const { data: selectedSales = [], isLoading: selectedSalesLoading } = useQuery({
    queryKey: ["customers", "history", selected?.id],
    queryFn: async () => {
      if (!selected?.id) return [];
      const { data, error } = await supabase
        .from("sales")
        .select(
          `id, sale_date, quantity, sale_price, total_amount, amount_paid, payment_status, notes, "inventory list" ( "Item Description" )`
        )
        .eq("customer_id", selected.id)
        .order("sale_date", { ascending: false })
        .limit(50);
      if (error) {
        console.warn("Selected sales fetch error:", error);
        return [];
      }
      return data ?? [];
    },
    enabled: !!selected?.id,
  });

  const selectedInvoices = useMemo(() => {
    if (!selected) return [];
    return (
      invoicesByCustomer[selected.id] ||
      invoicesByCustomer[selected.name.trim().toLowerCase()] ||
      []
    );
  }, [selected, invoicesByCustomer]);

  // Sync / Import past invoice clients into customers table
  const handleSyncFromInvoices = async () => {
    setSyncing(true);
    try {
      let importedCount = 0;
      const existingNames = new Set(customers.map((c) => c.name.trim().toLowerCase()));

      for (const inv of invoicesData) {
        const name = (inv.customer_name || "").trim();
        if (name && !existingNames.has(name.toLowerCase())) {
          existingNames.add(name.toLowerCase());
          const { data: newCust, error } = await supabase
            .from("customers")
            .insert({
              name,
              phone: inv.customer_phone?.trim() || null,
              email: inv.customer_email?.trim() || null,
              address: inv.customer_address?.trim() || null,
              notes: `Imported from Invoice #${inv.invoice_number || ""}`,
              created_by: session?.user?.id ?? null,
            })
            .select("id")
            .maybeSingle();

          if (!error && newCust) {
            importedCount++;
            await supabase.from("invoices").update({ customer_id: newCust.id }).eq("id", inv.id);
          }
        }
      }

      if (importedCount > 0) {
        toast.success(`Successfully synced ${importedCount} client(s) from past invoices.`);
        broadcastSync(["customers", "invoices"], { queryClient });
      } else {
        toast.info("All invoice clients are already synchronized in your directory.");
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to sync customers");
    } finally {
      setSyncing(false);
    }
  };

  // Seed Starter Sample Clients
  const handleSeedSampleClients = async () => {
    setSyncing(true);
    try {
      const sampleClients = [
        {
          name: "Smart Residential Client — Lekki Phase 1",
          phone: "+234 803 123 4567",
          email: "client.lekki@example.com",
          address: "Admiralty Way, Lekki Phase 1, Lagos",
          notes: "Motorized curtains & smart touch switch integration for entire penthouse.",
        },
        {
          name: "Atlantic Horizon Hotels & Suites",
          phone: "+234 812 987 6543",
          email: "procurement@atlantichorizon.ng",
          address: "Victoria Island Commercial District, Lagos",
          notes: "Commercial motorized tracks and smart room automation project.",
        },
        {
          name: "Showroom Walk-in Retail Customer",
          phone: "+234 705 555 1122",
          email: "retail.shopper@gmail.com",
          address: "Ikeja GRA, Lagos",
          notes: "Zigbee smart hub and motorized blind accessories inquiry.",
        },
      ];

      for (const client of sampleClients) {
        await supabase.from("customers").insert({
          ...client,
          created_by: session?.user?.id ?? null,
        });
      }

      toast.success("Added starter client profiles to your directory.");
      broadcastSync(["customers"], { queryClient });
    } catch (e: any) {
      toast.error(e.message || "Failed to add sample clients");
    } finally {
      setSyncing(false);
    }
  };

  // Filtering & Search
  const filtered = useMemo(() => {
    let list = customers;

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.phone ?? "").toLowerCase().includes(q) ||
          (c.email ?? "").toLowerCase().includes(q) ||
          (c.address ?? "").toLowerCase().includes(q) ||
          (c.notes ?? "").toLowerCase().includes(q)
      );
    }

    if (activeFilter === "debt") {
      list = list.filter((c) => (customerStatsMap[c.id]?.outstanding || 0) > 0);
    } else if (activeFilter === "high_value") {
      list = list.filter((c) => (customerStatsMap[c.id]?.total_spent || 0) >= 100000);
    } else if (activeFilter === "recent") {
      list = list.slice().sort((a, b) => {
        const dateA = new Date(customerStatsMap[a.id]?.last_activity || a.created_at).getTime();
        const dateB = new Date(customerStatsMap[b.id]?.last_activity || b.created_at).getTime();
        return dateB - dateA;
      });
    }

    return list;
  }, [customers, search, activeFilter, customerStatsMap]);

  const debtCount = useMemo(
    () => customers.filter((c) => (customerStatsMap[c.id]?.outstanding || 0) > 0).length,
    [customers, customerStatsMap]
  );

  // Aggregate Metrics
  const totalStats = useMemo(() => {
    let totalRevenue = 0;
    let totalOutstanding = 0;
    let withOrdersCount = 0;

    customers.forEach((c) => {
      const s = customerStatsMap[c.id];
      if (s) {
        totalRevenue += s.total_spent || 0;
        totalOutstanding += s.outstanding || 0;
        if (s.total_orders > 0 || s.total_invoices > 0) withOrdersCount++;
      }
    });

    return {
      totalCustomers: customers.length,
      withOrdersCount,
      totalRevenue,
      totalOutstanding,
    };
  }, [customers, customerStatsMap]);

  const openAdd = () => {
    setForm({ ...emptyForm, id: null });
    setFormOpen(true);
  };

  const openEdit = (c: Customer) => {
    setForm({
      id: c.id,
      name: c.name,
      phone: c.phone ?? "",
      email: c.email ?? "",
      address: c.address ?? "",
      notes: c.notes ?? "",
    });
    setFormOpen(true);
  };

  const save = async () => {
    const name = form.name.trim();
    if (!name) {
      toast.error("Customer name is required");
      return;
    }
    if (name.length > 100) {
      toast.error("Customer name is too long");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        notes: form.notes.trim() || null,
      };

      if (form.id) {
        const { error } = await supabase.from("customers").update(payload).eq("id", form.id);
        if (error) throw error;
        toast.success("Customer record updated");
      } else {
        const { error } = await supabase
          .from("customers")
          .insert({ ...payload, created_by: session?.user?.id ?? null });
        if (error) throw error;
        toast.success("Customer added to directory");
      }
      broadcastSync(["customers"], { queryClient });
      setFormOpen(false);
    } catch (e: any) {
      toast.error(e.message || "Failed to save customer");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { error } = await supabase.from("customers").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      toast.success("Customer removed from directory");
      broadcastSync(["customers"], { queryClient });
      if (selected?.id === deleteTarget.id) setSelected(null);
    } catch (e: any) {
      toast.error(e.message || "Failed to delete customer");
    } finally {
      setDeleteTarget(null);
    }
  };

  const exportCSV = () => {
    if (customers.length === 0) {
      toast.error("No customer records to export");
      return;
    }
    const headers = [
      "Name",
      "Phone",
      "Email",
      "Address",
      "Total Spent",
      "Outstanding Debt",
      "Notes",
      "Created At",
    ];
    const rows = customers.map((c) => {
      const s = customerStatsMap[c.id];
      return [
        c.name,
        c.phone || "",
        c.email || "",
        c.address || "",
        s?.total_spent || 0,
        s?.outstanding || 0,
        c.notes || "",
        new Date(c.created_at).toLocaleDateString(),
      ];
    });

    downloadCsvFile(
      `Puido_Customers_${new Date().toISOString().slice(0, 10)}.csv`,
      rows,
      headers
    );
    toast.success("Exported customer directory to CSV");
  };

  const formatWhatsAppLink = (phone: string | null, name: string) => {
    if (!phone) return null;
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    const intlPhone = cleanPhone.startsWith("0") ? `234${cleanPhone.slice(1)}` : cleanPhone;
    return `https://wa.me/${intlPhone}?text=${encodeURIComponent(
      `Hello ${name}, reaching out from Puido Smart Solutions regarding your inquiry/orders.`
    )}`;
  };

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "user"]}>
      <div className="space-y-6 fade-in pb-24 sm:pb-12">
        <PageHeader
          title="Customer Directory"
          meta={`${totalStats.totalCustomers} ${totalStats.totalCustomers === 1 ? "client" : "clients"}`}
          description="Manage client profiles, inspect sales and invoice history, and settle receivables."
          primaryAction={{
            label: "Add Client",
            icon: <Plus className="h-4 w-4" />,
            onClick: openAdd,
          }}
          secondaryActions={[
            {
              label: syncing ? "Syncing from Invoices..." : "Sync from Invoices",
              icon: <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />,
              onClick: handleSyncFromInvoices,
              disabled: syncing,
            },
            {
              label: "Export Customers CSV",
              icon: <Download className="h-4 w-4" />,
              onClick: exportCSV,
            },
          ]}
        />

        {/* KPI Summary Cards */}
        <StatCardGrid columns={4}>
          <StatCard
            label="Total Clients"
            value={totalStats.totalCustomers.toLocaleString()}
            meta="Registered profiles"
            icon={<Users className="h-4 w-4" />}
            tone="brand"
          />
          <StatCard
            label="Active Buyers"
            value={totalStats.withOrdersCount.toLocaleString()}
            meta="With orders or invoices"
            icon={<UserCheck className="h-4 w-4" />}
            tone="success"
          />
          <StatCard
            label="Total Revenue"
            value={`₦${totalStats.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
            meta="Lifetime client spend"
            icon={<TrendingUp className="h-4 w-4" />}
            tone="neutral"
          />
          <StatCard
            label="Outstanding Debt"
            value={`₦${totalStats.totalOutstanding.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
            meta={debtCount > 0 ? `${debtCount} clients with balance` : "All balances settled"}
            icon={<DollarSign className="h-4 w-4" />}
            tone={totalStats.totalOutstanding > 0 ? "warning" : "neutral"}
          />
        </StatCardGrid>

        {/* Search & Segment Toolbar */}
        <PageToolbar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by client name, phone, email, or address..."
          filters={
            <div className="hidden md:flex items-center p-1 rounded-lg bg-muted/60 border border-border text-xs font-medium shrink-0">
              <button
                type="button"
                onClick={() => setActiveFilter("all")}
                className={`px-3 py-1 rounded-md transition-colors ${
                  activeFilter === "all"
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All ({customers.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter("debt")}
                className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
                  activeFilter === "debt"
                    ? "bg-[#F5A623] text-[#0F172A] font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>With Debt</span>
                {debtCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums">({debtCount})</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter("high_value")}
                className={`px-3 py-1 rounded-md transition-colors ${
                  activeFilter === "high_value"
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                VIP (₦100k+)
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter("recent")}
                className={`px-3 py-1 rounded-md transition-colors ${
                  activeFilter === "recent"
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Recent
              </button>
            </div>
          }
          activeFilterCount={activeFilter !== "all" ? 1 : 0}
          onClearFilters={() => {
            setSearch("");
            setActiveFilter("all");
          }}
          filterTitle="Filter Clients"
          advancedFilters={
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Client Segment
              </Label>
              <Select
                value={activeFilter}
                onValueChange={(v) => setActiveFilter(v as typeof activeFilter)}
              >
                <SelectTrigger className="h-11 text-sm bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Clients ({customers.length})</SelectItem>
                  <SelectItem value="debt">With Debt ({debtCount})</SelectItem>
                  <SelectItem value="high_value">VIP (₦100k+)</SelectItem>
                  <SelectItem value="recent">Most Recent Activity</SelectItem>
                </SelectContent>
              </Select>
            </div>
          }
          rightSlot={
            <div className="flex items-center p-0.5 rounded-lg bg-muted/60 border border-border shrink-0">
              <Button
                type="button"
                variant={viewMode === "grid" ? "default" : "ghost"}
                size="icon"
                title="Grid View"
                onClick={() => setViewMode("grid")}
                className="h-8 w-8 min-h-0 rounded-md"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant={viewMode === "table" ? "default" : "ghost"}
                size="icon"
                title="Table View"
                onClick={() => setViewMode("table")}
                className="h-8 w-8 min-h-0 rounded-md"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          }
        />

        {/* Content Area */}
        {customersLoading ? (
          <LoadingState label="Loading customer directory..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title={
              customers.length === 0 ? "No customer profiles yet" : "No matching clients found"
            }
            description={
              customers.length === 0
                ? "Build your client directory to link sales orders, issue invoices, and track receivables."
                : `No customer records matched "${search || activeFilter}". Clear filters to see everyone.`
            }
            actionLabel={customers.length === 0 ? "Add First Customer" : "Clear Filters"}
            onAction={
              customers.length === 0
                ? openAdd
                : () => {
                    setSearch("");
                    setActiveFilter("all");
                  }
            }
          >
            {customers.length === 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {invoicesData.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={handleSyncFromInvoices}
                    disabled={syncing}
                    size="sm"
                  >
                    <RefreshCw
                      className={`h-4 w-4 mr-1.5 text-primary ${syncing ? "animate-spin" : ""}`}
                    />
                    Sync from Invoices ({invoicesData.length})
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={handleSeedSampleClients}
                  disabled={syncing}
                  size="sm"
                >
                  <Sparkles className="h-4 w-4 mr-1.5 text-primary" />
                  Load Sample Clients
                </Button>
              </div>
            )}
          </EmptyState>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((c) => {
              const stats = customerStatsMap[c.id];
              const waLink = formatWhatsAppLink(c.phone, c.name);
              const initials = c.name
                .split(" ")
                .filter(Boolean)
                .map((w) => w[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();

              return (
                <Card
                  key={c.id}
                  onClick={() => setSelected(c)}
                  className="group flex flex-col justify-between border border-border bg-card hover:border-primary/50 transition-colors cursor-pointer p-5 text-left"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-border/60">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 rounded-lg bg-brand-tint/35 border border-brand-tint flex items-center justify-center font-bold text-xs text-brand-deep dark:text-primary shrink-0">
                          {initials || "CL"}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-foreground group-hover:text-brand-deep dark:group-hover:text-primary transition-colors truncate">
                            {c.name}
                          </h3>
                          <p className="text-xs text-muted-foreground flex items-center gap-1 font-mono mt-0.5">
                            <Clock className="h-3 w-3 shrink-0" />
                            <span>Joined {new Date(c.created_at).toLocaleDateString()}</span>
                          </p>
                        </div>
                      </div>

                      <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 min-h-0 text-muted-foreground hover:text-foreground"
                              aria-label={`Actions for ${c.name}`}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => setSelected(c)}>
                              <Receipt className="mr-2 h-4 w-4 text-primary" />
                              <span>View History</span>
                            </DropdownMenuItem>
                            {stats && stats.outstanding > 0 && (
                              <DropdownMenuItem onClick={() => openRemoveDebt(c, stats)}>
                                <CheckCircle2 className="mr-2 h-4 w-4 text-success" />
                                <span>Clear Debt</span>
                              </DropdownMenuItem>
                            )}
                            {waLink && (
                              <DropdownMenuItem asChild>
                                <a href={waLink} target="_blank" rel="noopener noreferrer">
                                  <MessageCircle className="mr-2 h-4 w-4 text-success" />
                                  <span>Chat on WhatsApp</span>
                                </a>
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => openEdit(c)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              <span>Edit Client</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setDeleteTarget(c)}
                              className="text-destructive focus:text-destructive focus:bg-destructive/10"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              <span>Delete Client</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div className="py-3 space-y-1.5 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2 truncate text-foreground font-medium">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate font-mono">
                          {c.phone || "No phone recorded"}
                        </span>
                      </div>
                      {c.email && (
                        <div className="flex items-center gap-2 truncate">
                          <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span className="truncate">{c.email}</span>
                        </div>
                      )}
                      {c.address && (
                        <div className="flex items-center gap-2 truncate">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span className="truncate">{c.address}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/60 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="text-[11px] font-mono">
                        {stats?.total_orders || 0} sale{(stats?.total_orders || 0) === 1 ? "" : "s"}
                      </Badge>
                      {stats && stats.total_spent > 0 && (
                        <Badge variant="outline" className="text-[11px] font-mono font-semibold">
                          ₦{stats.total_spent.toLocaleString()}
                        </Badge>
                      )}
                      {stats && stats.outstanding > 0 && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openRemoveDebt(c, stats);
                          }}
                          className="h-7 min-h-0 px-2 rounded-md text-[11px] font-bold text-[#0F172A] bg-[#F5A623] hover:bg-[#F5A623]/90 tabular-nums"
                          title="Clear or settle customer debt"
                        >
                          ₦{stats.outstanding.toLocaleString()} owed
                        </Button>
                      )}
                    </div>

                    <span className="text-xs font-semibold text-brand-deep dark:text-primary flex items-center gap-0.5 shrink-0">
                      <span>History</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <DataTableShell
            title="Clients"
            summary={`${filtered.length.toLocaleString()} clients`}
            columns={CUSTOMER_COLUMNS}
            visibleColumns={visibleColumns}
            onToggleColumn={toggleColumn}
          >
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10 border-b border-border">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Customer
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Contact
                  </TableHead>
                  {visibleColumns.address && (
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Address
                    </TableHead>
                  )}
                  {visibleColumns.orders && (
                    <TableHead className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Orders
                    </TableHead>
                  )}
                  <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Total Spent
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Outstanding
                  </TableHead>
                  <TableHead className="w-12 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => {
                  const stats = customerStatsMap[c.id];
                  const waLink = formatWhatsAppLink(c.phone, c.name);

                  return (
                    <TableRow
                      key={c.id}
                      onClick={() => setSelected(c)}
                      className="hover:bg-muted/40 transition-colors cursor-pointer"
                    >
                      <TableCell className="py-3">
                        <div className="font-semibold text-foreground">{c.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          Joined {new Date(c.created_at).toLocaleDateString()}
                        </div>
                      </TableCell>

                      <TableCell className="py-3">
                        <div className="font-medium font-mono text-xs text-foreground">
                          {c.phone || "—"}
                        </div>
                        {c.email && (
                          <div className="text-[11px] text-muted-foreground truncate max-w-[160px]">
                            {c.email}
                          </div>
                        )}
                      </TableCell>

                      {visibleColumns.address && (
                        <TableCell className="py-3 text-muted-foreground max-w-[180px] truncate">
                          {c.address || "—"}
                        </TableCell>
                      )}

                      {visibleColumns.orders && (
                        <TableCell className="py-3 text-center">
                          <Badge variant="secondary" className="font-mono text-[11px]">
                            {stats?.total_orders || 0}
                          </Badge>
                        </TableCell>
                      )}

                      <TableCell className="py-3 text-right font-mono font-semibold text-foreground tabular-nums">
                        ₦{(stats?.total_spent || 0).toLocaleString()}
                      </TableCell>

                      <TableCell className="py-3 text-right font-mono tabular-nums">
                        {(stats?.outstanding || 0) > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F5A623] text-[#0F172A] text-xs font-bold">
                            ₦{stats!.outstanding.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">₦0</span>
                        )}
                      </TableCell>

                      <TableCell className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 min-h-0 text-muted-foreground hover:text-foreground"
                              aria-label={`Actions for ${c.name}`}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => setSelected(c)}>
                              <Receipt className="mr-2 h-4 w-4 text-primary" />
                              <span>View History</span>
                            </DropdownMenuItem>
                            {(stats?.outstanding || 0) > 0 && (
                              <DropdownMenuItem onClick={() => openRemoveDebt(c, stats)}>
                                <CheckCircle2 className="mr-2 h-4 w-4 text-success" />
                                <span>Clear Debt</span>
                              </DropdownMenuItem>
                            )}
                            {waLink && (
                              <DropdownMenuItem asChild>
                                <a href={waLink} target="_blank" rel="noopener noreferrer">
                                  <MessageCircle className="mr-2 h-4 w-4 text-success" />
                                  <span>Chat on WhatsApp</span>
                                </a>
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => openEdit(c)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              <span>Edit Client</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setDeleteTarget(c)}
                              className="text-destructive focus:text-destructive focus:bg-destructive/10"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              <span>Delete Client</span>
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
        )}

        {/* Add / Edit Customer Modal */}
        <Dialog open={formOpen} onOpenChange={setFormOpen}>
          <DialogContent className="rounded-2xl max-w-lg p-6">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <span>{form.id ? "Edit Customer Record" : "Add New Customer"}</span>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-3.5 pt-2">
              <div>
                <Label htmlFor="f-name" className="text-xs font-semibold">
                  Customer / Business Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="f-name"
                  placeholder="e.g. Lekki Smart Residential Client / Mr. Adebayo"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  maxLength={100}
                  className="h-10 rounded-lg mt-1.5"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="f-phone" className="text-xs font-semibold">
                    Phone Number
                  </Label>
                  <Input
                    id="f-phone"
                    placeholder="e.g. +234 803 123 4567"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    maxLength={30}
                    className="h-10 rounded-lg mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="f-email" className="text-xs font-semibold">
                    Email Address
                  </Label>
                  <Input
                    id="f-email"
                    type="email"
                    placeholder="e.g. client@example.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    maxLength={255}
                    className="h-10 rounded-lg mt-1.5"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="f-address" className="text-xs font-semibold">
                  Delivery / Project Address
                </Label>
                <Input
                  id="f-address"
                  placeholder="e.g. Plot 12, Admiralty Way, Lekki Phase 1, Lagos"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  maxLength={300}
                  className="h-10 rounded-lg mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="f-notes" className="text-xs font-semibold">
                  Client Notes &amp; Preferences
                </Label>
                <Textarea
                  id="f-notes"
                  placeholder="e.g. Prefers Tuya Zigbee motorized tracks; requests installation on weekends."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  maxLength={1000}
                  rows={3}
                  className="rounded-lg mt-1.5 text-sm"
                />
              </div>
            </div>

            <DialogFooter className="flex-col-reverse sm:flex-row gap-2 pt-3">
              <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={save} disabled={saving}>
                {saving ? "Saving..." : form.id ? "Update Client" : "Save Client"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Customer Detail & Financial History Modal */}
        <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
          <DialogContent className="max-w-3xl rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            {selected && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-xl bg-brand-tint/35 border border-brand-tint flex items-center justify-center font-bold text-sm text-brand-deep dark:text-primary">
                      {selected.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <DialogTitle className="text-lg font-bold text-foreground">
                        {selected.name}
                      </DialogTitle>
                      <p className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                        <span>Customer Profile</span>
                        <span>•</span>
                        <span>Added {new Date(selected.created_at).toLocaleDateString()}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const c = selected;
                        setSelected(null);
                        openEdit(c);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1.5" />
                      Edit Profile
                    </Button>

                    <Button
                      size="sm"
                      onClick={() => {
                        setSelected(null);
                        navigate("/create-invoice");
                      }}
                    >
                      <Receipt className="h-3.5 w-3.5 mr-1.5" />
                      Create Invoice
                    </Button>
                  </div>
                </div>

                {/* Contact Information Card */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg bg-card border border-border space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
                      Phone &amp; WhatsApp
                    </span>
                    <div className="text-xs font-semibold text-foreground flex items-center justify-between">
                      <span>{selected.phone || "Not recorded"}</span>
                      {selected.phone && formatWhatsAppLink(selected.phone, selected.name) && (
                        <a
                          href={formatWhatsAppLink(selected.phone, selected.name)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-success hover:underline text-[11px] font-bold"
                        >
                          Chat
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-card border border-border space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
                      Email Address
                    </span>
                    <div className="text-xs font-semibold text-foreground truncate">
                      {selected.email ? (
                        <a
                          href={`mailto:${selected.email}`}
                          className="hover:underline text-brand-deep dark:text-primary"
                        >
                          {selected.email}
                        </a>
                      ) : (
                        "Not recorded"
                      )}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-card border border-border space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
                      Project / Delivery Address
                    </span>
                    <div className="text-xs font-semibold text-foreground truncate">
                      {selected.address || "Not recorded"}
                    </div>
                  </div>
                </div>

                {selected.notes && (
                  <div className="p-3.5 rounded-lg bg-muted/40 border border-border text-xs text-muted-foreground">
                    <strong className="text-foreground font-semibold">Notes: </strong>
                    {selected.notes}
                  </div>
                )}

                {/* Financial Metrics Summary Banner */}
                <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-muted/30 border border-border">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Total Spent
                    </span>
                    <div className="text-lg font-bold font-mono text-foreground mt-0.5 tabular-nums">
                      ₦{(customerStatsMap[selected.id]?.total_spent || 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Total Paid
                    </span>
                    <div className="text-lg font-bold font-mono text-success mt-0.5 tabular-nums">
                      ₦{(customerStatsMap[selected.id]?.total_paid || 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Outstanding
                      </span>
                      {(customerStatsMap[selected.id]?.outstanding || 0) > 0 && (
                        <Button
                          size="sm"
                          type="button"
                          onClick={() => openRemoveDebt(selected, customerStatsMap[selected.id])}
                          className="h-6 min-h-0 px-2 text-[10px] font-bold bg-[#F5A623] hover:bg-[#F5A623]/90 text-[#0F172A] rounded"
                        >
                          Clear Debt
                        </Button>
                      )}
                    </div>
                    <div
                      className={`text-lg font-bold font-mono mt-0.5 tabular-nums ${
                        (customerStatsMap[selected.id]?.outstanding || 0) > 0
                          ? "text-destructive"
                          : "text-foreground"
                      }`}
                    >
                      ₦{(customerStatsMap[selected.id]?.outstanding || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Transactions Tabs */}
                <Tabs defaultValue="sales" className="w-full">
                  <TabsList className="grid grid-cols-2 p-1 bg-muted/60 rounded-lg">
                    <TabsTrigger value="sales" className="rounded-md text-xs font-semibold">
                      <ShoppingBag className="h-3.5 w-3.5 mr-1.5" />
                      Sales Records ({selectedSales.length})
                    </TabsTrigger>
                    <TabsTrigger value="invoices" className="rounded-md text-xs font-semibold">
                      <Receipt className="h-3.5 w-3.5 mr-1.5" />
                      Invoices ({selectedInvoices.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="sales" className="pt-3">
                    {selectedSalesLoading ? (
                      <LoadingState label="Loading sales transactions..." />
                    ) : selectedSales.length === 0 ? (
                      <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                        No sales transactions linked directly to this customer ID yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full text-xs text-left min-w-[500px]">
                          <thead className="bg-muted/40 text-muted-foreground font-semibold border-b">
                            <tr>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Item Description</th>
                              <th className="py-2.5 px-3 text-right">Qty</th>
                              <th className="py-2.5 px-3 text-right">Total (₦)</th>
                              <th className="py-2.5 px-3 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/50">
                            {selectedSales.map((s: any) => (
                              <tr key={s.id} className="hover:bg-muted/30">
                                <td className="py-2 px-3">
                                  {new Date(s.sale_date).toLocaleDateString()}
                                </td>
                                <td className="py-2 px-3 font-medium">
                                  {resolveSaleItemDisplay(s, "Inventory Item").itemName}
                                </td>
                                <td className="py-2 px-3 text-right font-mono">{s.quantity}</td>
                                <td className="py-2 px-3 text-right font-mono font-semibold">
                                  ₦{Number(s.total_amount || 0).toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-center capitalize">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <Badge
                                      variant={s.payment_status === "paid" ? "secondary" : "outline"}
                                      className={`text-[10px] ${
                                        s.payment_status !== "paid"
                                          ? "bg-[#F5A623] text-[#0F172A] border-[#F5A623] font-semibold"
                                          : "bg-success/15 text-success border-success/25"
                                      }`}
                                    >
                                      {s.payment_status?.replace("_", " ") || "recorded"}
                                    </Badge>
                                    {s.payment_status !== "paid" && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        type="button"
                                        onClick={() =>
                                          openRemoveDebt(selected, customerStatsMap[selected.id])
                                        }
                                        className="h-6 min-h-0 px-1.5 text-[10px] font-semibold text-brand-deep dark:text-primary"
                                      >
                                        Settle
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="invoices" className="pt-3">
                    {selectedInvoices.length === 0 ? (
                      <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                        No invoices created for this client yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full text-xs text-left min-w-[500px]">
                          <thead className="bg-muted/40 text-muted-foreground font-semibold border-b">
                            <tr>
                              <th className="py-2.5 px-3">Invoice #</th>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Due Date</th>
                              <th className="py-2.5 px-3 text-right">Amount (₦)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/50">
                            {selectedInvoices.map((inv: any) => (
                              <tr key={inv.id} className="hover:bg-muted/30">
                                <td className="py-2 px-3 font-mono font-bold text-brand-deep dark:text-primary">
                                  #{inv.invoice_number}
                                </td>
                                <td className="py-2 px-3">
                                  {new Date(inv.invoice_date).toLocaleDateString()}
                                </td>
                                <td className="py-2 px-3 text-muted-foreground">
                                  {inv.due_date
                                    ? new Date(inv.due_date).toLocaleDateString()
                                    : "—"}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-semibold">
                                  ₦{Number(inv.total_amount || 0).toLocaleString()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
          <AlertDialogContent className="rounded-2xl p-6">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-lg font-bold flex items-center gap-2 text-destructive">
                <AlertCircle className="h-5 w-5" />
                <span>Delete Customer Profile?</span>
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm text-muted-foreground">
                This will remove <strong>"{deleteTarget?.name}"</strong> from your customer directory. Historical sales and invoices will remain intact.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col-reverse sm:flex-row gap-2 pt-2">
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Confirm Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Remove / Settle Customer Debt Dialog */}
        <RemoveDebtDialog
          open={debtModalOpen}
          onOpenChange={setDebtModalOpen}
          customer={debtTargetCustomer}
          stats={debtTargetStats}
          onSuccess={() => {
            refetchCustomers();
          }}
        />

        <MobileFAB
          primaryAction={{
            label: "Add Client",
            icon: Plus,
            onClick: openAdd,
            shortcut: "⌘⇧N",
          }}
        />
      </div>
    </RoleProtectedRoute>
  );
}
