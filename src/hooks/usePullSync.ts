import { useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { putMany, getAll, getMeta, setMeta, STORES, clearStore } from '@/lib/indexedDB';
import { toast } from 'sonner';
import { fetchAllPaginatedRows } from '@/utils/supabasePagination';

export interface PullSyncResult {
  success: boolean;
  inventoryCount: number;
  salesCount: number;
  expensesCount: number;
  error?: string;
  isNetworkError?: boolean;
}

const LAST_SYNC_KEY = 'lastPullSync';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message;
    }
    if (typeof record.details === 'string' && record.details.trim()) {
      return record.details;
    }
  }
  if (typeof error === 'string' && error.trim()) {
    return error;
  }
  return 'Unknown error';
}

export function isTransientNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }
  const msg = getErrorMessage(error).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('err_network') ||
    msg.includes('offline') ||
    msg.includes('timeout') ||
    msg.includes('abort')
  );
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function withNetworkRetry<T>(
  operation: () => Promise<T>,
  retries = 2
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Device is offline');
    }

    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < retries && isTransientNetworkError(error)) {
        await wait(700 * (attempt + 1));
        continue;
      }
      throw error;
    }
  }

  throw lastError;
}

export function usePullSync() {
  // Pull inventory data from server
  const pullInventory = useCallback(async (location?: string): Promise<number> => {
    const data = await withNetworkRetry(async () => {
      let query = supabase.from('inventory list').select('*');

      if (location) {
        query = query.eq('location', location);
      }

      const { data: rows, error } = await query;
      if (error) {
        throw error;
      }
      return rows;
    });

    if (data && data.length > 0) {
      // If pulling for specific location, don't clear all - just update
      if (!location) {
        await clearStore(STORES.INVENTORY);
      }
      await putMany(STORES.INVENTORY, data);
    }

    return data?.length || 0;
  }, []);

  // Pull sales data from server (paginated across >1000 rows)
  const pullSales = useCallback(async (): Promise<number> => {
    const data = await withNetworkRetry(() =>
      fetchAllPaginatedRows<Record<string, unknown>>((from, to) =>
        supabase
          .from('sales')
          .select('*, inventory_item:item_id("Item Description", location)')
          .order('sale_date', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      )
    );

    if (data && data.length > 0) {
      await clearStore(STORES.SALES);
      await putMany(STORES.SALES, data);
    }

    return data?.length || 0;
  }, []);

  // Pull expenses data from server
  const pullExpenses = useCallback(async (): Promise<number> => {
    const data = await withNetworkRetry(async () => {
      const { data: rows, error } = await supabase
        .from('expenses')
        .select('*')
        .order('expense_date', { ascending: false });

      if (error) {
        throw error;
      }
      return rows;
    });

    if (data && data.length > 0) {
      await clearStore(STORES.EXPENSES);
      await putMany(STORES.EXPENSES, data);
    }

    return data?.length || 0;
  }, []);

  // Pull all data from server
  const pullAllData = useCallback(
    async (showToast = true): Promise<PullSyncResult> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return {
          success: false,
          inventoryCount: 0,
          salesCount: 0,
          expensesCount: 0,
          error: 'Device is offline',
          isNetworkError: true,
        };
      }

      const [inventoryRes, salesRes, expensesRes] = await Promise.allSettled([
        pullInventory(),
        pullSales(),
        pullExpenses(),
      ]);

      const inventoryCount =
        inventoryRes.status === 'fulfilled' ? inventoryRes.value : 0;
      const salesCount =
        salesRes.status === 'fulfilled' ? salesRes.value : 0;
      const expensesCount =
        expensesRes.status === 'fulfilled' ? expensesRes.value : 0;

      const failures = [
        inventoryRes.status === 'rejected' ? { name: 'inventory', reason: inventoryRes.reason } : null,
        salesRes.status === 'rejected' ? { name: 'sales', reason: salesRes.reason } : null,
        expensesRes.status === 'rejected' ? { name: 'expenses', reason: expensesRes.reason } : null,
      ].filter((item): item is { name: string; reason: unknown } => item !== null);

      if (failures.length > 0) {
        const firstError = failures[0].reason;
        const errorMessage = getErrorMessage(firstError);
        const networkFailure = failures.every((f) => isTransientNetworkError(f.reason));

        if (networkFailure) {
          console.warn(
            `Pull sync paused due to network unreachability (${failures.map((f) => f.name).join(', ')}): ${errorMessage}`
          );
        } else {
          console.error(
            `Pull sync failed (${failures.map((f) => f.name).join(', ')}):`,
            errorMessage
          );
        }

        if (showToast) {
          toast.error(
            networkFailure
              ? 'Unable to reach server — using cached offline data'
              : 'Failed to sync data from server'
          );
        }

        return {
          success: false,
          inventoryCount,
          salesCount,
          expensesCount,
          error: errorMessage,
          isNetworkError: networkFailure,
        };
      }

      // Update last sync timestamp
      await setMeta(LAST_SYNC_KEY, Date.now());

      const totalCount = inventoryCount + salesCount + expensesCount;

      if (showToast && totalCount > 0) {
        toast.success(`Synced ${totalCount} records from server`);
      }

      return {
        success: true,
        inventoryCount,
        salesCount,
        expensesCount,
      };
    },
    [pullInventory, pullSales, pullExpenses]
  );

  // Get last sync time
  const getLastSyncTime = useCallback(async (): Promise<number | null> => {
    try {
      const lastSync = await getMeta<number>(LAST_SYNC_KEY);
      return lastSync || null;
    } catch {
      return null;
    }
  }, []);

  // Check if local cache has data
  const hasLocalCache = useCallback(async (): Promise<boolean> => {
    try {
      const inventory = await getAll(STORES.INVENTORY);
      return inventory.length > 0;
    } catch {
      return false;
    }
  }, []);

  return {
    pullInventory,
    pullSales,
    pullExpenses,
    pullAllData,
    getLastSyncTime,
    hasLocalCache,
  };
}
