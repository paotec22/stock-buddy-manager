import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { parseBankStatementCsv } from "@/utils/csvImport";
import { toast } from "sonner";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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
  Landmark,
  Scale,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Plus,
  ArrowDownRight,
  Building2,
  CreditCard,
  Wallet,
  HelpCircle,
  Clock,
  Sparkles,
  MoreHorizontal,
  Link2,
} from "lucide-react";
import { formatCurrency } from "@/utils/formatters";
import { getSecureItem, setSecureItem } from "@/utils/secureStorage";
import { resolveSaleItemDisplay } from "@/utils/salesItemResolver";
import { cn } from "@/lib/utils";
import {
  PageHeader,
  PageToolbar,
  StatCard,
  StatCardGrid,
  DataTableShell,
  EmptyState,
} from "@/components/shared";

// Types
export interface CompanyAccount {
  id: string;
  name: string;
  account_number: string;
  bank_name: string;
  type: "bank" | "pos" | "cash_till";
  opening_balance: number;
  current_balance: number;
}

export interface BankTransaction {
  id: string;
  account_id: string;
  account_name: string;
  transaction_date: string;
  amount: number;
  type: "deposit" | "withdrawal";
  reference: string;
  description: string;
  payment_method: string;
  reconciled: boolean;
  matched_sale_id?: string | null;
  matched_expense_id?: string | null;
}

export interface UnreconciledSale {
  id: string;
  sale_date: string;
  total_amount: number;
  amount_paid: number;
  payment_status: string;
  notes?: string;
  item_name?: string;
  customer_name?: string;
}

// Local storage helpers for persistence when backend table isn't migrated
const STORAGE_KEY_ACCOUNTS = "si_manager_company_accounts";
const STORAGE_KEY_BANK_TXNS = "si_manager_bank_transactions";

const DEFAULT_ACCOUNTS: CompanyAccount[] = [
  {
    id: "acc_1",
    name: "FirstBank Main Business",
    account_number: "3081234567",
    bank_name: "First Bank of Nigeria",
    type: "bank",
    opening_balance: 1500000,
    current_balance: 3450000,
  },
  {
    id: "acc_2",
    name: "GTBank Sales & POS",
    account_number: "0129876543",
    bank_name: "Guaranty Trust Bank",
    type: "pos",
    opening_balance: 500000,
    current_balance: 1820000,
  },
  {
    id: "acc_3",
    name: "Showroom Cash Till",
    account_number: "CASH-TILL-01",
    bank_name: "Petty Cash",
    type: "cash_till",
    opening_balance: 100000,
    current_balance: 245000,
  },
];

