import { supabase } from "@/lib/supabase";
import { isMissingRpcError, RPC_MIGRATION_FILE } from "@/utils/supabaseRpc";

export { RPC_MIGRATION_FILE };

/**
 * Shared types and Supabase query helpers for Stock Purchases and
 * Bank Reconciliation tables (`purchases`, `company_accounts`,
 * `bank_transactions`).
 */

export interface StockPurchaseRecord {
  id: string;
  vendor_name: string;
  item_name: string;
  inventory_id?: number | null;
  unit_cost_price: number;
  quantity: number;
  total_cost: number;
  retail_price: number;
  payment_account: string;
  invoice_ref: string;
  location: string;
  purchase_date: string;
  notes?: string | null;
  created_at: string;
}

export interface NewStockPurchaseInput {
  vendor_name: string;
  item_name: string;
  inventory_id?: number | null;
  unit_cost_price: number;
  quantity: number;
  total_cost: number;
  retail_price: number;
  payment_account: string;
  invoice_ref: string;
  location: string;
  purchase_date: string;
  notes?: string | null;
}

export interface CompanyAccount {
  id: string;
  name: string;
  account_number: string;
  bank_name: string;
  type: "bank" | "pos" | "cash_till";
  opening_balance: number;
  current_balance: number;
  created_at?: string;
}

export interface NewCompanyAccountInput {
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
  created_at?: string;
}

export interface NewBankTransactionInput {
  account_id: string;
  account_name: string;
  transaction_date: string;
  amount: number;
  type: "deposit" | "withdrawal";
  reference: string;
  description: string;
  payment_method: string;
  reconciled?: boolean;
  matched_sale_id?: string | null;
}

export const FINANCE_MIGRATION_FILE =
  "supabase/migrations/20261223000000_purchases_reconciliation_tables.sql";

/**
 * Detects Postgres / PostgREST errors indicating a table has not yet been
 * created via SQL migration.
 */
export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string; details?: string };
  const code = String(err.code ?? "").toUpperCase();
  if (code === "42P01" || code === "PGRST205") return true;
  const text = `${err.message ?? ""} ${err.details ?? ""}`.toLowerCase();
  return (
    text.includes("does not exist") ||
    text.includes("could not find the table") ||
    text.includes("schema cache")
  );
}

export function getFriendlyFinanceError(error: unknown, fallback: string): string {
  if (isMissingTableError(error)) {
    return `Database table is missing. Run ${FINANCE_MIGRATION_FILE} in your Supabase SQL Editor.`;
  }
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return fallback;
}

// ---------------------------------------------------------------------------
// Purchases queries & mutations
// ---------------------------------------------------------------------------

export async function fetchStockPurchases(): Promise<{
  rows: StockPurchaseRecord[];
  migrationRequired: boolean;
}> {
  const { data, error } = await (supabase.from("purchases" as never) as any)
    .select("*")
    .order("purchase_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      return { rows: [], migrationRequired: true };
    }
    throw error;
  }

  const rows: StockPurchaseRecord[] = (data ?? []).map((r: any) => ({
    id: String(r.id),
    vendor_name: String(r.vendor_name ?? ""),
    item_name: String(r.item_name ?? ""),
    inventory_id: r.inventory_id ?? null,
    unit_cost_price: Number(r.unit_cost_price) || 0,
    quantity: Number(r.quantity) || 0,
    total_cost: Number(r.total_cost) || 0,
    retail_price: Number(r.retail_price) || 0,
    payment_account: String(r.payment_account ?? ""),
    invoice_ref: String(r.invoice_ref ?? ""),
    location: String(r.location ?? ""),
    purchase_date: String(r.purchase_date ?? ""),
    notes: r.notes ?? null,
    created_at: String(r.created_at ?? ""),
  }));

  return { rows, migrationRequired: false };
}

export async function insertStockPurchase(
  input: NewStockPurchaseInput
): Promise<StockPurchaseRecord> {
  const { data, error } = await (supabase.from("purchases" as never) as any)
    .insert(input)
    .select("*")
    .single();

  if (error) throw error;
  return {
    ...data,
    id: String(data.id),
    unit_cost_price: Number(data.unit_cost_price) || 0,
    quantity: Number(data.quantity) || 0,
    total_cost: Number(data.total_cost) || 0,
    retail_price: Number(data.retail_price) || 0,
  };
}

export interface AtomicPurchaseResult {
  purchase: StockPurchaseRecord;
  inventoryRestocked: boolean;
  priceUpdated: boolean;
  newQuantity: number | null;
  newPrice: number | null;
  usedFallback: boolean;
}

function normalizePurchaseRecord(raw: any): StockPurchaseRecord {
  return {
    id: String(raw?.id ?? ""),
    vendor_name: String(raw?.vendor_name ?? ""),
    item_name: String(raw?.item_name ?? ""),
    inventory_id: raw?.inventory_id ?? null,
    unit_cost_price: Number(raw?.unit_cost_price) || 0,
    quantity: Number(raw?.quantity) || 0,
    total_cost: Number(raw?.total_cost) || 0,
    retail_price: Number(raw?.retail_price) || 0,
    payment_account: String(raw?.payment_account ?? ""),
    invoice_ref: String(raw?.invoice_ref ?? ""),
    location: String(raw?.location ?? ""),
    purchase_date: String(raw?.purchase_date ?? ""),
    notes: raw?.notes ?? null,
    created_at: String(raw?.created_at ?? ""),
  };
}

