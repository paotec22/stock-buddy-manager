import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CalendarIcon,
  Wrench,
  DollarSign,
  PlusCircle,
  Clock,
  Trash2,
  MapPin,
  TrendingDown,
  Loader2,
  MoreHorizontal,
} from "lucide-react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { toast } from "sonner";
import { formatCurrency } from "@/utils/formatters";
import {
  PageHeader,
  PageToolbar,
  StatCard,
  StatCardGrid,
  DataTableShell,
  EmptyState,
  LoadingState,
} from "@/components/shared";

const EXPENSE_CATEGORIES = [
  "Utilities",
  "Rent",
  "Salaries",
  "Supplies",
  "Maintenance",
  "Transport",
  "Other",
];

const LOCATIONS = ["Ikeja", "Cement"];

interface ExpenseRecord {
  id: number;
  description: string;
  amount: number;
  category: string;
  location: string;
  expense_date: string;
  created_at: string;
}

interface InstallationRecord {
  id: number;
  description: string;
  amount: number;
  installation_date: string;
  created_at: string;
}

export default function Expenses() {
  const queryClient = useQueryClient();
  const expenseInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<string>("record");
  const [entryMode, setEntryMode] = useState<"expense" | "installation">("expense");

  // Expense form state
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [expenseDate, setExpenseDate] = useState<Date>(new Date());
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);

  // Installation form state
  const [installationDescription, setInstallationDescription] = useState("");
  const [installationAmount, setInstallationAmount] = useState("");
  const [installationDate, setInstallationDate] = useState<Date>(new Date());
  const [isSubmittingInstallation, setIsSubmittingInstallation] = useState(false);

  // History filtering state
  const [searchFilter, setSearchFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Fetch recent expenses
  const { data: expenses = [], isLoading: isLoadingExpenses } = useQuery({
    queryKey: ["expenses-records"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .order("expense_date", { ascending: false })
        .limit(100);

      if (error) throw error;
      return (data || []) as ExpenseRecord[];
    },
  });

  // Fetch recent installations
  const { data: installations = [] } = useQuery({
    queryKey: ["installations-records"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("installations")
        .select("*")
        .order("installation_date", { ascending: false })
        .limit(50);

      if (error) throw error;
      return (data || []) as InstallationRecord[];
    },
  });

  // Calculations for current month KPIs
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  const thisMonthExpenses = expenses.filter((e) => {
    const d = new Date(e.expense_date);
    return d >= monthStart && d <= monthEnd;
  });

  const thisMonthTotalExpense = thisMonthExpenses.reduce(
    (acc, curr) => acc + Number(curr.amount || 0),
    0
  );

  const thisMonthInstallations = installations.filter((i) => {
    const d = new Date(i.installation_date);
    return d >= monthStart && d <= monthEnd;
  });

  const thisMonthTotalInstallation = thisMonthInstallations.reduce(
    (acc, curr) => acc + Number(curr.amount || 0),
    0
  );

  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !amount || !category || !selectedLocation || !expenseDate) {
      toast.error("Please fill in all expense fields");
      return;
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error("Please enter a valid expense amount");
      return;
    }

    setIsSubmittingExpense(true);
    try {
      const { error } = await supabase.from("expenses").insert({
        description,
        amount: numericAmount,
        category,
        location: selectedLocation,
        expense_date: expenseDate.toISOString(),
        user_id: (await supabase.auth.getUser()).data.user?.id,
      });
      if (error) throw error;
      toast.success("Expense recorded successfully");
      setDescription("");
      setAmount("");
      setCategory("");
      setSelectedLocation("");
      setExpenseDate(new Date());
      queryClient.invalidateQueries({ queryKey: ["expenses-records"] });
      queryClient.invalidateQueries({ queryKey: ["monthly-expenses"] });
    } catch (err) {
      console.error("Error recording expense:", err);
      toast.error("Failed to record expense");
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  const handleInstallationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!installationDescription || !installationAmount || !installationDate) {
      toast.error("Please fill in all installation fields");
      return;
    }

    const numericAmount = parseFloat(installationAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error("Please enter a valid installation fee");
      return;
    }

    setIsSubmittingInstallation(true);
    try {
      const { error } = await supabase.from("installations").insert({
        description: installationDescription,
        amount: numericAmount,
        installation_date: installationDate.toISOString(),
        user_id: (await supabase.auth.getUser()).data.user?.id,
      });
      if (error) throw error;
      toast.success("Installation recorded successfully");
      setInstallationDescription("");
      setInstallationAmount("");
      setInstallationDate(new Date());
      queryClient.invalidateQueries({ queryKey: ["installations-records"] });
    } catch (err) {
      console.error("Error recording installation:", err);
      toast.error("Failed to record installation");
    } finally {
      setIsSubmittingInstallation(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    setDeletingId(id);
    try {
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw error;
      toast.success("Expense removed");
      queryClient.invalidateQueries({ queryKey: ["expenses-records"] });
      queryClient.invalidateQueries({ queryKey: ["monthly-expenses"] });
    } catch (err) {
      console.error("Error deleting expense:", err);
      toast.error("Failed to delete expense");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteInstallation = async (id: number) => {
    setDeletingId(id);
    try {
      const { error } = await supabase.from("installations").delete().eq("id", id);
      if (error) throw error;
      toast.success("Installation record removed");
      queryClient.invalidateQueries({ queryKey: ["installations-records"] });
    } catch (err) {
      console.error("Error deleting installation:", err);
      toast.error("Failed to delete installation");
    } finally {
      setDeletingId(null);
    }
  };

  // Filtered expenses list
  const filteredExpenses = expenses.filter((e) => {
    const matchesSearch =
      e.description.toLowerCase().includes(searchFilter.toLowerCase()) ||
      e.category.toLowerCase().includes(searchFilter.toLowerCase());
    const matchesLocation =
      locationFilter === "all" ||
      e.location?.toLowerCase() === locationFilter.toLowerCase();
    return matchesSearch && matchesLocation;
  });

  const handleJumpToEntry = () => {
    setActiveTab("record");
    setTimeout(() => expenseInputRef.current?.focus(), 60);
  };

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "user"]}>
      <div className="space-y-6 pb-12">
        <PageHeader
          title="Expenses & Installations"
          description="Log operating costs, utilities, rent, and customer installation charges"
          meta="Finance"
          primaryAction={{
            label: "New Entry",
            icon: <PlusCircle className="h-4 w-4" />,
            onClick: handleJumpToEntry,
          }}
        />

        <StatCardGrid columns={3}>
          <StatCard
            label="This Month's Overhead"
            value={formatCurrency(thisMonthTotalExpense)}
            meta={`${thisMonthExpenses.length} entries recorded`}
            icon={<TrendingDown className="h-4 w-4" />}
            tone="destructive"
          />
          <StatCard
            label="This Month's Installations"
            value={formatCurrency(thisMonthTotalInstallation)}
            meta={`${thisMonthInstallations.length} job charges recorded`}
            icon={<Wrench className="h-4 w-4" />}
            tone="brand"
          />
          <StatCard
            label="Active Branches"
            value={LOCATIONS.join(" · ")}
            meta={`${LOCATIONS.length} cost centers tracked`}
            icon={<MapPin className="h-4 w-4" />}
            tone="neutral"
          />
        </StatCardGrid>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full sm:w-auto grid-cols-2 h-11 p-1 bg-muted/60 border border-border rounded-xl">
            <TabsTrigger
              value="record"
              className="flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-lg"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Record Entry</span>
            </TabsTrigger>
            <TabsTrigger
              value="history"
              className="flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-lg tabular-nums"
            >
              <Clock className="h-4 w-4" />
              <span>Recent Activity ({expenses.length + installations.length})</span>
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Focused Single-Card Form with Mode Switcher */}
          <TabsContent value="record" className="focus-visible:outline-none">
            <Card className="max-w-2xl p-5 sm:p-6 space-y-5">
              {/* Entry type segmented switch */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    {entryMode === "expense"
                      ? "Log Operating Expense"
                      : "Log Installation Charge"}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {entryMode === "expense"
                      ? "Record business overheads, utilities, salaries, or local supplies."
                      : "Record site technician labor and setup fees for client deliveries."}
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-border bg-secondary/50 p-1 shrink-0 self-start">
                  <button
                    type="button"
                    onClick={() => setEntryMode("expense")}
                    className={cn(
                      "px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5",
                      entryMode === "expense"
                        ? "bg-card text-foreground border border-border"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <DollarSign className="h-3.5 w-3.5" />
                    <span>Operating Cost</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode("installation")}
                    className={cn(
                      "px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5",
                      entryMode === "installation"
                        ? "bg-card text-foreground border border-border"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>Installation</span>
                  </button>
                </div>
              </div>

              {entryMode === "expense" ? (
                <form onSubmit={handleExpenseSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="description"
                      className="block text-xs font-medium text-muted-foreground mb-1.5"
                    >
                      Expense description
                    </label>
                    <Input
                      ref={expenseInputRef}
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="e.g., Office Internet, Generator Diesel, Warehouse Rent"
                      className="h-10 text-sm"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="amount"
                        className="block text-xs font-medium text-muted-foreground mb-1.5"
                      >
                        Amount (₦)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-2.5 text-sm font-semibold text-muted-foreground">
                          ₦
                        </span>
                        <Input
                          id="amount"
                          type="number"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="0.00"
                          min="0"
                          step="0.01"
                          className="pl-8 h-10 text-sm font-mono tabular-nums font-semibold"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="category"
                        className="block text-xs font-medium text-muted-foreground mb-1.5"
                      >
                        Category
                      </label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger id="category" className="h-10 text-sm">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {EXPENSE_CATEGORIES.map((cat) => (
                            <SelectItem key={cat} value={cat}>
                              {cat}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="location"
                        className="block text-xs font-medium text-muted-foreground mb-1.5"
                      >
                        Branch / location
                      </label>
                      <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                        <SelectTrigger id="location" className="h-10 text-sm">
                          <SelectValue placeholder="Select branch" />
                        </SelectTrigger>
                        <SelectContent>
                          {LOCATIONS.map((loc) => (
                            <SelectItem key={loc} value={loc}>
                              {loc} Branch
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                        Expense date
                      </label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal h-10 text-sm",
                              !expenseDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {expenseDate ? format(expenseDate, "dd MMM yyyy") : <span>Pick date</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={expenseDate}
                            onSelect={(date) => date && setExpenseDate(date)}
                            initialFocus
                            className="p-3 pointer-events-auto"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {parseFloat(amount) > 0
                        ? `Total to record: ${formatCurrency(parseFloat(amount))}`
                        : "Enter details to log operating expense"}
                    </span>
                    <Button
                      type="submit"
                      disabled={isSubmittingExpense}
                      className="min-h-[44px] px-6 text-sm font-semibold"
                    >
                      {isSubmittingExpense ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          <span>Recording...</span>
                        </>
                      ) : (
                        <>
                          <PlusCircle className="mr-2 h-4 w-4" />
                          <span>Save Operating Expense</span>
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleInstallationSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="installationDescription"
                      className="block text-xs font-medium text-muted-foreground mb-1.5"
                    >
                      Installation details
                    </label>
                    <Input
                      id="installationDescription"
                      value={installationDescription}
                      onChange={(e) => setInstallationDescription(e.target.value)}
                      placeholder="e.g., 5kVA Solar Inverter Setup at Victoria Island"
                      className="h-10 text-sm"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="installationAmount"
                        className="block text-xs font-medium text-muted-foreground mb-1.5"
                      >
                        Charge amount (₦)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-2.5 text-sm font-semibold text-muted-foreground">
                          ₦
                        </span>
                        <Input
                          id="installationAmount"
                          type="number"
                          value={installationAmount}
                          onChange={(e) => setInstallationAmount(e.target.value)}
                          placeholder="0.00"
                          min="0"
                          step="0.01"
                          className="pl-8 h-10 text-sm font-mono tabular-nums font-semibold"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                        Installation date
                      </label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal h-10 text-sm",
                              !installationDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {installationDate ? (
                              format(installationDate, "dd MMM yyyy")
                            ) : (
                              <span>Pick date</span>
                            )}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={installationDate}
                            onSelect={(date) => date && setInstallationDate(date)}
                            initialFocus
                            className="p-3 pointer-events-auto"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground bg-secondary/40 rounded-lg px-3 py-2.5">
                    Installation charges are logged as service job records in the reports and analytics ledger.
                  </p>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {parseFloat(installationAmount) > 0
                        ? `Charge fee: ${formatCurrency(parseFloat(installationAmount))}`
                        : "Enter fee and installation date"}
                    </span>
                    <Button
                      type="submit"
                      disabled={isSubmittingInstallation}
                      className="min-h-[44px] px-6 text-sm font-semibold"
                    >
                      {isSubmittingInstallation ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          <span>Recording...</span>
                        </>
                      ) : (
                        <>
                          <Wrench className="mr-2 h-4 w-4" />
                          <span>Save Installation Job</span>
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          </TabsContent>

          {/* Tab 2: Recent Records & History */}
          <TabsContent value="history" className="space-y-5 focus-visible:outline-none">
            <PageToolbar
              searchValue={searchFilter}
              onSearchChange={setSearchFilter}
              searchPlaceholder="Search expense description or category..."
              filters={
                <Select value={locationFilter} onValueChange={setLocationFilter}>
                  <SelectTrigger className="h-10 w-full sm:w-40 text-xs sm:text-sm bg-card border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {LOCATIONS.map((loc) => (
                      <SelectItem key={loc} value={loc.toLowerCase()}>
                        {loc}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />

            {isLoadingExpenses ? (
              <LoadingState label="Loading expense records..." />
            ) : filteredExpenses.length === 0 ? (
              <EmptyState
                icon={<TrendingDown className="h-5 w-5" />}
                title="No matching expenses found"
                description="Log an operating expense or clear your current branch/search filter."
                actionLabel="Record Expense"
                onAction={handleJumpToEntry}
                secondaryActionLabel={
                  searchFilter || locationFilter !== "all" ? "Reset Filters" : undefined
                }
                onSecondaryAction={() => {
                  setSearchFilter("");
                  setLocationFilter("all");
                }}
              />
            ) : (
              <DataTableShell
                title="Operating Expenses"
                summary={`${filteredExpenses.length} entries`}
              >
                {/* Mobile Card List (< sm) */}
                <div className="block sm:hidden divide-y divide-border p-4 space-y-3">
                  {filteredExpenses.map((expense) => (
                    <div key={expense.id} className="pt-3 first:pt-0 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium text-foreground block">
                            {expense.description}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {format(new Date(expense.expense_date), "dd MMM yyyy")} ·{" "}
                            {expense.category} · {expense.location}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-sm text-foreground shrink-0">
                          {formatCurrency(Number(expense.amount || 0))}
                        </span>
                      </div>
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={deletingId === expense.id}
                          onClick={() => handleDeleteExpense(expense.id)}
                          className="min-h-[44px] px-3 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        >
                          {deletingId === expense.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                          )}
                          Delete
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
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Branch</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right w-[70px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredExpenses.map((expense) => (
                        <TableRow key={expense.id} className="hover:bg-muted/30">
                          <TableCell className="text-xs font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                            {format(new Date(expense.expense_date), "dd/MM/yyyy")}
                          </TableCell>
                          <TableCell className="text-sm font-medium text-foreground">
                            {expense.description}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-xs font-medium">
                              {expense.category}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {expense.location}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-semibold text-sm text-foreground">
                            {formatCurrency(Number(expense.amount || 0))}
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  aria-label="Expense row actions"
                                >
                                  {deletingId === expense.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <MoreHorizontal className="h-4 w-4" />
                                  )}
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => handleDeleteExpense(expense.id)}
                                  disabled={deletingId === expense.id}
                                  className="text-destructive focus:text-destructive cursor-pointer gap-2"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Delete record</span>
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

            {/* Installation Activity Table */}
            {installations.length > 0 && (
              <DataTableShell
                title="Installation Charges"
                summary={`${installations.length} job records`}
              >
                {/* Mobile Card List (< sm) */}
                <div className="block sm:hidden divide-y divide-border p-4 space-y-3">
                  {installations.map((inst) => (
                    <div key={inst.id} className="pt-3 first:pt-0 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium text-foreground block">
                            {inst.description}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {format(new Date(inst.installation_date), "dd MMM yyyy")}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-sm text-foreground shrink-0">
                          {formatCurrency(Number(inst.amount || 0))}
                        </span>
                      </div>
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={deletingId === inst.id}
                          onClick={() => handleDeleteInstallation(inst.id)}
                          className="min-h-[44px] px-3 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        >
                          {deletingId === inst.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                          )}
                          Delete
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
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Fee Charged</TableHead>
                        <TableHead className="text-right w-[70px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {installations.map((inst) => (
                        <TableRow key={inst.id} className="hover:bg-muted/30">
                          <TableCell className="text-xs font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                            {format(new Date(inst.installation_date), "dd/MM/yyyy")}
                          </TableCell>
                          <TableCell className="text-sm font-medium text-foreground">
                            {inst.description}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-semibold text-sm text-foreground">
                            {formatCurrency(Number(inst.amount || 0))}
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  aria-label="Installation row actions"
                                >
                                  {deletingId === inst.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <MoreHorizontal className="h-4 w-4" />
                                  )}
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => handleDeleteInstallation(inst.id)}
                                  disabled={deletingId === inst.id}
                                  className="text-destructive focus:text-destructive cursor-pointer gap-2"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Delete record</span>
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
          </TabsContent>
        </Tabs>
      </div>
    </RoleProtectedRoute>
  );
}