export default function Reconciliation() {
  const queryClient = useQueryClient();

  // State
  const [selectedAccountId, setSelectedAccountId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<string>("reconciliation");

  // Account Modal state
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [newAccName, setNewAccName] = useState("");
  const [newAccNumber, setNewAccNumber] = useState("");
  const [newBankName, setNewBankName] = useState("");
  const [newAccType, setNewAccType] = useState<"bank" | "pos" | "cash_till">("bank");
  const [newAccBalance, setNewAccBalance] = useState("");

  // Bank Txn Modal state
  const [isTxnModalOpen, setIsTxnModalOpen] = useState(false);
  const [txnAccId, setTxnAccId] = useState("");
  const [txnAmount, setTxnAmount] = useState("");
  const [txnType, setTxnType] = useState<"deposit" | "withdrawal">("deposit");
  const [txnRef, setTxnRef] = useState("");
  const [txnDesc, setTxnDesc] = useState("");
  const [txnDate, setTxnDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [txnMethod, setTxnMethod] = useState("Bank Transfer");

  // CSV Import Modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importAccountId, setImportAccountId] = useState("");
  const [csvText, setCsvText] = useState("");

  // Match Modal
  const [selectedTxnToMatch, setSelectedTxnToMatch] = useState<BankTransaction | null>(null);

  // 1. Fetch Accounts
  const { data: accounts = DEFAULT_ACCOUNTS } = useQuery<CompanyAccount[]>({
    queryKey: ["companyAccounts"],
    queryFn: async () => {
      return getSecureItem<CompanyAccount[]>(STORAGE_KEY_ACCOUNTS, DEFAULT_ACCOUNTS);
    },
  });

  // 2. Fetch Bank Transactions
  const { data: bankTransactions = [] } = useQuery<BankTransaction[]>({
    queryKey: ["bankTransactions"],
    queryFn: async () => {
      const initialTxns: BankTransaction[] = [
        {
          id: "txn_101",
          account_id: "acc_1",
          account_name: "FirstBank Main Business",
          transaction_date: format(new Date(), "yyyy-MM-dd"),
          amount: 250000,
          type: "deposit",
          reference: "NIP/FT/2026100201",
          description: "Transfer from CHIDI OKAFOR - Invoice Payment",
          payment_method: "Bank Transfer",
          reconciled: true,
        },
        {
          id: "txn_102",
          account_id: "acc_2",
          account_name: "GTBank Sales & POS",
          transaction_date: format(new Date(), "yyyy-MM-dd"),
          amount: 180000,
          type: "deposit",
          reference: "POS/MERCH/882190",
          description: "Terminal Settlement POS 882190",
          payment_method: "POS",
          reconciled: false,
        },
        {
          id: "txn_103",
          account_id: "acc_1",
          account_name: "FirstBank Main Business",
          transaction_date: format(new Date(Date.now() - 86400000), "yyyy-MM-dd"),
          amount: 450000,
          type: "deposit",
          reference: "NIP/FT/998122",
          description: "Bulk Hardware Payment",
          payment_method: "Bank Transfer",
          reconciled: false,
        },
      ];
      return getSecureItem<BankTransaction[]>(STORAGE_KEY_BANK_TXNS, initialTxns);
    },
  });

  // 3. Fetch Recorded Sales from Supabase
  const { data: recordedSales = [] } = useQuery({
    queryKey: ["salesForReconciliation"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sales")
        .select(`
          id,
          sale_date,
          total_amount,
          amount_paid,
          payment_status,
          notes,
          customer_id,
          "inventory list" (
            "Item Description"
          )
        `)
        .order("sale_date", { ascending: false });

      if (error) {
        console.error("Error fetching sales for reconciliation:", error);
        return [];
      }

      return (data || []).map((s: any) => {
        const resolved = resolveSaleItemDisplay(s, "General Product Sale", "Showroom");
        return {
          id: s.id,
          sale_date: s.sale_date,
          total_amount: s.total_amount,
          amount_paid: s.amount_paid || s.total_amount,
          payment_status: s.payment_status,
          notes: resolved.notes || undefined,
          item_name: resolved.itemName,
        };
      });
    },
  });

  // Calculate Metrics
  const totalSalesRecorded = useMemo(() => {
    return recordedSales.reduce((acc, sale) => acc + (sale.amount_paid || sale.total_amount || 0), 0);
  }, [recordedSales]);

  const totalBankDeposits = useMemo(() => {
    return bankTransactions
      .filter((t) => t.type === "deposit")
      .reduce((acc, t) => acc + t.amount, 0);
  }, [bankTransactions]);

  const reconciledDeposits = useMemo(() => {
    return bankTransactions
      .filter((t) => t.type === "deposit" && t.reconciled)
      .reduce((acc, t) => acc + t.amount, 0);
  }, [bankTransactions]);

  const reconciliationGap = totalSalesRecorded - totalBankDeposits;
  const reconciledRatioPct =
    totalBankDeposits > 0 ? Math.round((reconciledDeposits / totalBankDeposits) * 100) : 100;

  // Filtered Bank Transactions
  const filteredTxns = useMemo(() => {
    return bankTransactions.filter((t) => {
      const matchesAccount = selectedAccountId === "all" || t.account_id === selectedAccountId;
      const matchesSearch =
        !searchQuery ||
        t.reference.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.amount.toString().includes(searchQuery);
      return matchesAccount && matchesSearch;
    });
  }, [bankTransactions, selectedAccountId, searchQuery]);

  // Handle Add Account
  const handleAddAccount = () => {
    if (!newAccName || !newAccNumber) {
      toast.error("Please fill in the account name and number.");
      return;
    }
    const newAcc: CompanyAccount = {
      id: `acc_${Date.now()}`,
      name: newAccName,
      account_number: newAccNumber,
      bank_name: newBankName || "Commercial Bank",
      type: newAccType,
      opening_balance: parseFloat(newAccBalance) || 0,
      current_balance: parseFloat(newAccBalance) || 0,
    };

    const updated = [...accounts, newAcc];
    setSecureItem(STORAGE_KEY_ACCOUNTS, updated);
    queryClient.setQueryData(["companyAccounts"], updated);
    toast.success("Account added successfully!");
    setIsAccountModalOpen(false);
    setNewAccName("");
    setNewAccNumber("");
    setNewBankName("");
    setNewAccBalance("");
  };

  // Handle Log Bank Transaction
  const handleAddTxn = () => {
    if (!txnAccId || !txnAmount) {
      toast.error("Please select an account and specify an amount.");
      return;
    }

    const acc = accounts.find((a) => a.id === txnAccId);
    const amountNum = parseFloat(txnAmount);

    const newTxn: BankTransaction = {
      id: `txn_${Date.now()}`,
      account_id: txnAccId,
      account_name: acc ? acc.name : "Company Account",
      transaction_date: txnDate,
      amount: amountNum,
      type: txnType,
      reference: txnRef || `REF/${Date.now().toString().slice(-6)}`,
      description: txnDesc || `${txnType === "deposit" ? "Sale Deposit" : "Expense Payment"}`,
      payment_method: txnMethod,
      reconciled: false,
    };

    const updatedTxns = [newTxn, ...bankTransactions];
    setSecureItem(STORAGE_KEY_BANK_TXNS, updatedTxns);
    queryClient.setQueryData(["bankTransactions"], updatedTxns);

    if (acc) {
      const balanceDelta = txnType === "deposit" ? amountNum : -amountNum;
      const updatedAccounts = accounts.map((a) =>
        a.id === acc.id ? { ...a, current_balance: a.current_balance + balanceDelta } : a
      );
      setSecureItem(STORAGE_KEY_ACCOUNTS, updatedAccounts);
      queryClient.setQueryData(["companyAccounts"], updatedAccounts);
    }

    toast.success("Bank transaction logged successfully!");
    setIsTxnModalOpen(false);
    setTxnAmount("");
    setTxnRef("");
    setTxnDesc("");
  };

  // Handle CSV Import
  const handleImportCSV = () => {
    if (!importAccountId || !csvText.trim()) {
      toast.error("Please select an account and paste CSV statement rows.");
      return;
    }

    const acc = accounts.find((a) => a.id === importAccountId);
    let parsedRows: ReturnType<typeof parseBankStatementCsv> = [];
    try {
      parsedRows = parseBankStatementCsv(csvText);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not parse CSV text.");
      return;
    }

    const newTxns: BankTransaction[] = parsedRows.map((row, index) => ({
      id: `txn_csv_${Date.now()}_${index}`,
      account_id: importAccountId,
      account_name: acc ? acc.name : "Imported Account",
      transaction_date: row.dateStr,
      amount: row.amount,
      type: row.type,
      reference: row.reference,
      description: row.description,
      payment_method: "Bank Transfer",
      reconciled: false,
    }));

    if (newTxns.length > 0) {
      const updatedTxns = [...newTxns, ...bankTransactions];
      setSecureItem(STORAGE_KEY_BANK_TXNS, updatedTxns);
      queryClient.setQueryData(["bankTransactions"], updatedTxns);
      toast.success(`Imported ${newTxns.length} statement lines successfully!`);
      setIsImportModalOpen(false);
      setCsvText("");
    } else {
      toast.error("No valid transactions could be parsed from the CSV text.");
    }
  };

  // Handle Auto Match
  const handleAutoReconcile = () => {
    let matchedCount = 0;
    const updated = bankTransactions.map((txn) => {
      if (txn.reconciled) return txn;

      const matchingSale = recordedSales.find(
        (sale) => Math.abs((sale.amount_paid || sale.total_amount) - txn.amount) < 5
      );

      if (matchingSale && txn.type === "deposit") {
        matchedCount++;
        return {
          ...txn,
          reconciled: true,
          matched_sale_id: matchingSale.id,
        };
      }

      return txn;
    });

    if (matchedCount > 0) {
      setSecureItem(STORAGE_KEY_BANK_TXNS, updated);
      queryClient.setQueryData(["bankTransactions"], updated);
      toast.success(`Auto-reconciled ${matchedCount} bank deposits with sales records!`);
    } else {
      toast.info("No exact matching sales found for outstanding bank deposits.");
    }
  };

  // Single Reconcile Toggle
  const toggleReconcile = (txnId: string) => {
    const updated = bankTransactions.map((t) => {
      if (t.id === txnId) {
        const nextState = !t.reconciled;
        toast.success(nextState ? "Transaction marked as Reconciled" : "Transaction marked as Unreconciled");
        return { ...t, reconciled: nextState };
      }
      return t;
    });
    setSecureItem(STORAGE_KEY_BANK_TXNS, updated);
    queryClient.setQueryData(["bankTransactions"], updated);
  };

  // Manual Match Txn with Sale
  const handleMatchWithSale = (saleId: string) => {
    if (!selectedTxnToMatch) return;

    const updated = bankTransactions.map((t) => {
      if (t.id === selectedTxnToMatch.id) {
        return {
          ...t,
          reconciled: true,
          matched_sale_id: saleId,
        };
      }
      return t;
    });

    setSecureItem(STORAGE_KEY_BANK_TXNS, updated);
    queryClient.setQueryData(["bankTransactions"], updated);
    toast.success("Successfully matched bank deposit with sale record!");
    setSelectedTxnToMatch(null);
  };

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "user"]}>
      <div className="space-y-6 pb-20">
        <PageHeader
          title="Bank & Account Reconciliation"
          description="Match bank statement deposits, POS settlements, and cash tills against recorded sales"
          primaryAction={{
            label: "Auto-Reconcile",
            icon: <Sparkles className="h-4 w-4" />,
            onClick: handleAutoReconcile,
          }}
          secondaryActions={[
            {
              label: "Log Statement Line",
              icon: <Plus className="h-4 w-4" />,
              onClick: () => setIsTxnModalOpen(true),
            },
            {
              label: "Import Bank CSV",
              icon: <Upload className="h-4 w-4" />,
              onClick: () => setIsImportModalOpen(true),
            },
            {
              label: "Add Business Account",
              icon: <Building2 className="h-4 w-4" />,
              onClick: () => setIsAccountModalOpen(true),
            },
          ]}
          extraActions={
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" size="default" className="gap-1.5">
                  <HelpCircle className="h-4 w-4 text-brand-deep dark:text-primary" />
                  <span>Guide</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-4 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                  <Scale className="h-4 w-4 text-brand-deep dark:text-primary" />
                  <span>How Bank Reconciliation Works</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Recording a sale confirms what was sold; reconciliation verifies that funds actually landed in your FirstBank, GTBank, or POS settlement account to catch missing receipts or uncollected transfers.
                </p>
              </PopoverContent>
            </Popover>
          }
        />

        {/* 4 Summary KPIs */}
        <StatCardGrid columns={4}>
          <StatCard
            label="Total Recorded Sales"
            value={formatCurrency(totalSalesRecorded)}
            meta="Sales ledger total"
            icon={<CreditCard className="h-4 w-4" />}
            tone="neutral"
          />
          <StatCard
            label="Bank Statement Deposits"
            value={formatCurrency(totalBankDeposits)}
            meta="Funds received in accounts"
            icon={<ArrowDownRight className="h-4 w-4" />}
            tone="success"
          />
          <StatCard
            label="Reconciled Ratio"
            value={`${reconciledRatioPct}%`}
            meta={`${formatCurrency(reconciledDeposits)} verified`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="brand"
          />
          <StatCard
            label="Variance to Reconcile"
            value={formatCurrency(Math.abs(reconciliationGap))}
            meta={reconciliationGap > 0 ? "Sales awaiting bank credit" : "Accounts balanced"}
            icon={
              reconciliationGap > 0 ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )
            }
            tone={reconciliationGap > 0 ? "warning" : "success"}
          />
        </StatCardGrid>

        {/* Connected Business Accounts */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Connected Company Accounts
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsAccountModalOpen(true)}
              className="gap-1 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Account
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {accounts.map((acc) => {
              const isSelected = selectedAccountId === acc.id;
              return (
                <Card
                  key={acc.id}
                  onClick={() => setSelectedAccountId(isSelected ? "all" : acc.id)}
                  className={cn(
                    "cursor-pointer transition-colors p-5 space-y-3",
                    isSelected
                      ? "border-primary bg-brand-tint/20 dark:bg-primary/10"
                      : "hover:border-primary/40"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-muted-foreground capitalize">
                        {acc.type.replace("_", " ")} · {acc.bank_name}
                      </span>
                      <h3 className="font-semibold text-foreground text-base mt-0.5 truncate">
                        {acc.name}
                      </h3>
                      <p className="text-xs font-mono text-muted-foreground mt-0.5 tabular-nums">
                        {acc.account_number}
                      </p>
                    </div>
                    <div className="h-9 w-9 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                      {acc.type === "bank" ? (
                        <Landmark className="h-4 w-4 text-brand-deep dark:text-primary" />
                      ) : acc.type === "pos" ? (
                        <CreditCard className="h-4 w-4 text-brand-deep dark:text-primary" />
                      ) : (
                        <Wallet className="h-4 w-4 text-success" />
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Current Balance</span>
                    <span className="font-bold font-mono tabular-nums text-base text-foreground">
                      {formatCurrency(acc.current_balance)}
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Main Ledger Tabs & Toolbar */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <TabsList className="grid grid-cols-2 w-full lg:w-auto h-10 p-1 bg-muted/60 border border-border rounded-xl">
              <TabsTrigger value="reconciliation" className="text-xs sm:text-sm font-semibold tabular-nums">
                Bank Statement Lines ({filteredTxns.length})
              </TabsTrigger>
              <TabsTrigger value="unreconciled_sales" className="text-xs sm:text-sm font-semibold tabular-nums">
                Unreconciled Sales ({recordedSales.length})
              </TabsTrigger>
            </TabsList>

            <PageToolbar
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search ref, desc, amount..."
              filters={
                <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
                  <SelectTrigger className="w-full sm:w-[190px] h-10 text-xs sm:text-sm bg-card border-border">
                    <SelectValue placeholder="All Accounts" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Accounts</SelectItem>
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          </div>

          <TabsContent value="reconciliation" className="mt-0">
            {filteredTxns.length === 0 ? (
              <EmptyState
                icon={<Landmark className="h-5 w-5" />}
                title="No bank statement lines found"
                description="Log a statement entry manually or import bank statement rows to begin reconciling."
                actionLabel="Log Statement Line"
                onAction={() => setIsTxnModalOpen(true)}
                secondaryActionLabel={selectedAccountId !== "all" || searchQuery ? "Reset Filters" : undefined}
                onSecondaryAction={() => {
                  setSelectedAccountId("all");
                  setSearchQuery("");
                }}
              />
            ) : (
              <DataTableShell
                title="Statement Transactions"
                summary={`${filteredTxns.length} lines`}
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Account</TableHead>
                      <TableHead>Reference / Description</TableHead>
                      <TableHead>Channel</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTxns.map((txn) => (
                      <TableRow key={txn.id} className="hover:bg-muted/30">
                        <TableCell className="text-xs font-mono tabular-nums whitespace-nowrap text-muted-foreground">
                          {txn.transaction_date}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap font-medium text-foreground">
                          {txn.account_name}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-semibold text-foreground">{txn.reference}</div>
                          <div className="text-muted-foreground truncate max-w-[240px]">
                            {txn.description}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {txn.payment_method}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-sm font-mono tabular-nums font-semibold text-right whitespace-nowrap",
                            txn.type === "deposit" ? "text-success" : "text-destructive"
                          )}
                        >
                          {txn.type === "deposit" ? "+" : "-"}
                          {formatCurrency(txn.amount)}
                        </TableCell>
                        <TableCell className="text-center">
                          {txn.reconciled ? (
                            <Badge className="bg-success/15 hover:bg-success/20 text-success border border-success/25 gap-1 text-xs">
                              <CheckCircle2 className="h-3 w-3" /> Reconciled
                            </Badge>
                          ) : (
                            <Badge className="bg-[#F5A623] hover:bg-[#F5A623] text-[#0F172A] border-0 gap-1 text-xs font-semibold">
                              <Clock className="h-3 w-3" /> Pending Match
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label="Statement line actions"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {!txn.reconciled && (
                                <DropdownMenuItem
                                  onClick={() => setSelectedTxnToMatch(txn)}
                                  className="cursor-pointer gap-2"
                                >
                                  <Link2 className="h-3.5 w-3.5" />
                                  <span>Match with Sale</span>
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => toggleReconcile(txn.id)}
                                className="cursor-pointer gap-2"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{txn.reconciled ? "Mark Unreconciled" : "Mark Reconciled"}</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </DataTableShell>
            )}
          </TabsContent>

          <TabsContent value="unreconciled_sales" className="mt-0">
            {recordedSales.length === 0 ? (
              <EmptyState
                icon={<CreditCard className="h-5 w-5" />}
                title="No recorded sales found"
                description="Sales logged in the ledger will appear here for verification against bank deposits."
              />
            ) : (
              <DataTableShell
                title="Sales Ledger Verification"
                summary={`${recordedSales.length} sales`}
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sale Date</TableHead>
                      <TableHead>Item / Notes</TableHead>
                      <TableHead>Payment Status</TableHead>
                      <TableHead className="text-right">Total Amount</TableHead>
                      <TableHead className="text-right">Amount Paid</TableHead>
                      <TableHead className="text-center">Verification</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recordedSales.map((sale) => {
                      const isMatchedInBank = bankTransactions.some(
                        (t) =>
                          t.matched_sale_id === sale.id ||
                          (t.reconciled &&
                            Math.abs(t.amount - (sale.amount_paid || sale.total_amount)) < 5)
                      );
                      return (
                        <TableRow key={sale.id} className="hover:bg-muted/30">
                          <TableCell className="text-xs font-mono tabular-nums whitespace-nowrap text-muted-foreground">
                            {sale.sale_date ? format(new Date(sale.sale_date), "yyyy-MM-dd") : "N/A"}
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="font-medium text-foreground">{sale.item_name}</div>
                            {sale.notes && (
                              <div className="text-muted-foreground truncate max-w-[260px]">
                                {sale.notes}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            <Badge
                              variant={
                                sale.payment_status === "paid"
                                  ? "default"
                                  : sale.payment_status === "part_paid"
                                  ? "secondary"
                                  : "destructive"
                              }
                              className="text-xs capitalize"
                            >
                              {sale.payment_status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm font-mono tabular-nums text-right">
                            {formatCurrency(sale.total_amount)}
                          </TableCell>
                          <TableCell className="text-sm font-mono tabular-nums font-semibold text-right text-success">
                            {formatCurrency(sale.amount_paid || sale.total_amount)}
                          </TableCell>
                          <TableCell className="text-center">
                            {isMatchedInBank ? (
                              <Badge className="bg-success/15 text-success border border-success/25 gap-1 text-xs">
                                <CheckCircle2 className="h-3 w-3" /> Verified
                              </Badge>
                            ) : (
                              <Badge className="bg-[#F5A623] hover:bg-[#F5A623] text-[#0F172A] border-0 gap-1 text-xs font-semibold">
                                <AlertTriangle className="h-3 w-3" /> Awaiting Credit
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </DataTableShell>
            )}
          </TabsContent>
        </Tabs>

        {/* Add Account Modal */}
        <Dialog open={isAccountModalOpen} onOpenChange={setIsAccountModalOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add Business Account or Cash Till</DialogTitle>
              <DialogDescription>
                Add a bank account, POS merchant account, or physical cash till to reconcile against sales.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Account Name</label>
                <Input
                  placeholder="e.g. FirstBank Main Operating"
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Bank / Merchant Name</label>
                <Input
                  placeholder="e.g. First Bank, GTBank, Moniepoint"
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Account / Terminal Number</label>
                <Input
                  placeholder="e.g. 3081234567 or POS-8812"
                  value={newAccNumber}
                  onChange={(e) => setNewAccNumber(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Account Type</label>
                <Select value={newAccType} onValueChange={(val: "bank" | "pos" | "cash_till") => setNewAccType(val)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank">Commercial Bank Account</SelectItem>
                    <SelectItem value="pos">POS Terminal Merchant Account</SelectItem>
                    <SelectItem value="cash_till">Physical Cash Till / Petty Cash</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Opening Balance (₦)</label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={newAccBalance}
                  onChange={(e) => setNewAccBalance(e.target.value)}
                  className="mt-1 font-mono tabular-nums"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAccountModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddAccount}>Save Account</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Log Bank Transaction Modal */}
        <Dialog open={isTxnModalOpen} onOpenChange={setIsTxnModalOpen}>
          <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
              <DialogTitle>Log Bank Statement Line</DialogTitle>
              <DialogDescription>
                Manually record a bank transfer deposit, POS credit, or expense debit from your statement.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Select Company Account</label>
                <Select value={txnAccId} onValueChange={setTxnAccId}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Choose account" />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name} ({acc.bank_name})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Transaction Type</label>
                  <Select value={txnType} onValueChange={(v: "deposit" | "withdrawal") => setTxnType(v)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="deposit">Deposit / Credit (+)</SelectItem>
                      <SelectItem value="withdrawal">Withdrawal / Debit (-)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Amount (₦)</label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={txnAmount}
                    onChange={(e) => setTxnAmount(e.target.value)}
                    className="mt-1 font-mono tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Transaction Date</label>
                  <Input
                    type="date"
                    value={txnDate}
                    onChange={(e) => setTxnDate(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Payment Channel</label>
                  <Select value={txnMethod} onValueChange={setTxnMethod}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Bank Transfer">Bank Transfer (NIP)</SelectItem>
                      <SelectItem value="POS">POS Terminal Card</SelectItem>
                      <SelectItem value="Cash">Cash Deposit</SelectItem>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Bank Reference No. / Session ID</label>
                <Input
                  placeholder="e.g. NIP/FT/2026100299"
                  value={txnRef}
                  onChange={(e) => setTxnRef(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Statement Description / Narration</label>
                <Input
                  placeholder="e.g. Transfer from JOHN DOE for solar inverter"
                  value={txnDesc}
                  onChange={(e) => setTxnDesc(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsTxnModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddTxn}>Save Statement Line</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* CSV Import Modal */}
        <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Import Bank Statement (CSV / Text)</DialogTitle>
              <DialogDescription>
                Paste bank statement lines exported from online banking. Format: <code>Date, Amount, Description, Reference</code>
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Select Target Account</label>
                <Select value={importAccountId} onValueChange={setImportAccountId}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Choose account" />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name} ({acc.bank_name})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Paste Statement Text / CSV Lines</label>
                <textarea
                  rows={6}
                  placeholder={`2026-10-02, 150000, Transfer from Client A, NIP100291\n2026-10-01, 85000, POS Merchant Settlement, POS8821`}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full mt-1 p-2 text-xs font-mono rounded-md border bg-muted/40 focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsImportModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleImportCSV}>Import Lines</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Match Txn Modal */}
        <Dialog open={!!selectedTxnToMatch} onOpenChange={(open) => !open && setSelectedTxnToMatch(null)}>
          <DialogContent className="sm:max-w-[550px]">
            <DialogHeader>
              <DialogTitle>Match Deposit with Recorded Sale</DialogTitle>
              <DialogDescription>
                Select the sales record that corresponds to bank deposit of{" "}
                <strong>{selectedTxnToMatch ? formatCurrency(selectedTxnToMatch.amount) : "₦0"}</strong> on{" "}
                {selectedTxnToMatch?.transaction_date}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2 max-h-[350px] overflow-y-auto">
              {recordedSales.map((sale) => (
                <div
                  key={sale.id}
                  className="p-3 border rounded-lg hover:border-primary cursor-pointer flex items-center justify-between transition-colors bg-card"
                  onClick={() => handleMatchWithSale(sale.id)}
                >
                  <div>
                    <div className="font-semibold text-xs text-foreground">{sale.item_name}</div>
                    <div className="text-xs text-muted-foreground">
                      Date: {sale.sale_date} · Status: {sale.payment_status}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold font-mono tabular-nums text-sm text-success">
                      {formatCurrency(sale.amount_paid || sale.total_amount)}
                    </div>
                    <Button size="sm" variant="secondary" className="h-7 text-xs mt-1">
                      Select & Match
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </RoleProtectedRoute>
  );
}