/**
 * Records a stock purchase and atomically increments linked inventory stock
 * via the Postgres `record_stock_purchase` RPC. Falls back gracefully to a
 * plain `purchases` insert if the additive SQL migration has not yet been run.
 */
export async function recordStockPurchaseAtomic(
  input: NewStockPurchaseInput,
  options: { updateRetailPrice?: boolean } = {}
): Promise<AtomicPurchaseResult> {
  const { data, error } = await (supabase.rpc as any)("record_stock_purchase", {
    p_vendor_name: input.vendor_name,
    p_item_name: input.item_name,
    p_unit_cost_price: input.unit_cost_price,
    p_quantity: input.quantity,
    p_retail_price: input.retail_price,
    p_payment_account: input.payment_account,
    p_invoice_ref: input.invoice_ref,
    p_location: input.location,
    p_purchase_date: input.purchase_date,
    p_inventory_id: input.inventory_id ?? null,
    p_notes: input.notes ?? null,
    p_update_retail_price: Boolean(options.updateRetailPrice),
  });

  if (error) {
    if (isMissingRpcError(error)) {
      const purchase = await insertStockPurchase(input);
      return {
        purchase,
        inventoryRestocked: false,
        priceUpdated: false,
        newQuantity: null,
        newPrice: null,
        usedFallback: true,
      };
    }
    throw error;
  }

  const payload = (data ?? {}) as Record<string, any>;
  const purchase = normalizePurchaseRecord(payload.purchase ?? payload);
  return {
    purchase,
    inventoryRestocked: Boolean(payload.inventory_restocked),
    priceUpdated: Boolean(payload.price_updated),
    newQuantity:
      payload.new_quantity !== null && payload.new_quantity !== undefined
        ? Number(payload.new_quantity)
        : null,
    newPrice:
      payload.new_price !== null && payload.new_price !== undefined
        ? Number(payload.new_price)
        : null,
    usedFallback: false,
  };
}

export async function deleteStockPurchase(id: string): Promise<void> {
  const { error } = await (supabase.from("purchases" as never) as any)
    .delete()
    .eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Company Accounts queries & mutations
// ---------------------------------------------------------------------------

export async function fetchCompanyAccounts(): Promise<{
  rows: CompanyAccount[];
  migrationRequired: boolean;
}> {
  const { data, error } = await (supabase.from("company_accounts" as never) as any)
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return { rows: [], migrationRequired: true };
    }
    throw error;
  }

  const rows: CompanyAccount[] = (data ?? []).map((r: any) => ({
    id: String(r.id),
    name: String(r.name ?? ""),
    account_number: String(r.account_number ?? ""),
    bank_name: String(r.bank_name ?? ""),
    type: r.type === "pos" || r.type === "cash_till" ? r.type : "bank",
    opening_balance: Number(r.opening_balance) || 0,
    current_balance: Number(r.current_balance) || 0,
    created_at: r.created_at ? String(r.created_at) : undefined,
  }));

  return { rows, migrationRequired: false };
}

export async function insertCompanyAccount(
  input: NewCompanyAccountInput
): Promise<CompanyAccount> {
  const { data, error } = await (supabase.from("company_accounts" as never) as any)
    .insert(input)
    .select("*")
    .single();

  if (error) throw error;
  return {
    ...data,
    id: String(data.id),
    opening_balance: Number(data.opening_balance) || 0,
    current_balance: Number(data.current_balance) || 0,
  };
}

export async function updateCompanyAccountBalance(
  accountId: string,
  newBalance: number
): Promise<void> {
  const { error } = await (supabase.from("company_accounts" as never) as any)
    .update({ current_balance: newBalance })
    .eq("id", accountId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Bank Transactions queries & mutations
// ---------------------------------------------------------------------------

export async function fetchBankTransactions(): Promise<{
  rows: BankTransaction[];
  migrationRequired: boolean;
}> {
  const { data, error } = await (supabase.from("bank_transactions" as never) as any)
    .select("*")
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      return { rows: [], migrationRequired: true };
    }
    throw error;
  }

  const rows: BankTransaction[] = (data ?? []).map((r: any) => ({
    id: String(r.id),
    account_id: String(r.account_id),
    account_name: String(r.account_name ?? ""),
    transaction_date: String(r.transaction_date ?? ""),
    amount: Number(r.amount) || 0,
    type: r.type === "withdrawal" ? "withdrawal" : "deposit",
    reference: String(r.reference ?? ""),
    description: String(r.description ?? ""),
    payment_method: String(r.payment_method ?? "Bank Transfer"),
    reconciled: Boolean(r.reconciled),
    matched_sale_id: r.matched_sale_id ?? null,
    matched_expense_id: r.matched_expense_id ?? null,
    created_at: r.created_at ? String(r.created_at) : undefined,
  }));

  return { rows, migrationRequired: false };
}

export async function insertBankTransactions(
  inputs: NewBankTransactionInput[]
): Promise<BankTransaction[]> {
  if (inputs.length === 0) return [];
  const { data, error } = await (supabase.from("bank_transactions" as never) as any)
    .insert(inputs)
    .select("*");

  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    ...r,
    id: String(r.id),
    account_id: String(r.account_id),
    amount: Number(r.amount) || 0,
    reconciled: Boolean(r.reconciled),
  }));
}

export async function updateBankTransactionMatch(
  txnId: string,
  patch: { reconciled: boolean; matched_sale_id?: string | null }
): Promise<void> {
  const { error } = await (supabase.from("bank_transactions" as never) as any)
    .update(patch)
    .eq("id", txnId);
  if (error) throw error;
}
