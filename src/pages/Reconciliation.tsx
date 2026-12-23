import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { parseBankStatementCsv } from "@/utils/csvImport";
import { toast } from "sonner";
import { format } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  Database,
  Loader2,
} from "lucide-react";
import { formatCurrency } from "@/utils/formatters";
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
import { DEFAULT_ORGANIZATION } from "@/config/organization";
import {
  FINANCE_MIGRATION_FILE,
  fetchBankTransactions,
  fetchCompanyAccounts,
  getFriendlyFinanceError,
  insertBankTransactions,
  insertCompanyAccount,
  updateBankTransactionMatch,
  updateCompanyAccountBalance,
  type BankTransaction,
  type CompanyAccount,
} from "@/services/financeTables";
import { broadcastSync } from "@/lib/realtimeSync";

export type { CompanyAccount, BankTransaction };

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

export default function Reconciliation() {
  const queryClient = useQueryClient();

  // State
  const [selectedAccountId, setSelectedAccountId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<string>("reconciliation");
  const [isSaving, setIsSaving] = useState(false);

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

  // 1. Fetch Accounts from Supabase
  const {
    data: accountsResult,
    isLoading: isLoadingAccounts,
    isError: isAccountsError,
    error: accountsError,
  } = useQuery({
    queryKey: ["companyAccounts"],
    queryFn: fetchCompanyAccounts,
  });

  // 2. Fetch Bank Transactions from Supabase
  const {
    data: txnsResult,
    isLoading: isLoadingTxns,
    isError: isTxnsError,
    error: txnsError,
  } = useQuery({
    queryKey: ["bankTransactions"],
    queryFn: fetchBankTransactions,
  });

  const accounts = useMemo(() => accountsResult?.rows ?? [], [accountsResult?.rows]);
  const bankTransactions = useMemo(() => txnsResult?.rows ?? [], [txnsResult?.rows]);
  const migrationRequired = Boolean(accountsResult?.migrationRequired || txnsResult?.migrationRequired);

  // 3. Fetch Recorded Sales from Supabase
  const { data: recordedSales = [] } = useQuery<UnreconciledSale[]>({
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
          id: String(s.id),
          sale_date: String(s.sale_date ?? ""),
          total_amount: Number(s.total_amount) || 0,
          amount_paid: Number(s.amount_paid || s.total_amount) || 0,
          payment_status: String(s.payment_status ?? ""),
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
    totalBankDeposits > 0 ? Math.round((reconciledDeposits / totalBankDeposits) * 100) : 0;

  // Filtered Bank Transactions
  const filteredTxns = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return bankTransactions.filter((t) => {
      const matchesAccount = selectedAccountId === "all" || t.account_id === selectedAccountId;
      const matchesSearch =
        !searchQuery ||
        t.reference.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.amount.toString().includes(searchQuery);
      return matchesAccount && matchesSearch;
    });
  }, [bankTransactions, selectedAccountId, searchQuery]);

  const refreshReconciliation = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["companyAccounts"] }),
      queryClient.invalidateQueries({ queryKey: ["bankTransactions"] }),
    ]);
    broadcastSync(["reconciliation"], { queryClient });
  };

  // Handle Add Account
  const handleAddAccount = async () => {
    if (!newAccName.trim() || !newAccNumber.trim()) {
      toast.error("Please fill in the account name and number.");
      return;
    }
    const opening = parseFloat(newAccBalance) || 0;
    setIsSaving(true);
    try {
      await insertCompanyAccount({
        name: newAccName.trim(),
        account_number: newAccNumber.trim(),
        bank_name: newBankName.trim() || "Commercial Bank",
        type: newAccType,
        opening_balance: opening,
        current_balance: opening,
      });
      await refreshReconciliation();
      toast.success("Account saved to database.");
      setIsAccountModalOpen(false);
      setNewAccName("");
      setNewAccNumber("");
      setNewBankName("");
      setNewAccBalance("");
    } catch (err) {
      toast.error(getFriendlyFinanceError(err, "Could not add business account."));
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Log Bank Transaction
  const handleAddTxn = async () => {
    const amountNum = parseFloat(txnAmount);
    if (!txnAccId || !Number.isFinite(amountNum) || amountNum <= 0) {
      toast.error("Please select an account and specify a positive amount.");
      return;
    }

    const acc = accounts.find((a) => a.id === txnAccId);
    setIsSaving(true);
    try {
      await insertBankTransactions([
        {
          account_id: txnAccId,
          account_name: acc ? acc.name : "Company Account",
          transaction_date: txnDate,
          amount: amountNum,
          type: txnType,
          reference: txnRef.trim() || `REF/${Date.now().toString().slice(-6)}`,
          description:
            txnDesc.trim() || (txnType === "deposit" ? "Sale Deposit" : "Expense Payment"),
          payment_method: txnMethod,
          reconciled: false,
        },
      ]);

      if (acc) {
        const balanceDelta = txnType === "deposit" ? amountNum : -amountNum;
        await updateCompanyAccountBalance(acc.id, acc.current_balance + balanceDelta);
      }

      await refreshReconciliation();
      toast.success("Bank transaction logged to database.");
      setIsTxnModalOpen(false);
      setTxnAmount("");
      setTxnRef("");
      setTxnDesc("");
    } catch (err) {
      toast.error(getFriendlyFinanceError(err, "Could not log statement transaction."));
    } finally {
      setIsSaving(false);
    }
  };

  // Handle CSV Import
  const handleImportCSV = async () => {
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

    if (parsedRows.length === 0) {
      toast.error("No valid transactions could be parsed from the CSV text.");
      return;
    }

    setIsSaving(true);
    try {
      await insertBankTransactions(
        parsedRows.map((row) => ({
          account_id: importAccountId,
          account_name: acc ? acc.name : "Imported Account",
          transaction_date: row.dateStr,
          amount: row.amount,
          type: row.type,
          reference: row.reference,
          description: row.description,
          payment_method: "Bank Transfer",
          reconciled: false,
        }))
      );

      await refreshReconciliation();
      toast.success(`Imported ${parsedRows.length} statement lines into database.`);
      setIsImportModalOpen(false);
      setCsvText("");
    } catch (err) {
      toast.error(getFriendlyFinanceError(err, "Could not import CSV statement rows."));
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Auto Match
  const handleAutoReconcile = async () => {
    const matchesToPersist: Array<{ txnId: string; saleId: string }> = [];
    const usedSaleIds = new Set(
      bankTransactions.map((t) => t.matched_sale_id).filter(Boolean) as string[]
    );

    for (const txn of bankTransactions) {
      if (txn.reconciled || txn.type !== "deposit") continue;
      const matchingSale = recordedSales.find(
        (sale) =>
          !usedSaleIds.has(sale.id) &&
          Math.abs((sale.amount_paid || sale.total_amount) - txn.amount) < 5
      );
      if (matchingSale) {
        usedSaleIds.add(matchingSale.id);
        matchesToPersist.push({ txnId: txn.id, saleId: matchingSale.id });
      }
    }

    if (matchesToPersist.length === 0) {
      toast.info("No exact matching sales found for outstanding bank deposits.");
      return;
    }

    setIsSaving(true);
    try {
      await Promise.all(
        matchesToPersist.map(({ txnId, saleId }) =>
          updateBankTransactionMatch(txnId, { reconciled: true, matched_sale_id: saleId })
        )
      );
      await refreshReconciliation();
      toast.success(`Auto-reconciled ${matchesToPersist.length} bank deposits with sales records!`);
    } catch (err) {
      toast.error(getFriendlyFinanceError(err, "Could not save auto-reconciliation matches."));
    } finally {
      setIsSaving(false);
    }
  };

  // Single Reconcile Toggle
  const toggleReconcile = async (txn: BankTransaction) => {
    const nextState = !txn.reconciled;
    try {
      await updateBankTransactionMatch(txn.id, {
        reconciled: nextState,
        matched_sale_id: nextState ? txn.matched_sale_id ?? null : null,
      });
      await refreshReconciliation();
      toast.success(
        nextState ? "Transaction marked as Reconciled" : "Transaction marked as Unreconciled"
      );
    } catch (err) {
      toast.error(getFriendlyFinanceError(err, "Could not update transaction status."));
    }
  };

  // Manual Match Txn with Sale
  const handleMatchWithSale = async (saleId: string) => {
    if (!selectedTxnToMatch) return;

    try {
      await updateBankTransactionMatch(selectedTxnToMatch.id, {
        reconciled: true,
        matched_sale_id: saleId,
      });
      await refreshReconciliation();
      toast.success("Successfully matched bank deposit with sale record!");
      setSelectedTxnToMatch(null);
    } catch (err) {
      toast.error(getFriendlyFinanceError(err, "Could not match bank deposit."));
    }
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
                  Recording a sale confirms what was sold; reconciliation verifies that funds actually landed in your bank, POS settlement, or cash till account to catch missing receipts or uncollected transfers.
                </p>
              </PopoverContent>
            </Popover>
          }
        />

        {migrationRequired && (
          <Alert className="border-warning/60 bg-warning/10 text-foreground">
            <Database className="h-4 w-4 text-foreground" />
            <AlertTitle className="text-xs font-bold uppercase tracking-wider">
              Database Migration Required
            </AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground mt-1">
              The <code>company_accounts</code> and <code>bank_transactions</code> tables are not created yet. Run{" "}
              <code>{FINANCE_MIGRATION_FILE}</code> in your Supabase Dashboard SQL Editor to enable live reconciliation.
            </AlertDescription>
          </Alert>
        )}

        {(isAccountsError || isTxnsError) && (
          <Alert variant="destructive">
            <AlertTitle className="text-xs font-bold uppercase tracking-wider">
              Unable to load reconciliation data
            </AlertTitle>
            <AlertDescription className="text-xs">
              {getFriendlyFinanceError(accountsError ?? txnsError, "Please check your connection and try again.")}
            </AlertDescription>
          </Alert>
        )}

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

          {isLoadingAccounts ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading accounts...</span>
            </div>
          ) : accounts.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title="No business accounts added yet"
              description="Add your bank account, POS settlement account, or showroom cash till to start matching deposits."
              actionLabel="Add Business Account"
              onAction={() => setIsAccountModalOpen(true)}
            />
          ) : (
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
          )}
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
            {isLoadingTxns ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading statement lines...</span>
              </div>
            ) : filteredTxns.length === 0 ? (
              <EmptyState
                icon={<Landmark className="h-5 w-5" />}
                title="No bank statement lines found"
                description="Log a statement entry manually or import bank statement rows to begin reconciling."
                actionLabel={accounts.length === 0 ? "Add Business Account" : "Log Statement Line"}
                onAction={() =>
                  accounts.length === 0 ? setIsAccountModalOpen(true) : setIsTxnModalOpen(true)
                }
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
                                onClick={() => toggleReconcile(txn)}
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
                  placeholder="e.g. Main Operating Account"
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Bank / Merchant Name</label>
                <Input
                  placeholder={`e.g. ${DEFAULT_ORGANIZATION.bankDetails.bankName}, GTBank`}
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Account / Terminal Number</label>
                <Input
                  placeholder="e.g. 1000145362 or POS-8812"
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
                <label className="text-xs font-medium text-muted-foreground">
                  Opening Balance ({DEFAULT_ORGANIZATION.defaultCurrency.symbol})
                </label>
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
              <Button variant="outline" onClick={() => setIsAccountModalOpen(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={handleAddAccount} disabled={isSaving || migrationRequired}>
                {isSaving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                Save Account
              </Button>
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
                    <SelectValue placeholder={accounts.length === 0 ? "Add an account first" : "Choose account"} />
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
                  <label className="text-xs font-medium text-muted-foreground">
                    Amount ({DEFAULT_ORGANIZATION.defaultCurrency.symbol})
                  </label>
                  <Input
                    type="number"
                    min="0"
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
              <Button variant="outline" onClick={() => setIsTxnModalOpen(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={handleAddTxn} disabled={isSaving || migrationRequired || accounts.length === 0}>
                {isSaving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                Save Statement Line
              </Button>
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
                    <SelectValue placeholder={accounts.length === 0 ? "Add an account first" : "Choose account"} />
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
              <Button variant="outline" onClick={() => setIsImportModalOpen(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={handleImportCSV} disabled={isSaving || migrationRequired || accounts.length === 0}>
                {isSaving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                Import Lines
              </Button>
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
                <strong>{selectedTxnToMatch ? formatCurrency(selectedTxnToMatch.amount) : formatCurrency(0)}</strong> on{" "}
                {selectedTxnToMatch?.transaction_date}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2 max-h-[350px] overflow-y-auto">
              {recordedSales.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">
                  No recorded sales available to match yet.
                </p>
              ) : (
                recordedSales.map((sale) => (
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
                        Select &amp; Match
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </RoleProtectedRoute>
  );
}
