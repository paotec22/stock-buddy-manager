import { describe, it, expect, vi, beforeEach } from "vitest";
import { isMissingRpcError } from "./supabaseRpc";
import { normalizeDashboardSummaryPayload } from "@/hooks/useDashboardData";

const rpcMock = vi.fn((..._args: unknown[]) => Promise.resolve({ data: null, error: null }));
const singleMock = vi.fn();
const selectMock = vi.fn(() => ({ single: singleMock }));
const insertMock = vi.fn(() => ({ select: selectMock }));
const fromMock = vi.fn((..._args: unknown[]) => ({ insert: insertMock }));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (...args: unknown[]) => fromMock(...args),
  },
}));

import { recordStockPurchaseAtomic } from "@/services/financeTables";

describe("isMissingRpcError", () => {
  it("detects Postgres undefined_function (42883) and PostgREST PGRST202", () => {
    expect(isMissingRpcError({ code: "42883", message: "function does not exist" })).toBe(true);
    expect(
      isMissingRpcError({
        code: "PGRST202",
        message: "Could not find the function public.get_dashboard_summary in the schema cache",
      })
    ).toBe(true);
    expect(
      isMissingRpcError({ message: "Function public.record_stock_purchase(...) does not exist" })
    ).toBe(true);
  });

  it("does not misclassify auth, validation, or network errors as missing RPCs", () => {
    expect(isMissingRpcError({ code: "42501", message: "permission denied for function" })).toBe(
      false
    );
    expect(isMissingRpcError({ code: "P0001", message: "Access Denied" })).toBe(false);
    expect(isMissingRpcError(new Error("Network timeout"))).toBe(false);
    expect(isMissingRpcError(null)).toBe(false);
  });
});

describe("normalizeDashboardSummaryPayload", () => {
  it("coerces numeric strings and preserves null growth/runway values", () => {
    const normalized = normalizeDashboardSummaryPayload(
      {
        totalRevenue: "1250000",
        previousRevenue: "0",
        revenueGrowthPct: null,
        totalSalesCount: "4",
        totalUnitsSold: "7",
        averageOrderValue: "312500",
        netProfit: "300000",
        grossProfit: "400000",
        profitMarginPct: "24",
        totalExpenses: "100000",
        inventoryValuation: "5000000",
        totalStockUnits: "42",
        totalSkus: "10",
        outOfStockCount: "1",
        availableLocations: ["Ikeja", "Uyo"],
        lowStockItems: [
          {
            id: "12",
            description: "5KVA Inverter",
            quantity: "0",
            price: "450000",
            location: "Ikeja",
            unitsSold30d: "3",
            runwayDays: null,
            recommendedReorder: "10",
          },
        ],
        totalInvoicesCount: "2",
        totalInvoicedAmount: "900000",
        recentInvoices: [{ id: "5", invoiceNumber: "INV-5", customerName: "Ada", totalAmount: "450000", invoiceDate: "2026-12-20", dueDate: null }],
        recentSales: [{ id: "8", itemName: "Battery", quantity: "2", totalAmount: "600000", paymentStatus: "Paid", saleDate: "2026-12-23", location: "Ikeja", notes: null }],
        pendingInstallationsCount: "3",
        paymentBreakdown: [{ status: "Paid", count: "4", amount: "1250000" }],
        chartData: [{ date: "Dec 23", revenue: "1250000", expenses: "100000", profit: "1150000" }],
        stockRunwaySummary: { criticalCount: "1", warningCount: "2", healthyCount: "7" },
      },
      18
    );

    expect(normalized.totalRevenue).toBe(1250000);
    expect(normalized.revenueGrowthPct).toBeNull();
    expect(normalized.lowStockItems[0].id).toBe(12);
    expect(normalized.lowStockItems[0].runwayDays).toBeNull();
    expect(normalized.stockRunwaySummary).toEqual({
      criticalCount: 1,
      warningCount: 2,
      healthyCount: 7,
    });
    expect(normalized.queryDurationMs).toBe(18);
  });

  it("provides safe defaults for sparse payloads", () => {
    const normalized = normalizeDashboardSummaryPayload({}, 5);
    expect(normalized.totalRevenue).toBe(0);
    expect(normalized.lowStockItems).toEqual([]);
    expect(normalized.chartData).toEqual([]);
    expect(normalized.availableLocations).toEqual([]);
  });
});

describe("recordStockPurchaseAtomic", () => {
  const sampleInput = {
    vendor_name: "Lagos Solar Wholesalers",
    item_name: "5KVA Inverter",
    inventory_id: 42,
    unit_cost_price: 300000,
    quantity: 5,
    total_cost: 1500000,
    retail_price: 450000,
    payment_account: "Bank Transfer",
    invoice_ref: "SUP-001",
    location: "Ikeja",
    purchase_date: "2026-12-23",
  };

  beforeEach(() => {
    rpcMock.mockReset();
    fromMock.mockClear();
    insertMock.mockClear();
    selectMock.mockClear();
    singleMock.mockReset();
  });

  it("returns atomic restock metadata when record_stock_purchase RPC succeeds", async () => {
    rpcMock.mockResolvedValueOnce({
      data: {
        purchase: { ...sampleInput, id: "uuid-1", created_at: "2026-12-23T10:00:00Z" },
        inventory_restocked: true,
        price_updated: true,
        new_quantity: 12,
        new_price: 450000,
      },
      error: null,
    });

    const result = await recordStockPurchaseAtomic(sampleInput, { updateRetailPrice: true });
    expect(rpcMock).toHaveBeenCalledWith(
      "record_stock_purchase",
      expect.objectContaining({
        p_inventory_id: 42,
        p_quantity: 5,
        p_update_retail_price: true,
      })
    );
    expect(result.inventoryRestocked).toBe(true);
    expect(result.priceUpdated).toBe(true);
    expect(result.newQuantity).toBe(12);
    expect(result.usedFallback).toBe(false);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("falls back to plain purchases insert when RPC migration has not been run yet", async () => {
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: {
        code: "PGRST202",
        message: "Could not find the function public.record_stock_purchase in the schema cache",
      },
    });
    singleMock.mockResolvedValueOnce({
      data: { ...sampleInput, id: "uuid-fallback", created_at: "2026-12-23T10:00:00Z" },
      error: null,
    });

    const result = await recordStockPurchaseAtomic(sampleInput);
    expect(fromMock).toHaveBeenCalledWith("purchases");
    expect(result.usedFallback).toBe(true);
    expect(result.inventoryRestocked).toBe(false);
    expect(result.purchase.id).toBe("uuid-fallback");
  });

  it("re-throws real server validation/permission errors without falling back", async () => {
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: {
        code: "P0001",
        message: "Access Denied: Only authorized inventory staff can update showroom retail prices.",
      },
    });

    await expect(
      recordStockPurchaseAtomic(sampleInput, { updateRetailPrice: true })
    ).rejects.toThrow("Access Denied");
    expect(fromMock).not.toHaveBeenCalled();
  });
});
