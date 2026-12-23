import type { QueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";

export type SyncScope =
  | "sales"
  | "inventory"
  | "customers"
  | "expenses"
  | "installations"
  | "requests"
  | "invoices"
  | "accessories"
  | "profiles"
  | "activity"
  | "purchases"
  | "reconciliation";

export const ALL_LIVE_SCOPES: readonly SyncScope[] = [
  "sales",
  "inventory",
  "customers",
  "expenses",
  "installations",
  "requests",
  "invoices",
  "accessories",
  "purchases",
  "reconciliation",
  "activity",
];

export const REALTIME_TABLES = [
  "sales",
  "inventory list",
  "customers",
  "expenses",
  "installations",
  "installation_requests",
  "invoices",
  "invoice_items",
  "accessories",
  "profiles",
  "profile_assignments",
  "activity_logs",
  "purchases",
  "company_accounts",
  "bank_transactions",
] as const;

export const TABLE_TO_SCOPES: Record<string, SyncScope[]> = {
  sales: ["sales", "inventory", "customers", "activity"],
  "inventory list": ["inventory", "activity"],
  customers: ["customers"],
  expenses: ["expenses", "activity"],
  installations: ["installations", "activity"],
  installation_requests: ["requests"],
  invoices: ["invoices", "customers", "activity"],
  invoice_items: ["invoices"],
  accessories: ["accessories", "activity"],
  profiles: ["profiles"],
  profile_assignments: ["profiles"],
  activity_logs: ["activity"],
  purchases: ["purchases", "inventory", "activity"],
  company_accounts: ["reconciliation"],
  bank_transactions: ["reconciliation", "sales"],
};

export const SCOPE_QUERY_KEYS: Record<SyncScope, readonly (readonly unknown[])[]> = {
  sales: [
    ["sales"],
    ["salesForProfit"],
    ["salesForReconciliation"],
    ["location-sales"],
    ["totalSales"],
    ["dashboard-metrics"],
    ["kpi-sales"],
    ["customers", "sales-aggregates"],
    ["customers", "history"],
    ["customers", "unpaid-sales"],
    ["notifications-feed"],
    ["activity-logs"],
  ],
  inventory: [
    ["inventory"],
    ["catalogue"],
    ["marketing-inventory"],
    ["inventoryForPurchases"],
    ["inventory-items-all"],
    ["bulk-sales-inventory-lookup"],
    ["barcode-search"],
    ["dashboard-metrics"],
    ["notifications-feed"],
    ["activity-logs"],
  ],
  customers: [
    ["customers"],
    ["sales"],
    ["dashboard-metrics"],
  ],
  expenses: [
    ["expenses-records"],
    ["monthly-expenses"],
    ["expensesForProfit"],
    ["expense-trends"],
    ["expense-categories"],
    ["kpi-expenses"],
    ["dashboard-metrics"],
    ["activity-logs"],
  ],
  installations: [
    ["installations-records"],
    ["installations"],
    ["kpi-installations"],
    ["dashboard-metrics"],
    ["activity-logs"],
  ],
  requests: [
    ["installation-requests"],
    ["notifications-feed"],
    ["dashboard-metrics"],
  ],
  invoices: [
    ["invoices"],
    ["customers", "invoices-list"],
    ["customers", "history"],
    ["notifications-feed"],
    ["dashboard-metrics"],
    ["activity-logs"],
  ],
  accessories: [
    ["accessories"],
    ["activity-logs"],
  ],
  profiles: [
    ["all-profiles"],
    ["profiles"],
    ["profile_assignments"],
    ["user-profile"],
    ["user-role"],
    ["userRole"],
  ],
  activity: [
    ["activity-logs"],
  ],
  purchases: [
    ["stockPurchases"],
    ["inventoryForPurchases"],
    ["dashboard-metrics"],
  ],
  reconciliation: [
    ["companyAccounts"],
    ["bankTransactions"],
    ["salesForReconciliation"],
  ],
};

export const CLIENT_TAB_ID =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

let registeredQueryClient: QueryClient | null = null;
let registeredChannel: RealtimeChannel | null = null;
let isChannelSubscribed = false;

export function registerRealtimeSync(
  queryClient: QueryClient,
  channel: RealtimeChannel | null,
  subscribed: boolean
) {
  registeredQueryClient = queryClient;
  registeredChannel = channel;
  isChannelSubscribed = subscribed;
}

export function setRealtimeChannelStatus(subscribed: boolean) {
  isChannelSubscribed = subscribed;
}

export function collectQueryKeysForScopes(scopes: readonly SyncScope[]): (readonly unknown[])[] {
  const seen = new Set<string>();
  const result: (readonly unknown[])[] = [];

  for (const scope of scopes) {
    const keys = SCOPE_QUERY_KEYS[scope];
    if (!keys) continue;
    for (const key of keys) {
      const serialized = JSON.stringify(key);
      if (seen.has(serialized)) continue;
      seen.add(serialized);
      result.push(key);
    }
  }

  return result;
}

/**
 * Invalidates all React Query caches mapped to the given sync scopes.
 * Active queries refetch immediately in the background; inactive cached queries
 * are marked stale so they fetch fresh data when navigated to.
 */
export function invalidateSyncScopes(
  queryClient: QueryClient,
  scopes: readonly SyncScope[],
  refetchType: "active" | "all" | "none" = "active"
) {
  const keys = collectQueryKeysForScopes(scopes);
  for (const queryKey of keys) {
    queryClient.invalidateQueries({ queryKey, refetchType });
  }
}

/**
 * Notify all connected users/tabs immediately over Supabase Realtime Broadcast
 * (works even if Postgres WAL publication hasn't been enabled for a table yet),
 * and optionally refresh local dependent queries right away.
 */
export function broadcastSync(
  scopes: readonly SyncScope[],
  options?: { skipLocal?: boolean; queryClient?: QueryClient }
) {
  if (!scopes || scopes.length === 0) return;

  const uniqueScopes = Array.from(new Set(scopes));
  const client = options?.queryClient ?? registeredQueryClient;

  if (!options?.skipLocal && client) {
    invalidateSyncScopes(client, uniqueScopes, "active");
  }

  if (registeredChannel && isChannelSubscribed) {
    try {
      void registeredChannel.send({
        type: "broadcast",
        event: "data-sync",
        payload: {
          scopes: uniqueScopes,
          senderId: CLIENT_TAB_ID,
          ts: Date.now(),
        },
      });
    } catch {
      // Realtime broadcast is best-effort; postgres_changes & fallback polling also sync
    }
  }
}

export function isValidSyncScope(value: unknown): value is SyncScope {
  return typeof value === "string" && value in SCOPE_QUERY_KEYS;
}
