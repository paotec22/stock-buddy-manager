import { describe, it, expect, vi } from "vitest";
import { dedupeRowsById, fetchAllPaginatedRows } from "./supabasePagination";

describe("supabasePagination utilities", () => {
  it("dedupeRowsById removes duplicate rows while preserving first-seen order", () => {
    const rows = [
      { id: 101, total_amount: 500 },
      { id: 102, total_amount: 700 },
      { id: 101, total_amount: 500 },
      { id: "103", total_amount: 900 },
      { id: 103, total_amount: 900 },
    ];

    const deduped = dedupeRowsById(rows);
    expect(deduped).toEqual([
      { id: 101, total_amount: 500 },
      { id: 102, total_amount: 700 },
      { id: "103", total_amount: 900 },
    ]);
  });

  it("fetchAllPaginatedRows fetches beyond 1000 rows across multiple pages and deduplicates overlaps", async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => ({
      id: 2000 - i,
      sale_date: "2025-06-01T10:00:00Z",
    }));
    const page2 = [
      { id: 1001, sale_date: "2025-06-01T10:00:00Z" }, // overlapping duplicate boundary row
      { id: 1000, sale_date: "2024-12-15T12:00:00Z" },
      { id: 999, sale_date: "2024-03-10" },
    ];

    const fetchPage = vi.fn(async (from: number) => {
      if (from === 0) return { data: page1, error: null };
      if (from === 1000) return { data: page2, error: null };
      return { data: [], error: null };
    });

    const result = await fetchAllPaginatedRows(fetchPage, 1000);

    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage).toHaveBeenNthCalledWith(1, 0, 999);
    expect(fetchPage).toHaveBeenNthCalledWith(2, 1000, 1999);
    expect(result).toHaveLength(1002);
    expect(result[result.length - 1]).toEqual({ id: 999, sale_date: "2024-03-10" });
  });
});
